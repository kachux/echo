import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { requireAuth, type AuthedRequest } from '../auth.js';

const router = Router();

router.get('/', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId;
  const [progress, profile, missionProgress, inventory] = await Promise.all([
    prisma.playerProgress.upsert({
      where: { userId },
      update: {},
      create: { userId, activeMissionKey: 'story_watch_signal', discoveredLocations: ['meridian_plaza'] },
    }),
    prisma.playerProfile.findUnique({ where: { userId } }),
    prisma.missionProgress.findMany({ where: { userId }, include: { mission: true } }),
    prisma.inventoryItem.findMany({ where: { userId }, orderBy: { acquiredAt: 'desc' } }),
  ]);

  res.json({ progress, profile, missionProgress, inventory });
});

const saveSchema = z.object({
  posX: z.number().finite().optional(),
  posY: z.number().finite().optional(),
  posZ: z.number().finite().optional(),
  rotationY: z.number().finite().optional(),
  activeMode: z.enum(['STORY', 'MULTIPLAYER', 'OFFLINE']).optional(),
  activeMissionKey: z.string().max(80).nullable().optional(),
  storyStage: z.number().int().min(0).max(1000).optional(),
  discoveredLocations: z.array(z.string().max(64)).max(100).optional(),
  storyFlags: z.record(z.unknown()).optional(),
  choicesMade: z.record(z.string()).optional(),
  health: z.number().int().min(0).max(100).optional(),
  energy: z.number().int().min(0).max(100).optional(),
  introWatched: z.boolean().optional(),
  playSecondsDelta: z.number().int().min(0).max(3600).optional(),
});

router.put('/', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = saveSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid progress payload.', details: parsed.error.flatten() });
    return;
  }
  const userId = req.auth!.userId;
  const { playSecondsDelta, discoveredLocations, storyFlags, choicesMade, ...rest } = parsed.data;

  const existing = await prisma.playerProgress.upsert({
    where: { userId },
    update: {},
    create: { userId, activeMissionKey: 'story_watch_signal', discoveredLocations: ['meridian_plaza'] },
  });

  const mergedLocations = discoveredLocations
    ? Array.from(new Set([...existing.discoveredLocations, ...discoveredLocations]))
    : existing.discoveredLocations;

  const mergedFlags = storyFlags
    ? { ...(existing.storyFlags as Record<string, unknown>), ...storyFlags }
    : (existing.storyFlags as Record<string, unknown>);

  const mergedChoices = choicesMade
    ? { ...(existing.choicesMade as Record<string, string>), ...choicesMade }
    : (existing.choicesMade as Record<string, string>);

  const progress = await prisma.playerProgress.update({
    where: { userId },
    data: {
      ...rest,
      storyStage: rest.storyStage !== undefined ? Math.max(existing.storyStage, rest.storyStage) : existing.storyStage,
      discoveredLocations: mergedLocations,
      storyFlags: mergedFlags as never,
      choicesMade: mergedChoices as never,
      introWatched: rest.introWatched === true ? true : existing.introWatched,
      lastSyncedAt: new Date(),
    },
  });

  if (playSecondsDelta && playSecondsDelta > 0) {
    await prisma.playerProfile.update({
      where: { userId },
      data: { totalPlaySeconds: { increment: playSecondsDelta }, lastSeenAt: new Date() },
    });
  }

  res.json({ progress });
});

// Safe offline -> online synchronization with deduplicated mission rewards
const syncSchema = z.object({
  progress: saveSchema.optional(),
  completedMissions: z
    .array(
      z.object({
        missionKey: z.string().max(80),
        syncKey: z.string().max(120).optional(),
        completedAt: z.string().optional(),
      })
    )
    .max(50)
    .optional(),
  collectedItems: z
    .array(
      z.object({
        itemKey: z.string().max(80),
        name: z.string().max(100),
        description: z.string().max(300),
        category: z.string().max(40).default('relic'),
        quantity: z.number().int().min(1).max(99).default(1),
      })
    )
    .max(100)
    .optional(),
});

