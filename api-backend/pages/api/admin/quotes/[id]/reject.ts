import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { prisma } from '../../../../../lib/prisma';
import { withAdmin, AuthenticatedRequest } from '../../../../../lib/middleware';
import { handleApiError, ApiError } from '../../../../../lib/errors';
import { notesField } from '../../../../../lib/validation';

const rejectSchema = z.object({ reason: notesField.optional() });
// A converted quote already has an order; cancel that order instead
const REJECTABLE = ['REQUESTED', 'UNDER_REVIEW', 'NEGOTIATING', 'QUOTED', 'APPROVED'] as const;

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') { res.setHeader('Allow', 'PATCH'); return res.status(405).json({ success: false, message: 'Method not allowed' }); }
  try {
    const id = req.query.id as string;
    const parsed = rejectSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.issues[0].message });

    const updated = await prisma.quote.updateMany({
      where: { id, status: { in: [...REJECTABLE] } },
      data: { status: 'REJECTED', rejectionReason: parsed.data.reason || null },
    });
    const quote = await prisma.quote.findUnique({ where: { id }, select: { id: true, quoteNumber: true, status: true, userId: true } });
    if (!quote) throw ApiError.notFound('Quote not found');
    if (updated.count === 0) throw ApiError.badRequest(`This quote is ${quote.status.toLowerCase()} and can't be rejected`);

    await prisma.notification.create({ data: { type: 'QUOTE_STATUS_UPDATE', title: 'Quote Update', message: `Your quote has been rejected: ${quote.quoteNumber}`, data: { quoteNumber: quote.quoteNumber, status: 'REJECTED' }, recipientId: quote.userId } });
    res.json({ success: true, message: 'Quote rejected', data: quote });
  } catch (err) { handleApiError(err, res); }
}

export default withAdmin(handler);
