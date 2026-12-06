import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { withAdmin, AuthenticatedRequest } from '../../../lib/middleware';
import { handleApiError, ApiError } from '../../../lib/errors';
import { generateInvoiceNumber, generateOrderNumber } from '../../../lib/helpers';
import { calculateItemTax, getFinancialYear, getStateCodeFromGSTIN, getStateCodeFromName, splitGST } from '../../../lib/gst';
import { addressField, emailField, gstinField, nameField, optionalText, phoneField } from '../../../lib/validation';

const manualInvoiceSchema = z.object({
  customer: z.object({
    name: nameField,
    email: emailField,
    phone: phoneField,
    address: addressField,
    gstin: optionalText(gstinField),
  }),
  items: z.array(z.object({
    productName: z.string().trim().min(1).max(200),
    // OrderItem.quantity is an integer column
    quantity: z.number().int('Quantity must be a whole number').positive().max(100000),
    unitPrice: z.number().min(0).max(10_000_000),
    taxRate: z.number().min(0).max(28),
  })).min(1).max(50),
});

const SELLER_STATE_CODE = process.env.SELLER_STATE_CODE || '27';

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ success: false, message: 'Method not allowed' }); }
  try {
    const parsed = manualInvoiceSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.issues[0].message });
    const data = parsed.data;

    // Place of supply decides CGST + SGST (same state) or IGST
    const buyerStateCode = getStateCodeFromGSTIN(data.customer.gstin || '') || getStateCodeFromName(data.customer.address.state) || SELLER_STATE_CODE;

    let subtotal = 0;
    let taxTotal = 0;
    const lines = data.items.map(item => {
      const line = calculateItemTax(item.quantity, item.unitPrice, item.taxRate);
      subtotal += line.subtotal;
      taxTotal += line.taxAmount;
      return { quantity: item.quantity, unitPrice: item.unitPrice, taxRate: item.taxRate, taxAmount: line.taxAmount, totalPrice: line.totalPrice };
    });
    const gst = splitGST(subtotal, taxTotal, SELLER_STATE_CODE, buyerStateCode);

    const [orderNumber, financialYear] = [await generateOrderNumber(), getFinancialYear()];

    const invoice = await prisma.$transaction(async tx => {
      // Manual invoices record the sale against the issuing admin
      const miscProduct = await tx.product.upsert({
        where: { productCode: 'MISC-001' },
        // Keep the placeholder out of the public catalogue
        update: { isActive: false },
        create: { name: 'Miscellaneous Item', productCode: 'MISC-001', description: 'Custom/Manual invoice item', brand: 'DURIAN', category: 'DECORATIVE', finish: 'MATTE', texture: 'Solid', thickness: '1mm', sheetSize: '8x4', applications: ['furniture'], isPriceOnRequest: true, stockQuantity: 0, isActive: false },
      });

      const order = await tx.order.create({
        data: {
          orderNumber, userId: req.user!.userId, status: 'INVOICED',
          subtotal: gst.subtotal, cgst: gst.cgst, sgst: gst.sgst, igst: gst.igst, totalTax: gst.totalTax, totalAmount: gst.totalAmount, balanceDue: gst.totalAmount,
          billingAddress: { ...data.customer.address, name: data.customer.name, email: data.customer.email, phone: data.customer.phone, gstin: data.customer.gstin ?? null },
          shippingAddress: data.customer.address,
          items: { create: lines.map(line => ({ productId: miscProduct.id, ...line })) },
          notes: `Manual invoice for ${data.customer.name}: ${data.items.map(item => item.productName).join(', ')}`.slice(0, 2000),
        },
      });

      const invoiceNumber = await generateInvoiceNumber(financialYear, 'INV');
      return tx.invoice.create({
        data: {
          invoiceNumber, financialYear, invoiceType: 'TAX_INVOICE', orderId: order.id,
          subtotal: gst.subtotal, cgst: gst.cgst, sgst: gst.sgst, igst: gst.igst, totalTax: gst.totalTax, totalAmount: gst.totalAmount,
          buyerName: data.customer.name, buyerGstin: data.customer.gstin, buyerStateCode,
          buyerAddress: { ...data.customer.address, email: data.customer.email, phone: data.customer.phone },
          sellerGstin: process.env.SELLER_GSTIN || '', sellerStateCode: SELLER_STATE_CODE,
          sellerAddress: { name: process.env.SELLER_NAME, address: process.env.SELLER_ADDRESS, phone: process.env.SELLER_PHONE, email: process.env.SELLER_EMAIL },
          dueDate: new Date(),
        },
      });
    });

    if (!invoice) throw ApiError.internal('Could not create the invoice');
    res.status(201).json({ success: true, message: 'Manual invoice created', data: invoice });
  } catch (err) { handleApiError(err, res); }
}

export default withAdmin(handler);
