import type { NextApiResponse } from 'next';
import { prisma } from '../../../../lib/prisma';
import { withAuth, AuthenticatedRequest } from '../../../../lib/middleware';
import { handleApiError, ApiError } from '../../../../lib/errors';
import { LINE_PRODUCT_SELECT } from '../../../../lib/selects';

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }
  try {
    const id = req.query.id as string;
    const isAdmin = req.user!.role === 'ADMIN';
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        user: { select: { name: true, email: true, phone: true, companyName: true, gstNumber: true } },
        items: { include: { product: { select: LINE_PRODUCT_SELECT } } },
        invoices: true, payments: true, shipments: true,
      },
    });
    // Same answer for missing and not-yours, so order ids can't be probed
    if (!order || (!isAdmin && order.userId !== req.user!.userId)) throw ApiError.notFound('Order not found');
    res.json({ success: true, data: order });
  } catch (err) {
    handleApiError(err, res);
  }
}

export default withAuth(handler);