router.post('/sync', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = syncSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid sync payload.', details: parsed.error.flatten() });
    return;
  }

  const userId = req.auth!.userId;
  let grantedXp = 0;
  let grantedShards = 0;
  const newlyCompleted: string[] = [];

  await prisma.$transaction(async (tx) => {
    if (parsed.data.completedMissions?.length) {
      for (const cm of parsed.data.completedMissions) {
        const mission = await tx.mission.findUnique({ where: { key: cm.missionKey } });
        if (!mission) continue;

        const existing = await tx.missionProgress.findUnique({
          where: { userId_missionKey: { userId, missionKey: cm.missionKey } },
        });

        if (existing?.rewardClaimed) {
          // Deduplicate: never grant rewards twice during offline sync!
          continue;
        }

        await tx.missionProgress.upsert({
          where: { userId_missionKey: { userId, missionKey: cm.missionKey } },
          update: {
            status: 'COMPLETED',
            rewardClaimed: true,
            objectiveStep: existing?.objectiveTotal ?? 1,
            completedAt: cm.completedAt ? new Date(cm.completedAt) : new Date(),
            syncKey: cm.syncKey ?? null,
          },
          create: {
            userId,
            missionKey: cm.missionKey,
            status: 'COMPLETED',
            rewardClaimed: true,
            objectiveStep: 1,
            objectiveTotal: 1,
            completedAt: cm.completedAt ? new Date(cm.completedAt) : new Date(),
            syncKey: cm.syncKey ?? null,
          },
        });

        grantedXp += mission.rewardXp;
        grantedShards += mission.rewardShards;
        newlyCompleted.push(cm.missionKey);

        if (mission.rewardItemKey && mission.rewardItemName) {
          await tx.inventoryItem.upsert({
            where: { userId_itemKey: { userId, itemKey: mission.rewardItemKey } },
            update: {},
            create: {
              userId,
              itemKey: mission.rewardItemKey,
              name: mission.rewardItemName,
              description: `Reward from "${mission.title}".`,
              category: 'story_relic',
              quantity: 1,
            },
          });
        }
      }
    }

    if (parsed.data.collectedItems?.length) {
      for (const item of parsed.data.collectedItems) {
        await tx.inventoryItem.upsert({
          where: { userId_itemKey: { userId, itemKey: item.itemKey } },
          update: { name: item.name, description: item.description },
          create: {
            userId,
            itemKey: item.itemKey,
            name: item.name,
            description: item.description,
            category: item.category,
            quantity: item.quantity,
          },
        });
      }
    }

    if (grantedXp > 0 || grantedShards > 0) {
      const profile = await tx.playerProfile.findUnique({ where: { userId } });
      const newXp = (profile?.xp ?? 0) + grantedXp;
      const newLevel = Math.max(1, Math.floor(newXp / 250) + 1);
      await tx.playerProfile.update({
        where: { userId },
        data: {
          xp: newXp,
          level: newLevel,
          echoShards: { increment: grantedShards },
          lastSeenAt: new Date(),
        },
      });
    }

    if (parsed.data.progress) {
      const existing = await tx.playerProgress.upsert({
        where: { userId },
        update: {},
        create: { userId, activeMissionKey: 'story_watch_signal', discoveredLocations: ['meridian_plaza'] },
      });
      const p = parsed.data.progress;
      await tx.playerProgress.update({
        where: { userId },
        data: {
          discoveredLocations: p.discoveredLocations
            ? Array.from(new Set([...existing.discoveredLocations, ...p.discoveredLocations]))
            : existing.discoveredLocations,
          storyStage: p.storyStage !== undefined ? Math.max(existing.storyStage, p.storyStage) : existing.storyStage,
          storyFlags: p.storyFlags
            ? ({ ...(existing.storyFlags as Record<string, unknown>), ...p.storyFlags } as never)
            : (existing.storyFlags as never),
          choicesMade: p.choicesMade
            ? ({ ...(existing.choicesMade as Record<string, string>), ...p.choicesMade } as never)
            : (existing.choicesMade as never),
          introWatched: p.introWatched === true ? true : existing.introWatched,
          lastSyncedAt: new Date(),
        },
      });
    }
  });

  const [profile, progress, missionProgress, inventory] = await Promise.all([
    prisma.playerProfile.findUnique({ where: { userId } }),
    prisma.playerProgress.findUnique({ where: { userId } }),
    prisma.missionProgress.findMany({ where: { userId } }),
    prisma.inventoryItem.findMany({ where: { userId }, orderBy: { acquiredAt: 'desc' } }),
  ]);

  res.json({
    synced: true,
    newlyCompleted,
    grantedXp,
    grantedShards,
    profile,
    progress,
    missionProgress,
    inventory,
  });
});

export default router;
