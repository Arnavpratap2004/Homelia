import type { NextApiResponse } from 'next';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '../../../lib/prisma';
import { withAuth, AuthenticatedRequest } from '../../../lib/middleware';
import { handleApiError, ApiError } from '../../../lib/errors';
import { passwordField } from '../../../lib/validation';
import { generateAccessToken, generateRefreshToken } from '../../../lib/auth';
import { rateLimit } from '../../../lib/rateLimit';

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password').max(200),
  newPassword: passwordField,
}).refine(d => d.currentPassword !== d.newPassword, { message: 'Choose a password different from your current one', path: ['newPassword'] });

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }
  try {
    if (!rateLimit(res, `password:user:${req.user!.userId}`, 5, 15 * 60 * 1000)) return;
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.issues[0].message });

    const user = await prisma.user.findUnique({ where: { id: req.user!.userId }, select: { passwordHash: true } });
    if (!user) throw ApiError.notFound('User not found');

    const isValid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!isValid) throw ApiError.badRequest('Current password is incorrect');

    const newHash = await bcrypt.hash(parsed.data.newPassword, 12);
    // A new refresh token replaces the old one, so other signed-in devices can't renew their session
    const accessToken = generateAccessToken(req.user!.userId, req.user!.role);
    const refreshToken = generateRefreshToken(req.user!.userId);
    await prisma.user.update({ where: { id: req.user!.userId }, data: { passwordHash: newHash, refreshToken } });

    res.json({ success: true, message: 'Password changed successfully', data: { tokens: { accessToken, refreshToken } } });
  } catch (err) {
    handleApiError(err, res);
  }
}

export default withAuth(handler);
