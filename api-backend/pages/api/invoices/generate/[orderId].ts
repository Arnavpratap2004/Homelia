import type { NextApiResponse } from 'next';
import { prisma } from '../../../../lib/prisma';
import { withAdmin, AuthenticatedRequest } from '../../../../lib/middleware';
import { handleApiError, ApiError } from '../../../../lib/errors';
import { generateInvoiceNumber } from '../../../../lib/helpers';
import { getFinancialYear } from '../../../../lib/gst';

// Tax invoices need a confirmed order. Confirmed and in-progress orders move to INVOICED;
// orders already shipped without one (older records) keep their status.
const ADVANCE_TO_INVOICED = ['CONFIRMED', 'PROCESSING'] as const;
const INVOICEABLE = [...ADVANCE_TO_INVOICED, 'INVOICED', 'SHIPPED', 'DELIVERED'];

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ success: false, message: 'Method not allowed' }); }
  try {
    const orderId = req.query.orderId as string;
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { user: { select: { name: true, companyName: true, gstNumber: true, stateCode: true } } },
    });
    if (!order) throw ApiError.notFound('Order not found');
    if (!INVOICEABLE.includes(order.status)) throw ApiError.badRequest('Confirm the order before generating its tax invoice');

    const financialYear = getFinancialYear();

    const invoice = await prisma.$transaction(async tx => {
      // Moving the order to INVOICED inside the transaction blocks a second invoice for it
      if ((ADVANCE_TO_INVOICED as readonly string[]).includes(order.status)) {
        const claimed = await tx.order.updateMany({ where: { id: orderId, status: order.status }, data: { status: 'INVOICED' } });
        if (claimed.count === 0) throw ApiError.conflict('This order was just updated. Refresh and try again.');
      }
      const existing = await tx.invoice.findFirst({ where: { orderId, invoiceType: 'TAX_INVOICE' }, select: { id: true } });
      if (existing) throw ApiError.conflict('Tax invoice already exists for this order');

      const invoiceNumber = await generateInvoiceNumber(financialYear, 'INV');
      return tx.invoice.create({
        data: {
          invoiceNumber, financialYear, invoiceType: 'TAX_INVOICE', orderId,
          subtotal: order.subtotal, cgst: order.cgst, sgst: order.sgst, igst: order.igst,
          totalTax: order.totalTax, freightCharges: order.freightCharges, discount: order.discount, totalAmount: order.totalAmount,
          buyerName: order.user.companyName || order.user.name, buyerGstin: order.user.gstNumber, buyerStateCode: order.user.stateCode,
          buyerAddress: order.billingAddress as object,
          sellerGstin: process.env.SELLER_GSTIN || '', sellerStateCode: process.env.SELLER_STATE_CODE || '27',
          sellerAddress: { name: process.env.SELLER_NAME, address: process.env.SELLER_ADDRESS, phone: process.env.SELLER_PHONE, email: process.env.SELLER_EMAIL },
          dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
        },
      });
    });

    if ((ADVANCE_TO_INVOICED as readonly string[]).includes(order.status)) await prisma.notification.create({
      data: {
        type: 'ORDER_STATUS_UPDATE', title: 'Order Update',
        message: `Order ${order.orderNumber} status: INVOICED`,
        data: { orderNumber: order.orderNumber, status: 'INVOICED' },
        recipientId: order.userId,
      },
    });

    res.status(201).json({ success: true, message: 'Tax invoice generated', data: invoice });
  } catch (err) { handleApiError(err, res); }
}

export default withAdmin(handler);
