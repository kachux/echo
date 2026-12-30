import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { hashPassword, verifyPassword, signToken, requireAuth, type AuthedRequest } from '../auth.js';

const router = Router();

const registerSchema = z.object({
  email: z.string().email().max(120),
  username: z.string().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/, 'Username may only contain letters, numbers, and underscore'),
  displayName: z.string().min(2).max(32).optional(),
  password: z.string().min(6).max(128),
});

const loginSchema = z.object({
  identifier: z.string().min(2).max(120), // email or username
  password: z.string().min(1).max(128),
});

router.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input.', details: parsed.error.flatten() });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const username = parsed.data.username;
  const displayName = parsed.data.displayName || username;

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ email }, { username: { equals: username, mode: 'insensitive' } }],
    },
  });
  if (existing) {
    res.status(409).json({ error: 'An account with that email or username already exists.' });
    return;
  }

  const passwordHash = await hashPassword(parsed.data.password);

  const user = await prisma.user.create({
    data: {
      email,
      username,
      passwordHash,
      profile: {
        create: {
          displayName,
          avatarCharacterKey: 'kael',
        },
      },
      progress: {
        create: {
          activeMissionKey: 'story_watch_signal',
          discoveredLocations: ['meridian_plaza'],
        },
      },
      settings: {
        create: {},
      },
      missionProgress: {
        create: {
          missionKey: 'story_watch_signal',
          status: 'ACTIVE',
        },
      },
    },
    include: {
      profile: true,
      progress: true,
      settings: true,
    },
  });

  const token = signToken({ userId: user.id, username: user.username });
  res.status(201).json({
    token,
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      profile: user.profile,
      progress: user.progress,
      settings: user.settings,
    },
  });
});

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid credentials payload.' });
    return;
  }

  const id = parsed.data.identifier.trim();
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: id.toLowerCase() }, { username: { equals: id, mode: 'insensitive' } }],
    },
    include: {
      profile: true,
      progress: true,
      settings: true,
    },
  });

  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    res.status(401).json({ error: 'Incorrect email/username or password.' });
    return;
  }

  await prisma.playerProfile.update({
    where: { userId: user.id },
    data: { lastSeenAt: new Date() },
  }).catch(() => {});

  const token = signToken({ userId: user.id, username: user.username });
  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      profile: user.profile,
      progress: user.progress,
      settings: user.settings,
    },
  });
});

router.post('/logout', (_req, res) => {
  // Stateless JWT logout; clients discard token.
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req: AuthedRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.auth!.userId },
    select: {
      id: true,
      email: true,
      username: true,
      createdAt: true,
      profile: true,
      progress: true,
      settings: true,
    },
  });
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({ user });
});

export default router;
