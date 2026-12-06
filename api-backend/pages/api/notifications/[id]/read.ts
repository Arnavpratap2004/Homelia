import type { NextApiResponse } from 'next';
import { prisma } from '../../../../lib/prisma';
import { withAuth, AuthenticatedRequest } from '../../../../lib/middleware';
import { handleApiError, ApiError } from '../../../../lib/errors';

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') { res.setHeader('Allow', 'PATCH'); return res.status(405).json({ success: false, message: 'Method not allowed' }); }
  try {
    const id = req.query.id as string;
    // Only notifications addressed to this user, or to their role, can be marked
    const updated = await prisma.notification.updateMany({
      where: { id, OR: [{ recipientId: req.user!.userId }, { recipientRole: req.user!.role }] },
      data: { isRead: true, readAt: new Date() },
    });
    if (updated.count === 0) throw ApiError.notFound('Notification not found');
    res.json({ success: true, message: 'Notification marked as read' });
  } catch (err) { handleApiError(err, res); }
}

export default withAuth(handler);
