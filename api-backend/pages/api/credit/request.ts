import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { withAuth, AuthenticatedRequest } from '../../../lib/middleware';
import { handleApiError, ApiError } from '../../../lib/errors';
import { notesField } from '../../../lib/validation';

// `amount` is the total credit limit the dealer is asking for, not an increase
const requestSchema = z.object({
  amount: z.coerce.number().positive('Enter the credit limit you need').max(9_999_999_999),
  notes: notesField.optional(),
});

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ success: false, message: 'Method not allowed' }); }
  try {
    if (req.user?.role !== 'DEALER') return res.status(403).json({ success: false, message: 'Access denied. Dealers only.' });

    const parsed = requestSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.issues[0].message });
    const { amount, notes } = parsed.data;

    const user = await prisma.user.findUnique({ where: { id: req.user.userId }, select: { creditLimit: true } });
    if (!user) throw ApiError.notFound('User not found');

    const currentLimit = Number(user.creditLimit);
    const requestedIncrease = amount - currentLimit;
    if (requestedIncrease <= 0) throw ApiError.badRequest('Requested amount must be higher than current limit');

    const pending = await prisma.creditRequest.findFirst({ where: { userId: req.user.userId, status: 'PENDING' }, select: { id: true } });
    if (pending) throw ApiError.conflict('You already have a credit request under review');

    const request = await prisma.creditRequest.create({
      data: { userId: req.user.userId, amount, currentLimit, requestedIncrease, notes, status: 'PENDING' },
    });
    res.status(201).json({ success: true, data: request });
  } catch (err) { handleApiError(err, res); }
}

export default withAuth(handler);
