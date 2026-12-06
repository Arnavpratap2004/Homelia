import type { NextApiResponse } from 'next';
import { prisma } from '../../../../lib/prisma';
import { withAuth, AuthenticatedRequest } from '../../../../lib/middleware';
import { handleApiError, ApiError } from '../../../../lib/errors';
import { changeOrderStatus } from '../../../../lib/orders';

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') {
    res.setHeader('Allow', 'PATCH');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  try {
    const id = req.query.id as string;
    const isAdmin = req.user!.role === 'ADMIN';

    const order = await prisma.order.findUnique({ where: { id }, select: { userId: true } });
    if (!order || (!isAdmin && order.userId !== req.user!.userId)) throw ApiError.notFound('Order not found');

    // Customers can cancel only before the order is being prepared
    await changeOrderStatus(id, 'CANCELLED', { allowedFrom: ['PENDING', 'CONFIRMED'] });
    res.json({ success: true, message: 'Order cancelled' });
  } catch (err) {
    handleApiError(err, res);
  }
}

export default withAuth(handler);
