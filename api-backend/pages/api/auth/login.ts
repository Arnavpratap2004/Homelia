import type { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '../../../lib/prisma';
import { generateAccessToken, generateRefreshToken } from '../../../lib/auth';
import { handleApiError, ApiError } from '../../../lib/errors';
import { clientIp, rateLimit, resetRateLimit } from '../../../lib/rateLimit';

const loginSchema = z.object({
  email: z.string().trim().max(254).email('Invalid email'),
  password: z.string().min(1, 'Password is required').max(200),
  role: z.enum(['ADMIN', 'DEALER', 'B2B_CUSTOMER', 'RETAIL_CUSTOMER']).optional(),
});

// Hash of a random value nobody knows; compared against when the email doesn't exist
const DUMMY_HASH = '$2b$12$byBM/dwJ.wt1dv8bkcmjS.t4U42rCXqpVhwdlu2hUgA0ujCx1DgGC';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: parsed.error.issues[0].message });
    }
    const input = parsed.data;
    const emailKey = `login:email:${input.email.trim().toLowerCase()}`;
    // Per address and per network, so one account can't be guessed at and one client can't spray many
    if (!rateLimit(res, `login:ip:${clientIp(req)}`, 30, 15 * 60 * 1000)) return;
    if (!rateLimit(res, emailKey, 8, 15 * 60 * 1000)) return;

    const user = await prisma.user.findUnique({ where: { email: input.email.trim().toLowerCase() } });

    // Always run bcrypt so unknown emails take as long as wrong passwords, and say nothing
    // about the account (active, role) until the password is proven
    const isValid = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !isValid) throw ApiError.unauthorized('Invalid email or password');
    if (!user.isActive) throw ApiError.forbidden('This account has been deactivated. Please contact Homelia support.');

    // Strict role check
    if (input.role && user.role !== input.role) {
      throw ApiError.forbidden(`Access Denied: You cannot log in to this portal as ${user.role}`);
    }

    resetRateLimit(emailKey);
    const accessToken = generateAccessToken(user.id, user.role);
    const refreshToken = generateRefreshToken(user.id);
    await prisma.user.update({ where: { id: user.id }, data: { refreshToken } });

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user.id, email: user.email, phone: user.phone, name: user.name,
          role: user.role, companyName: user.companyName, gstNumber: user.gstNumber, isVerified: user.isVerified,
          creditLimit: user.creditLimit, billingAddress: user.billingAddress, shippingAddress: user.shippingAddress,
        },
        tokens: { accessToken, refreshToken },
      },
    });
  } catch (err) {
    handleApiError(err, res);
  }
}
