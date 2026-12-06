import type { NextApiResponse } from 'next';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '../../../lib/prisma';
import { withAdmin, AuthenticatedRequest } from '../../../lib/middleware';
import { handleApiError } from '../../../lib/errors';
import { getPaginationParams, createPaginatedResult } from '../../../lib/helpers';
import { getStateCodeFromGSTIN } from '../../../lib/gst';
import { companyField, emailField, gstinField, nameField, optionalText, passwordField, phoneField } from '../../../lib/validation';

const ROLES = ['ADMIN', 'DEALER', 'B2B_CUSTOMER', 'RETAIL_CUSTOMER'] as const;

const listQuerySchema = z.object({
  page: z.coerce.number().optional(),
  limit: z.coerce.number().optional(),
  role: z.enum(ROLES).optional(),
  isVerified: z.enum(['true', 'false']).optional(),
  isActive: z.enum(['true', 'false']).optional(),
});

const createUserSchema = z.object({
  email: emailField,
  phone: phoneField,
  password: passwordField,
  name: nameField,
  role: z.enum(ROLES),
  companyName: optionalText(companyField),
  gstNumber: optionalText(gstinField),
});

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') {
      const parsed = listQuerySchema.safeParse(req.query);
      if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.issues[0].message });

      const { page = 1, limit = 20 } = parsed.data;
      const { skip, take } = getPaginationParams({ page, limit });
      const where: any = {};
      if (parsed.data.role) where.role = parsed.data.role;
      if (parsed.data.isVerified !== undefined) where.isVerified = parsed.data.isVerified === 'true';
      if (parsed.data.isActive !== undefined) where.isActive = parsed.data.isActive === 'true';

      const [users, total] = await Promise.all([
        prisma.user.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, select: { id: true, email: true, phone: true, name: true, role: true, companyName: true, gstNumber: true, isVerified: true, isActive: true, createdAt: true, _count: { select: { orders: true, quotes: true } } } }),
        prisma.user.count({ where }),
      ]);
      return res.json({ success: true, ...createPaginatedResult(users, total, page, limit) });
    }

    if (req.method === 'POST') {
      const parsed = createUserSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.issues[0].message });
      const input = parsed.data;

      const existingUser = await prisma.user.findFirst({ where: { OR: [{ email: input.email }, { phone: input.phone }] }, select: { id: true } });
      if (existingUser) return res.status(409).json({ success: false, message: 'User with this email or phone already exists' });

      const passwordHash = await bcrypt.hash(input.password, 12);
      const user = await prisma.user.create({
        data: {
          email: input.email, phone: input.phone, passwordHash, name: input.name, role: input.role,
          companyName: input.companyName, gstNumber: input.gstNumber,
          stateCode: input.gstNumber ? getStateCodeFromGSTIN(input.gstNumber) : undefined,
          isVerified: true, isActive: true,
        },
        select: { id: true, email: true, name: true, role: true, companyName: true, isVerified: true, isActive: true, createdAt: true },
      });
      return res.status(201).json({ success: true, message: 'User created successfully', data: user });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  } catch (err) { handleApiError(err, res); }
}

export default withAdmin(handler);
