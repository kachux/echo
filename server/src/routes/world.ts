import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { requireAuth, type AuthedRequest } from '../auth.js';

const router = Router();

const JOB_PAYOUTS: Record<string, number> = {
  taxi_driver: 140,
  delivery_worker: 120,
  shop_assistant: 95,
  mechanic: 160,
  construction_worker: 175,
  restaurant_worker: 110,
  business_owner: 240,
  security_guard: 150,
};

const VEHICLE_PRICES: Record<string, { name: string; price: number; maxHealth: number }> = {
  echo_sedan: { name: 'Meridian EV Sedan', price: 0, maxHealth: 100 },
  neon_coupe: { name: 'Neon Pulse Coupe', price: 420, maxHealth: 95 },
  valley_suv: { name: 'Iron Ridge SUV', price: 580, maxHealth: 145 },
  cargo_truck: { name: 'Harbor Utility Truck', price: 680, maxHealth: 185 },
  police_cruiser: { name: 'City Patrol Cruiser', price: 850, maxHealth: 155 },
};

const PROPERTY_PRICES: Record<string, { name: string; price: number }> = {
  harbor_plot: { name: 'Harbor Village Starter Home', price: 0 },
  meridian_loft: { name: 'Meridian Sky Loft', price: 650 },
  forest_cabin: { name: 'Whisper Forest Retreat', price: 520 },
  ridge_estate: { name: 'Iron Ridge Overlook Villa', price: 980 },
};

// Full world state for authenticated player
router.get('/state', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId;
  const [profile, buildings, vehicles, properties] = await Promise.all([
    prisma.playerProfile.findUnique({ where: { userId } }),
    prisma.buildingObject.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    prisma.ownedVehicle.findMany({ where: { userId }, orderBy: { purchasedAt: 'asc' } }),
    prisma.ownedProperty.findMany({ where: { userId }, orderBy: { purchasedAt: 'asc' } }),
  ]);
  res.json({ profile, buildings, vehicles, properties });
});

// Save sandbox state (health, money, wantedLevel, activeJobKey)
const stateSchema = z.object({
  health: z.number().int().min(0).max(100).optional(),
  wantedLevel: z.number().int().min(0).max(4).optional(),
  activeJobKey: z.string().max(64).nullable().optional(),
});

router.put('/state', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = stateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid world state.' });
    return;
  }
  const userId = req.auth!.userId;
  if (parsed.data.health !== undefined) {
    await prisma.playerProgress.upsert({
      where: { userId },
      update: { health: parsed.data.health },
      create: { userId, health: parsed.data.health },
    });
  }
  const profile = await prisma.playerProfile.update({
    where: { userId },
    data: {
      wantedLevel: parsed.data.wantedLevel,
      activeJobKey: parsed.data.activeJobKey,
      lastSeenAt: new Date(),
    },
  });
  res.json({ profile });
});

// --- Building System ---
const buildingSchema = z.object({
  objectKey: z.string().min(2).max(96),
  kind: z.string().min(2).max(40),
  label: z.string().min(1).max(60),
  posX: z.number().finite(),
  posY: z.number().finite(),
  posZ: z.number().finite(),
  rotY: z.number().finite().default(0),
  colorHex: z.string().max(16).default('#38bdf8'),
  propertyKey: z.string().max(48).default('custom'),
});

router.get('/buildings', requireAuth, async (req: AuthedRequest, res) => {
  const buildings = await prisma.buildingObject.findMany({
    where: { userId: req.auth!.userId },
    orderBy: { createdAt: 'asc' },
  });
  res.json({ buildings });
});

router.post('/buildings', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = buildingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid building object.', details: parsed.error.flatten() });
    return;
  }
  const userId = req.auth!.userId;
  const b = await prisma.buildingObject.upsert({
    where: { objectKey: parsed.data.objectKey },
    update: { ...parsed.data },
    create: { userId, ...parsed.data },
  });
  res.status(201).json({ building: b });
});

router.delete('/buildings/:objectKey', requireAuth, async (req: AuthedRequest, res) => {
  await prisma.buildingObject.deleteMany({
    where: { userId: req.auth!.userId, objectKey: req.params.objectKey },
  });
  res.json({ deleted: true });
});

// --- Jobs & Virtual Money ---
const jobSchema = z.object({
  jobKey: z.string().min(2).max(64),
});

router.post('/jobs/complete', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = jobSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid job key.' });
    return;
  }
  const payout = JOB_PAYOUTS[parsed.data.jobKey];
  if (!payout) {
    res.status(404).json({ error: 'Job not found.' });
    return;
  }
  const profile = await prisma.playerProfile.update({
    where: { userId: req.auth!.userId },
    data: {
      money: { increment: payout },
      xp: { increment: 45 },
      jobShiftCount: { increment: 1 },
      lastSeenAt: new Date(),
    },
  });
  res.json({ paid: payout, profile });
});

// --- Vehicles (Buy, Damage Persistence, Repair) ---
const vehicleBuySchema = z.object({
  vehicleKey: z.string().min(2).max(64),
  colorHex: z.string().max(16).optional(),
});

