import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { requireAuth, type AuthedRequest } from '../auth.js';

const router = Router();

router.get('/', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId;
  const rows = await prisma.friendship.findMany({
    where: {
      OR: [{ requesterId: userId }, { addresseeId: userId }],
    },
    include: {
      requester: { select: { id: true, username: true, profile: true } },
      addressee: { select: { id: true, username: true, profile: true } },
    },
    orderBy: { updatedAt: 'desc' },
  });

  const friends = rows
    .filter((r) => r.status === 'ACCEPTED')
    .map((r) => {
      const other = r.requesterId === userId ? r.addressee : r.requester;
      return {
        friendshipId: r.id,
        userId: other.id,
        username: other.username,
        displayName: other.profile?.displayName ?? other.username,
        avatarCharacterKey: other.profile?.avatarCharacterKey ?? 'kael',
        level: other.profile?.level ?? 1,
        lastSeenAt: other.profile?.lastSeenAt,
      };
    });

  const incoming = rows
    .filter((r) => r.status === 'PENDING' && r.addresseeId === userId)
    .map((r) => ({
      friendshipId: r.id,
      userId: r.requester.id,
      username: r.requester.username,
      displayName: r.requester.profile?.displayName ?? r.requester.username,
    }));

  const outgoing = rows
    .filter((r) => r.status === 'PENDING' && r.requesterId === userId)
    .map((r) => ({
      friendshipId: r.id,
      userId: r.addressee.id,
      username: r.addressee.username,
      displayName: r.addressee.profile?.displayName ?? r.addressee.username,
    }));

  res.json({ friends, incoming, outgoing });
});

const requestSchema = z.object({ username: z.string().min(2).max(32) });

router.post('/request', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid username.' });
    return;
  }
  const userId = req.auth!.userId;
  const target = await prisma.user.findFirst({
    where: { username: { equals: parsed.data.username.trim(), mode: 'insensitive' } },
  });
  if (!target) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }
  if (target.id === userId) {
    res.status(400).json({ error: 'You cannot add yourself.' });
    return;
  }

  const existing = await prisma.friendship.findFirst({
    where: {
      OR: [
        { requesterId: userId, addresseeId: target.id },
        { requesterId: target.id, addresseeId: userId },
      ],
    },
  });

  if (existing) {
    if (existing.status === 'ACCEPTED') {
      res.status(409).json({ error: 'Already friends.' });
      return;
    }
    res.status(409).json({ error: 'A friend request already exists.' });
    return;
  }

  const friendship = await prisma.friendship.create({
    data: { requesterId: userId, addresseeId: target.id, status: 'PENDING' },
  });
  res.status(201).json({ friendship });
});

router.post('/:friendshipId/accept', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId;
  const fr = await prisma.friendship.findUnique({ where: { id: req.params.friendshipId } });
  if (!fr || fr.addresseeId !== userId) {
    res.status(404).json({ error: 'Friend request not found.' });
    return;
  }
  const updated = await prisma.friendship.update({
    where: { id: fr.id },
    data: { status: 'ACCEPTED' },
  });
  res.json({ friendship: updated });
});

router.delete('/:friendshipId', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId;
  const fr = await prisma.friendship.findUnique({ where: { id: req.params.friendshipId } });
  if (!fr || (fr.requesterId !== userId && fr.addresseeId !== userId)) {
    res.status(404).json({ error: 'Friendship not found.' });
    return;
  }
  await prisma.friendship.delete({ where: { id: fr.id } });
  res.json({ deleted: true });
});

export default router;
