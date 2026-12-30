import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { requireAuth, type AuthedRequest } from '../auth.js';

const router = Router();

router.get('/', requireAuth, async (req: AuthedRequest, res) => {
  const items = await prisma.inventoryItem.findMany({
    where: { userId: req.auth!.userId },
    orderBy: { acquiredAt: 'desc' },
  });
  res.json({ items });
});

const itemSchema = z.object({
  itemKey: z.string().min(1).max(80),
  name: z.string().min(1).max(100),
  description: z.string().max(300).default(''),
  category: z.string().max(40).default('relic'),
  quantity: z.number().int().min(1).max(99).default(1),
  metadata: z.record(z.unknown()).optional(),
});

router.post('/', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = itemSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid inventory item.', details: parsed.error.flatten() });
    return;
  }
  const userId = req.auth!.userId;
  const { itemKey, name, description, category, quantity, metadata } = parsed.data;
  const item = await prisma.inventoryItem.upsert({
    where: { userId_itemKey: { userId, itemKey } },
    update: {
      quantity: { increment: quantity },
    },
    create: {
      userId,
      itemKey,
      name,
      description,
      category,
      quantity,
      metadata: (metadata ?? {}) as never,
    },
  });
  res.status(201).json({ item });
});

export default router;
