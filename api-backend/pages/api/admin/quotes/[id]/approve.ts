import type { NextApiResponse } from 'next';
import { prisma } from '../../../../../lib/prisma';
import { withAdmin, AuthenticatedRequest, pricingRole } from '../../../../../lib/middleware';
import { handleApiError, ApiError } from '../../../../../lib/errors';
import { getPriceForRole } from '../../../../../lib/helpers';
import { calculateItemTax, DEFAULT_GST_RATE, getStateCodeFromGSTIN, roundToTwo, splitGST } from '../../../../../lib/gst';

const OPEN_STATUSES = ['REQUESTED', 'UNDER_REVIEW', 'NEGOTIATING', 'QUOTED'] as const;
const SELLER_STATE_CODE = process.env.SELLER_STATE_CODE || '27';
const VALID_DAYS = 30;

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') { res.setHeader('Allow', 'PATCH'); return res.status(405).json({ success: false, message: 'Method not allowed' }); }
  try {
    const id = req.query.id as string;
    const quote = await prisma.quote.findUnique({
      where: { id },
      include: {
        user: { select: { role: true, isVerified: true, stateCode: true, gstNumber: true } },
        items: { include: { product: { select: { name: true, price: true, b2bPrice: true, dealerPrice: true, gstRate: true } } } },
      },
    });
    if (!quote) throw ApiError.notFound('Quote not found');
    if (!(OPEN_STATUSES as readonly string[]).includes(quote.status)) throw ApiError.badRequest(`This quote is already ${quote.status.toLowerCase()}`);

    // Lines without a negotiated price are approved at the customer's catalogue price
    const role = pricingRole({ userId: quote.userId, role: quote.user.role, isVerified: quote.user.isVerified });
    let subtotal = 0;
    let taxTotal = 0;
    let sheets = 0;
    const lines = quote.items.map(item => {
      const quantity = item.quotedQty || item.requestedQty;
      const price = item.quotedPrice?.toNumber() ?? getPriceForRole(role, item.product.price?.toNumber() ?? null, item.product.b2bPrice?.toNumber() ?? null, item.product.dealerPrice?.toNumber() ?? null);
      if (!price || price <= 0) throw ApiError.badRequest(`${item.product.name} has no catalogue price. Price this quote before approving it.`);
      const tax = calculateItemTax(quantity, price, item.product.gstRate?.toNumber() || DEFAULT_GST_RATE);
      subtotal += tax.subtotal;
      taxTotal += tax.taxAmount;
      sheets += quantity;
      return { id: item.id, quantity, price };
    });

    const priced = quote.subtotal !== null && quote.items.every(item => item.quotedPrice !== null);
    const buyerStateCode = quote.user.stateCode || getStateCodeFromGSTIN(quote.user.gstNumber || '') || '27';
    const gst = splitGST(subtotal, taxTotal, SELLER_STATE_CODE, buyerStateCode);
    const freightCharges = priced ? quote.freightCharges?.toNumber() ?? 0 : roundToTwo(Math.max(500, sheets * 50));
    const discount = priced ? quote.discount?.toNumber() ?? 0 : 0;
    const validUntil = quote.validUntil && quote.validUntil > new Date() ? quote.validUntil : new Date(Date.now() + VALID_DAYS * 24 * 60 * 60 * 1000);

    const result = await prisma.$transaction(async tx => {
      // Conditional on the quote still being open, so a double click can't approve twice
      const updated = await tx.quote.updateMany({
        where: { id, status: { in: [...OPEN_STATUSES] } },
        data: {
          status: 'APPROVED', subtotal: gst.subtotal, totalTax: gst.totalTax, freightCharges, discount,
          totalAmount: roundToTwo(gst.totalAmount + freightCharges - discount), validUntil,
        },
      });
      if (updated.count === 0) throw ApiError.conflict('This quote was just updated. Refresh and try again.');
      for (const line of lines) {
        await tx.quoteItem.update({ where: { id: line.id }, data: { quotedQty: line.quantity, quotedPrice: line.price } });
      }
      return tx.quote.findUniqueOrThrow({ where: { id }, select: { id: true, quoteNumber: true, status: true, totalAmount: true, validUntil: true, userId: true } });
    });

    await prisma.notification.create({ data: { type: 'QUOTE_STATUS_UPDATE', title: 'Quote Update', message: `Your quote has been approved: ${result.quoteNumber}`, data: { quoteNumber: result.quoteNumber, status: 'APPROVED' }, recipientId: result.userId } });
    res.json({ success: true, message: 'Quote approved', data: result });
  } catch (err) { handleApiError(err, res); }
}

export default withAdmin(handler);
