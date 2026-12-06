import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { withAuth, AuthenticatedRequest } from '../../../../lib/middleware';
import { handleApiError, ApiError } from '../../../../lib/errors';
import { generateOrderNumber } from '../../../../lib/helpers';
import { calculateItemTax, DEFAULT_GST_RATE, getStateCodeFromGSTIN, getStateCodeFromName, roundToTwo, splitGST } from '../../../../lib/gst';
import { LINE_PRODUCT_SELECT } from '../../../../lib/selects';
import { addressField } from '../../../../lib/validation';

const convertSchema = z.object({ shippingAddress: addressField, billingAddress: addressField });
const SELLER_STATE_CODE = process.env.SELLER_STATE_CODE || '27';

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ success: false, message: 'Method not allowed' }); }
  try {
    const id = req.query.id as string;
    const parsed = convertSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.issues[0].message });

    const quote = await prisma.quote.findUnique({
      where: { id },
      include: { items: { include: { product: { select: { name: true, gstRate: true } } } } },
    });
    if (!quote || quote.userId !== req.user!.userId) throw ApiError.notFound('Quote not found');
    if (quote.status !== 'APPROVED') throw ApiError.badRequest('Quote must be approved before conversion');
    if (quote.validUntil && quote.validUntil < new Date()) throw ApiError.badRequest('Quote has expired');
    if (quote.items.some(item => item.quotedPrice === null)) throw ApiError.badRequest('This quote has unpriced items. Please contact Homelia.');

    const user = await prisma.user.findUnique({ where: { id: req.user!.userId }, select: { gstNumber: true, stateCode: true } });
    const buyerStateCode = user?.stateCode || getStateCodeFromGSTIN(user?.gstNumber || '') || getStateCodeFromName(parsed.data.shippingAddress.state) || '27';

    // The order uses exactly the prices, freight and discount the customer was shown
    let subtotal = 0;
    let taxTotal = 0;
    const orderItemsData = quote.items.map(item => {
      const quantity = item.quotedQty || item.requestedQty;
      const unitPrice = item.quotedPrice!.toNumber();
      const taxRate = item.product.gstRate?.toNumber() || DEFAULT_GST_RATE;
      const line = calculateItemTax(quantity, unitPrice, taxRate);
      subtotal += line.subtotal;
      taxTotal += line.taxAmount;
      return { productId: item.productId, name: item.product.name, quantity, unitPrice, taxRate, taxAmount: line.taxAmount, totalPrice: line.totalPrice };
    });

    const gst = splitGST(subtotal, taxTotal, SELLER_STATE_CODE, buyerStateCode);
    const freightCharges = quote.freightCharges?.toNumber() ?? 0;
    const discount = quote.discount?.toNumber() ?? 0;
    const totalAmount = roundToTwo(gst.totalAmount + freightCharges - discount);
    const orderNumber = await generateOrderNumber();

    const order = await prisma.$transaction(async tx => {
      // Claim the quote first so a double submit can't create two orders
      const claimed = await tx.quote.updateMany({ where: { id, status: 'APPROVED' }, data: { status: 'CONVERTED' } });
      if (claimed.count === 0) throw ApiError.conflict('This quote has already been converted');

      for (const item of orderItemsData) {
        const reserved = await tx.product.updateMany({
          where: { id: item.productId, stockQuantity: { gte: item.quantity } },
          data: { stockQuantity: { decrement: item.quantity } },
        });
        if (reserved.count === 0) throw ApiError.badRequest(`Not enough stock of ${item.name} right now. Please contact Homelia to schedule this order.`);
      }

      return tx.order.create({
        data: {
          orderNumber, userId: req.user!.userId, orderType: 'RFQ', status: 'PENDING',
          subtotal: gst.subtotal, cgst: gst.cgst, sgst: gst.sgst, igst: gst.igst, totalTax: gst.totalTax,
          freightCharges, discount, totalAmount, balanceDue: totalAmount, quoteId: id,
          shippingAddress: parsed.data.shippingAddress, billingAddress: parsed.data.billingAddress,
          items: { create: orderItemsData.map(({ name: _name, ...item }) => item) },
        },
        include: { items: { include: { product: { select: LINE_PRODUCT_SELECT } } } },
      });
    });

    res.status(201).json({ success: true, message: 'Quote converted to order', data: order });
  } catch (err) { handleApiError(err, res); }
}

export default withAuth(handler);
