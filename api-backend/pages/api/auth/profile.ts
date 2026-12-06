import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { withAuth, AuthenticatedRequest } from '../../../lib/middleware';
import { handleApiError, ApiError } from '../../../lib/errors';
import { getStateCodeFromGSTIN } from '../../../lib/gst';
import { addressField, companyField, gstinField, nameField, phoneField } from '../../../lib/validation';

// Empty strings clear optional business fields
const clearable = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(value => (typeof value === 'string' && value.trim() === '' ? null : value), schema.nullable().optional());

const updateProfileSchema = z.object({
  name: nameField.optional(),
  phone: phoneField.optional(),
  companyName: clearable(companyField),
  gstNumber: clearable(gstinField),
  billingAddress: addressField.optional(),
  shippingAddress: addressField.optional(),
});

const USER_SELECT = {
  id: true, email: true, phone: true, name: true, role: true, companyName: true, gstNumber: true,
  isVerified: true, creditLimit: true, billingAddress: true, shippingAddress: true,
} as const;

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'PUT') {
    res.setHeader('Allow', 'PUT');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.issues[0].message });

    const data = parsed.data;
    const current = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: { role: true, isVerified: true, companyName: true, gstNumber: true },
    });
    if (!current) throw ApiError.notFound('User not found');

    // GSTIN and company name decide trade pricing and the tax split, so they are locked once verified
    const isTradeAccount = current.role === 'DEALER' || current.role === 'B2B_CUSTOMER';
    const changes = (next: string | null | undefined, prev: string | null) => next !== undefined && (next ?? null) !== (prev ?? null);
    if (isTradeAccount && current.isVerified && (changes(data.gstNumber, current.gstNumber) || changes(data.companyName, current.companyName))) {
      throw ApiError.badRequest('Your business details are verified. Contact Homelia support to change your company name or GSTIN.');
    }

    if (data.phone) {
      const existing = await prisma.user.findFirst({ where: { phone: data.phone, id: { not: req.user!.userId } }, select: { id: true } });
      if (existing) throw ApiError.conflict('Phone number already in use');
    }

    const user = await prisma.user.update({
      where: { id: req.user!.userId },
      data: {
        name: data.name,
        phone: data.phone,
        companyName: data.companyName,
        gstNumber: data.gstNumber,
        ...(data.gstNumber !== undefined && { stateCode: data.gstNumber ? getStateCodeFromGSTIN(data.gstNumber) : null }),
        billingAddress: data.billingAddress,
        shippingAddress: data.shippingAddress,
      },
      select: USER_SELECT,
    });

    res.json({ success: true, message: 'Profile updated', data: user });
  } catch (err) {
    handleApiError(err, res);
  }
}

export default withAuth(handler);
