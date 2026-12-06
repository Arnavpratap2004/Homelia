import type { NextApiResponse } from 'next';
import { prisma } from '../../../../lib/prisma';
import { withAdmin, AuthenticatedRequest } from '../../../../lib/middleware';
import { handleApiError, ApiError } from '../../../../lib/errors';
import { generateInvoiceNumber } from '../../../../lib/helpers';
import { getFinancialYear, getStateCodeFromGSTIN, splitGST } from '../../../../lib/gst';

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ success: false, message: 'Method not allowed' }); }
  try {
    const quoteId = req.query.quoteId as string;
    const quote = await prisma.quote.findUnique({ where: { id: quoteId }, include: { user: { select: { name: true, companyName: true, gstNumber: true, stateCode: true, billingAddress: true } }, order: { select: { id: true, billingAddress: true } } } });
    if (!quote) throw ApiError.notFound('Quote not found');
    if (!quote.totalAmount) throw ApiError.badRequest('Quote has not been priced yet');

    // Invoices belong to an order. Creating a placeholder order here would take the quote's
    // one order slot and block the real conversion, so the quote must be converted first.
    if (!quote.order) throw ApiError.badRequest('Convert this quote to an order before issuing a proforma invoice');
    const orderId = quote.order.id;

    const financialYear = getFinancialYear();
    const invoiceNumber = await generateInvoiceNumber(financialYear, 'PRO');
    const subtotal = quote.subtotal?.toNumber() || 0;
    const sellerStateCode = process.env.SELLER_STATE_CODE || '27';
    const buyerStateCode = quote.user.stateCode || getStateCodeFromGSTIN(quote.user.gstNumber || '') || '27';
    const gst = splitGST(subtotal, quote.totalTax?.toNumber() || 0, sellerStateCode, buyerStateCode);
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber, financialYear, invoiceType: 'PROFORMA', orderId,
        subtotal: quote.subtotal || 0, cgst: gst.cgst, sgst: gst.sgst, igst: gst.igst,
        totalTax: quote.totalTax || 0, freightCharges: quote.freightCharges || 0, discount: quote.discount || 0, totalAmount: quote.totalAmount!,
        buyerName: quote.user.companyName || quote.user.name, buyerGstin: quote.user.gstNumber, buyerStateCode,
        buyerAddress: (quote.user.billingAddress || quote.order.billingAddress || {}) as any,
        sellerGstin: process.env.SELLER_GSTIN || '', sellerStateCode,
        sellerAddress: { name: process.env.SELLER_NAME, address: process.env.SELLER_ADDRESS, phone: process.env.SELLER_PHONE, email: process.env.SELLER_EMAIL },
        dueDate: quote.validUntil,
      },
    });
    res.status(201).json({ success: true, message: 'Proforma invoice generated', data: invoice });
  } catch (err) { handleApiError(err, res); }
}
export default withAdmin(handler);
