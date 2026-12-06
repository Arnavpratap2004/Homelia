import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { withAdmin, AuthenticatedRequest } from '../../../../lib/middleware';
import { handleApiError, ApiError } from '../../../../lib/errors';
import { calculateItemTax, DEFAULT_GST_RATE, getStateCodeFromGSTIN, roundToTwo, splitGST } from '../../../../lib/gst';
import { LINE_PRODUCT_SELECT } from '../../../../lib/selects';
import { notesField } from '../../../../lib/validation';

const SELLER_STATE_CODE = process.env.SELLER_STATE_CODE || '27';

const pricingSchema = z.object({
  items: z.array(z.object({ quoteItemId: z.string().uuid(), quotedQty: z.number().int().min(1).max(100000), quotedPrice: z.number().positive().max(10_000_000) })).min(1),
  freightCharges: z.number().min(0).max(10_000_000).optional(),
  discount: z.number().min(0).max(10_000_000).optional(),
  validUntil: z.coerce.date().refine(d => d.getTime() > Date.now(), 'Validity date must be in the future'),
  adminNotes: notesField.optional(),
});

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') {
    res.setHeader('Allow', 'PATCH');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }
  try {
    const id = req.query.id as string;
    const parsed = pricingSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.issues[0].message });
    const pricing = parsed.data;

    const quote = await prisma.quote.findUnique({
      where: { id }, include: { items: { include: { product: { select: { gstRate: true } } } }, user: { select: { stateCode: true, gstNumber: true } } },
    });
    if (!quote) throw ApiError.notFound('Quote not found');
    if (!['REQUESTED', 'UNDER_REVIEW', 'NEGOTIATING', 'QUOTED'].includes(quote.status)) {
      throw ApiError.badRequest('Only open quotes can be priced');
    }
    // Every requested line needs a price, or conversion would invent one
    const pricedIds = new Set(pricing.items.map(item => item.quoteItemId));
    if (quote.items.some(item => !pricedIds.has(item.id))) throw ApiError.badRequest('Enter a price for every item in the quote');

    let subtotal = 0;
    let taxTotal = 0;
    const itemUpdates: { id: string; quotedQty: number; quotedPrice: number }[] = [];
    for (const pi of pricing.items) {
      const qi = quote.items.find((i: any) => i.id === pi.quoteItemId);
      if (!qi) throw ApiError.badRequest(`Quote item ${pi.quoteItemId} not found`);
      const line = calculateItemTax(pi.quotedQty, pi.quotedPrice, qi.product.gstRate?.toNumber() || DEFAULT_GST_RATE);
      subtotal += line.subtotal;
      taxTotal += line.taxAmount;
      itemUpdates.push({ id: pi.quoteItemId, quotedQty: pi.quotedQty, quotedPrice: pi.quotedPrice });
    }

    const buyerStateCode = quote.user.stateCode || getStateCodeFromGSTIN(quote.user.gstNumber || '') || '27';
    const gst = splitGST(subtotal, taxTotal, SELLER_STATE_CODE, buyerStateCode);
    const freightCharges = pricing.freightCharges || 0;
    const discount = pricing.discount || 0;
    if (discount > gst.totalAmount + freightCharges) throw ApiError.badRequest('Discount cannot exceed the quote total');
    const totalAmount = roundToTwo(gst.totalAmount + freightCharges - discount);

    const updatedQuote = await prisma.$transaction(async (tx) => {
      for (const item of itemUpdates) {
        await tx.quoteItem.update({ where: { id: item.id }, data: { quotedQty: item.quotedQty, quotedPrice: item.quotedPrice } });
      }
      return tx.quote.update({
        where: { id },
        data: { status: 'QUOTED', subtotal: gst.subtotal, totalTax: gst.totalTax, freightCharges, discount, totalAmount, validUntil: pricing.validUntil, adminNotes: pricing.adminNotes },
        include: { items: { include: { product: { select: LINE_PRODUCT_SELECT } } } },
      });
    });

    await prisma.notification.create({
      data: { type: 'QUOTE_STATUS_UPDATE', title: 'Quote Update', message: `Your quote is ready for review: ${quote.quoteNumber}`, data: { quoteNumber: quote.quoteNumber, status: 'QUOTED' }, recipientId: quote.userId },
    });

    res.json({ success: true, message: 'Quote pricing updated', data: updatedQuote });
  } catch (err) {
    handleApiError(err, res);
  }
}

export default withAdmin(handler);