router.post('/vehicles/buy', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = vehicleBuySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid vehicle purchase.' });
    return;
  }
  const catalog = VEHICLE_PRICES[parsed.data.vehicleKey];
  if (!catalog) {
    res.status(404).json({ error: 'Vehicle not found.' });
    return;
  }
  const userId = req.auth!.userId;
  const existing = await prisma.ownedVehicle.findUnique({
    where: { userId_vehicleKey: { userId, vehicleKey: parsed.data.vehicleKey } },
  });
  if (existing) {
    res.json({ vehicle: existing, alreadyOwned: true });
    return;
  }
  const profile = await prisma.playerProfile.findUnique({ where: { userId } });
  if (!profile || profile.money < catalog.price) {
    res.status(400).json({ error: `Not enough money. Need $${catalog.price}.` });
    return;
  }
  const [updatedProfile, vehicle] = await prisma.$transaction([
    prisma.playerProfile.update({
      where: { userId },
      data: { money: { decrement: catalog.price } },
    }),
    prisma.ownedVehicle.create({
      data: {
        userId,
        vehicleKey: parsed.data.vehicleKey,
        name: catalog.name,
        colorHex: parsed.data.colorHex || '#38bdf8',
        health: catalog.maxHealth,
        maxHealth: catalog.maxHealth,
      },
    }),
  ]);
  res.status(201).json({ vehicle, profile: updatedProfile });
});

const vehicleHealthSchema = z.object({
  vehicleKey: z.string().min(2).max(64),
  health: z.number().int().min(0).max(250),
  posX: z.number().finite().optional(),
  posZ: z.number().finite().optional(),
});

router.put('/vehicles/health', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = vehicleHealthSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid vehicle state.' });
    return;
  }
  const catalog = VEHICLE_PRICES[parsed.data.vehicleKey];
  if (!catalog) {
    res.status(404).json({ error: 'Unknown vehicle.' });
    return;
  }
  const v = await prisma.ownedVehicle.upsert({
    where: { userId_vehicleKey: { userId: req.auth!.userId, vehicleKey: parsed.data.vehicleKey } },
    update: { health: parsed.data.health, posX: parsed.data.posX, posZ: parsed.data.posZ },
    create: {
      userId: req.auth!.userId,
      vehicleKey: parsed.data.vehicleKey,
      name: catalog.name,
      health: parsed.data.health,
      maxHealth: catalog.maxHealth,
      posX: parsed.data.posX ?? 4,
      posZ: parsed.data.posZ ?? 18,
    },
  });
  res.json({ vehicle: v });
});

router.post('/vehicles/repair', requireAuth, async (req: AuthedRequest, res) => {
  const vehicleKey = String(req.body?.vehicleKey || 'echo_sedan');
  const catalog = VEHICLE_PRICES[vehicleKey];
  if (!catalog) {
    res.status(404).json({ error: 'Unknown vehicle.' });
    return;
  }
  const userId = req.auth!.userId;
  const cost = 45;
  const profile = await prisma.playerProfile.findUnique({ where: { userId } });
  if (!profile || profile.money < cost) {
    res.status(400).json({ error: `Need $${cost} to repair.` });
    return;
  }
  const [updatedProfile, vehicle] = await prisma.$transaction([
    prisma.playerProfile.update({ where: { userId }, data: { money: { decrement: cost } } }),
    prisma.ownedVehicle.upsert({
      where: { userId_vehicleKey: { userId, vehicleKey } },
      update: { health: catalog.maxHealth },
      create: {
        userId,
        vehicleKey,
        name: catalog.name,
        health: catalog.maxHealth,
        maxHealth: catalog.maxHealth,
      },
    }),
  ]);
  res.json({ vehicle, profile: updatedProfile, cost });
});

// --- Properties ---
router.post('/properties/buy', requireAuth, async (req: AuthedRequest, res) => {
  const propertyKey = String(req.body?.propertyKey || '');
  const prop = PROPERTY_PRICES[propertyKey];
  if (!prop) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }
  const userId = req.auth!.userId;
  const existing = await prisma.ownedProperty.findUnique({
    where: { userId_propertyKey: { userId, propertyKey } },
  });
  if (existing) {
    res.json({ property: existing, alreadyOwned: true });
    return;
  }
  const profile = await prisma.playerProfile.findUnique({ where: { userId } });
  if (!profile || profile.money < prop.price) {
    res.status(400).json({ error: `Need $${prop.price}.` });
    return;
  }
  const [updatedProfile, property] = await prisma.$transaction([
    prisma.playerProfile.update({ where: { userId }, data: { money: { decrement: prop.price } } }),
    prisma.ownedProperty.create({
      data: { userId, propertyKey, name: prop.name, price: prop.price },
    }),
  ]);
  res.status(201).json({ property, profile: updatedProfile });
});

// --- Arrest Fine (abstract fictional law-enforcement consequence) ---
router.post('/police/fine', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId;
  const fine = Math.max(0, Math.min(250, Number(req.body?.fine || 60)));
  const profile = await prisma.playerProfile.findUnique({ where: { userId } });
  const actual = Math.min(profile?.money ?? 0, fine);
  const updated = await prisma.playerProfile.update({
    where: { userId },
    data: { money: { decrement: actual }, wantedLevel: 0 },
  });
  res.json({ fined: actual, profile: updated });
});

export default router;
