import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { prisma } from '../../../../../../lib/prisma';
import { withAdmin, AuthenticatedRequest } from '../../../../../../lib/middleware';
import { handleApiError, ApiError } from '../../../../../../lib/errors';
import { notesField } from '../../../../../../lib/validation';

const respondSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  adminNotes: notesField.optional(),
});

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') { res.setHeader('Allow', 'PATCH'); return res.status(405).json({ success: false, message: 'Method not allowed' }); }
  try {
    const id = req.query.id as string;
    const parsed = respondSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Invalid status' });
    const { status, adminNotes } = parsed.data;

    const result = await prisma.$transaction(async tx => {
      // Claim the request while it is still pending, so a double click can't apply it twice
      const claimed = await tx.creditRequest.updateMany({ where: { id, status: 'PENDING' }, data: { status, adminNotes } });
      const request = await tx.creditRequest.findUnique({ where: { id } });
      if (!request) throw ApiError.notFound('Request not found');
      if (claimed.count === 0) throw ApiError.badRequest('Request is already processed');

      // The dealer asked for a new total limit, so approval sets the limit to that amount
      if (status === 'APPROVED') {
        await tx.user.update({ where: { id: request.userId }, data: { creditLimit: request.amount } });
      }
      return request;
    });

    res.json({ success: true, data: result });
  } catch (err) { handleApiError(err, res); }
}

export default withAdmin(handler);
