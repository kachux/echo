import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { requireAuth, type AuthedRequest } from '../auth.js';

const router = Router();

router.get('/characters', async (_req, res) => {
  const characters = await prisma.character.findMany({ orderBy: { createdAt: 'asc' } });
  res.json({ characters });
});

router.get('/profile', requireAuth, async (req: AuthedRequest, res) => {
  const profile = await prisma.playerProfile.findUnique({ where: { userId: req.auth!.userId } });
  const settings = await prisma.gameSetting.findUnique({ where: { userId: req.auth!.userId } });
  res.json({ profile, settings });
});

const profileUpdateSchema = z.object({
  displayName: z.string().min(2).max(32).optional(),
  bio: z.string().max(240).optional(),
  avatarCharacterKey: z.enum(['kael', 'lyra', 'darius', 'nox', 'ragnar']).optional(),
});

router.put('/profile', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile update.', details: parsed.error.flatten() });
    return;
  }
  const profile = await prisma.playerProfile.update({
    where: { userId: req.auth!.userId },
    data: parsed.data,
  });
  res.json({ profile });
});

const settingsSchema = z.object({
  graphicsQuality: z.enum(['low', 'medium', 'high', 'ultra']).optional(),
  resolutionScale: z.number().min(0.5).max(1.5).optional(),
  musicVolume: z.number().min(0).max(1).optional(),
  sfxVolume: z.number().min(0).max(1).optional(),
  cameraSensitivity: z.number().min(0.3).max(2.5).optional(),
  joystickSensitivity: z.number().min(0.3).max(2.5).optional(),
  joystickSize: z.number().min(0.7).max(1.5).optional(),
  buttonScale: z.number().min(0.75).max(1.4).optional(),
  leftHanded: z.boolean().optional(),
  subtitlesEnabled: z.boolean().optional(),
  voiceEnabled: z.boolean().optional(),
  language: z.string().min(2).max(8).optional(),
});

router.get('/settings', requireAuth, async (req: AuthedRequest, res) => {
  const settings = await prisma.gameSetting.upsert({
    where: { userId: req.auth!.userId },
    update: {},
    create: { userId: req.auth!.userId },
  });
  res.json({ settings });
});

router.put('/settings', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid settings.', details: parsed.error.flatten() });
    return;
  }
  const settings = await prisma.gameSetting.upsert({
    where: { userId: req.auth!.userId },
    update: parsed.data,
    create: { userId: req.auth!.userId, ...parsed.data },
  });
  res.json({ settings });
});

export default router;
