import type { NextApiResponse } from 'next';
import { prisma } from '../../../lib/prisma';
import { withAuth, AuthenticatedRequest } from '../../../lib/middleware';
import { handleApiError, ApiError } from '../../../lib/errors';
import { amountInWords } from '../../../lib/gst';

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ success: false, message: 'Method not allowed' }); }
  try {
    const id = req.query.id as string;
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        order: {
          select: {
            id: true, orderNumber: true, userId: true, createdAt: true, shippingAddress: true, billingAddress: true,
            user: { select: { name: true, email: true, phone: true, companyName: true, gstNumber: true } },
            items: {
              select: {
                id: true, quantity: true, unitPrice: true, taxRate: true, taxAmount: true, totalPrice: true,
                product: { select: { id: true, name: true, productCode: true, hsnCode: true } },
              },
            },
          },
        },
      },
    });
    // Same answer for "missing" and "not yours" so invoice ids can't be probed
    if (!invoice || (req.user!.role !== 'ADMIN' && invoice.order.userId !== req.user!.userId)) {
      throw ApiError.notFound('Invoice not found');
    }
    res.json({ success: true, data: { ...invoice, amountInWords: amountInWords(invoice.totalAmount.toNumber()) } });
  } catch (err) { handleApiError(err, res); }
}

export default withAuth(handler);
