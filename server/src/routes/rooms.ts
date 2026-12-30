import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { requireAuth, type AuthedRequest } from '../auth.js';

const router = Router();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

router.get('/public', async (_req, res) => {
  const rooms = await prisma.multiplayerRoom.findMany({
    where: { visibility: 'PUBLIC', status: { in: ['LOBBY', 'PLAYING'] } },
    include: {
      host: { select: { id: true, username: true, profile: { select: { displayName: true } } } },
      _count: { select: { members: true } },
    },
    orderBy: { updatedAt: 'desc' },
    take: 30,
  });
  res.json({
    rooms: rooms.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      visibility: r.visibility,
      status: r.status,
      maxPlayers: r.maxPlayers,
      memberCount: r._count.members,
      hostName: r.host.profile?.displayName ?? r.host.username,
      activeMissionKey: r.activeMissionKey,
    })),
  });
});

const createRoomSchema = z.object({
  name: z.string().min(2).max(40),
  visibility: z.enum(['PUBLIC', 'PRIVATE']).default('PUBLIC'),
  maxPlayers: z.number().int().min(2).max(16).default(8),
  characterKey: z.enum(['kael', 'lyra', 'darius', 'nox', 'ragnar']).default('kael'),
  activeMissionKey: z.string().max(80).optional(),
});

router.post('/', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = createRoomSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid room settings.', details: parsed.error.flatten() });
    return;
  }
  const userId = req.auth!.userId;

  let code = generateRoomCode();
  for (let i = 0; i < 5; i++) {
    const clash = await prisma.multiplayerRoom.findUnique({ where: { code } });
    if (!clash) break;
    code = generateRoomCode();
  }

  const room = await prisma.multiplayerRoom.create({
    data: {
      code,
      name: parsed.data.name,
      hostId: userId,
      visibility: parsed.data.visibility,
      status: 'PLAYING',
      maxPlayers: parsed.data.maxPlayers,
      activeMissionKey: parsed.data.activeMissionKey ?? 'mp_sync_beacons',
      members: {
        create: {
          userId,
          characterKey: parsed.data.characterKey,
          isReady: true,
        },
      },
    },
    include: {
      members: {
        include: { user: { select: { id: true, username: true, profile: true } } },
      },
    },
  });

  res.status(201).json({ room });
});

const joinSchema = z.object({
  characterKey: z.enum(['kael', 'lyra', 'darius', 'nox', 'ragnar']).default('kael'),
});

router.post('/join/:code', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = joinSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid join payload.' });
    return;
  }
  const code = req.params.code.toUpperCase().trim();
  const userId = req.auth!.userId;

  const room = await prisma.multiplayerRoom.findUnique({
    where: { code },
    include: { members: true },
  });
  if (!room || room.status === 'CLOSED') {
    res.status(404).json({ error: 'Room not found or already closed.' });
    return;
  }

  const alreadyMember = room.members.some((m) => m.userId === userId);
  if (!alreadyMember && room.members.length >= room.maxPlayers) {
    res.status(409).json({ error: 'Room is full.' });
    return;
  }

  await prisma.multiplayerRoomMember.upsert({
    where: { roomId_userId: { roomId: room.id, userId } },
    update: { characterKey: parsed.data.characterKey },
    create: { roomId: room.id, userId, characterKey: parsed.data.characterKey, isReady: true },
  });

  const updated = await prisma.multiplayerRoom.findUnique({
    where: { id: room.id },
    include: {
      members: { include: { user: { select: { id: true, username: true, profile: true } } } },
    },
  });
  res.json({ room: updated });
});

router.post('/:code/leave', requireAuth, async (req: AuthedRequest, res) => {
  const code = req.params.code.toUpperCase().trim();
  const userId = req.auth!.userId;
  const room = await prisma.multiplayerRoom.findUnique({ where: { code } });
  if (!room) {
    res.json({ ok: true });
    return;
  }
  await prisma.multiplayerRoomMember.deleteMany({
    where: { roomId: room.id, userId },
  });
  const remaining = await prisma.multiplayerRoomMember.count({ where: { roomId: room.id } });
  if (remaining === 0) {
    await prisma.multiplayerRoom.update({
      where: { id: room.id },
      data: { status: 'CLOSED' },
    });
  }
  res.json({ ok: true });
});

router.get('/:code', async (req, res) => {
  const code = req.params.code.toUpperCase().trim();
  const room = await prisma.multiplayerRoom.findUnique({
    where: { code },
    include: {
      host: { select: { id: true, username: true, profile: { select: { displayName: true } } } },
      members: { include: { user: { select: { id: true, username: true, profile: { select: { displayName: true, level: true } } } } } },
    },
  });
  if (!room) {
    res.status(404).json({ error: 'Room not found.' });
    return;
  }
  res.json({ room });
});

export default router;
