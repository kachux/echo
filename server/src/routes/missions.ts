import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { requireAuth, type AuthedRequest } from '../auth.js';

const router = Router();

// Public catalog of missions (used for initial load & offline cache seed)
router.get('/', async (req, res) => {
  const mode = typeof req.query.mode === 'string' ? req.query.mode.toUpperCase() : undefined;
  const missions = await prisma.mission.findMany({
    where: mode && ['STORY', 'MULTIPLAYER', 'OFFLINE'].includes(mode) ? { mode, isActive: true } : { isActive: true },
    orderBy: [{ orderIndex: 'asc' }],
  });
  res.json({ missions });
});

// Authenticated mission list with user progress
router.get('/me', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId;
  const [missions, progressList] = await Promise.all([
    prisma.mission.findMany({ where: { isActive: true }, orderBy: { orderIndex: 'asc' } }),
    prisma.missionProgress.findMany({ where: { userId } }),
  ]);
  const map = new Map(progressList.map((p) => [p.missionKey, p]));
  const completedSet = new Set(progressList.filter((p) => p.status === 'COMPLETED').map((p) => p.missionKey));

  const enriched = missions.map((m) => {
    const p = map.get(m.key);
    let status = p?.status;
    if (!status) {
      status = !m.prerequisite || completedSet.has(m.prerequisite) ? 'AVAILABLE' : 'LOCKED';
    }
    return { ...m, status, progress: p ?? null };
  });

  res.json({ missions: enriched });
});

router.post('/:key/start', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId;
  const key = req.params.key;
  const mission = await prisma.mission.findUnique({ where: { key } });
  if (!mission) {
    res.status(404).json({ error: 'Mission not found.' });
    return;
  }

  const mp = await prisma.missionProgress.upsert({
    where: { userId_missionKey: { userId, missionKey: key } },
    update: { status: 'ACTIVE' },
    create: { userId, missionKey: key, status: 'ACTIVE' },
  });

  await prisma.playerProgress.upsert({
    where: { userId },
    update: { activeMissionKey: key },
    create: { userId, activeMissionKey: key },
  });

  res.json({ missionProgress: mp });
});

const completeSchema = z.object({
  syncKey: z.string().max(120).optional(),
  choice: z.string().max(120).optional(),
});

router.post('/:key/complete', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId;
  const key = req.params.key;
  const parsed = completeSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid completion payload.' });
    return;
  }

  const mission = await prisma.mission.findUnique({ where: { key } });
  if (!mission) {
    res.status(404).json({ error: 'Mission not found.' });
    return;
  }

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.missionProgress.findUnique({
      where: { userId_missionKey: { userId, missionKey: key } },
    });

    const alreadyClaimed = existing?.rewardClaimed === true;

    const mp = await tx.missionProgress.upsert({
      where: { userId_missionKey: { userId, missionKey: key } },
      update: {
        status: 'COMPLETED',
        rewardClaimed: true,
        objectiveStep: existing?.objectiveTotal ?? 1,
        completedAt: existing?.completedAt ?? new Date(),
        syncKey: parsed.data.syncKey ?? existing?.syncKey ?? null,
      },
      create: {
        userId,
        missionKey: key,
        status: 'COMPLETED',
        rewardClaimed: true,
        objectiveStep: 1,
        objectiveTotal: 1,
        completedAt: new Date(),
        syncKey: parsed.data.syncKey ?? null,
      },
    });

    let profile = await tx.playerProfile.findUnique({ where: { userId } });
    if (!alreadyClaimed) {
      const newXp = (profile?.xp ?? 0) + mission.rewardXp;
      const newLevel = Math.max(1, Math.floor(newXp / 250) + 1);
      profile = await tx.playerProfile.update({
        where: { userId },
        data: {
          xp: newXp,
          level: newLevel,
          echoShards: { increment: mission.rewardShards },
          lastSeenAt: new Date(),
        },
      });

      if (mission.rewardItemKey && mission.rewardItemName) {
        await tx.inventoryItem.upsert({
          where: { userId_itemKey: { userId, itemKey: mission.rewardItemKey } },
          update: {},
          create: {
            userId,
            itemKey: mission.rewardItemKey,
            name: mission.rewardItemName,
            description: `Earned from mission "${mission.title}".`,
            category: 'story_relic',
            quantity: 1,
          },
        });
      }
    }

    // Auto-unlock next main mission if one has this as prerequisite
    const nextMission = await tx.mission.findFirst({
      where: { prerequisite: key, mode: mission.mode },
      orderBy: { orderIndex: 'asc' },
    });

    if (nextMission) {
      const nextExisting = await tx.missionProgress.findUnique({
        where: { userId_missionKey: { userId, missionKey: nextMission.key } },
      });
      if (!nextExisting || nextExisting.status === 'LOCKED') {
        await tx.missionProgress.upsert({
          where: { userId_missionKey: { userId, missionKey: nextMission.key } },
          update: { status: 'ACTIVE' },
          create: { userId, missionKey: nextMission.key, status: 'ACTIVE' },
        });
      }
    }

    if (parsed.data.choice) {
      const prog = await tx.playerProgress.findUnique({ where: { userId } });
      const choices = { ...((prog?.choicesMade as Record<string, string>) || {}), [key]: parsed.data.choice };
      await tx.playerProgress.update({
        where: { userId },
        data: {
          choicesMade: choices as never,
          activeMissionKey: nextMission?.key ?? null,
        },
      });
    } else if (nextMission) {
      await tx.playerProgress.update({
        where: { userId },
        data: { activeMissionKey: nextMission.key },
      });
    }

    return { mp, profile, alreadyClaimed, nextMission };
  });

  res.json({
    completed: true,
    mission,
    alreadyClaimed: result.alreadyClaimed,
    rewardXp: result.alreadyClaimed ? 0 : mission.rewardXp,
    rewardShards: result.alreadyClaimed ? 0 : mission.rewardShards,
    rewardItem: result.alreadyClaimed ? null : mission.rewardItemName,
    nextMission: result.nextMission,
    profile: result.profile,
  });
});

export default router;
