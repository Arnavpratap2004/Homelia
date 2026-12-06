import type { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '../../../lib/prisma';
import { generateAccessToken, generateRefreshToken } from '../../../lib/auth';
import { handleApiError, ApiError } from '../../../lib/errors';
import { clientIp, rateLimit } from '../../../lib/rateLimit';
import { getStateCodeFromGSTIN } from '../../../lib/gst';
import { companyField, emailField, gstinField, nameField, optionalText, passwordField, phoneField } from '../../../lib/validation';

const registerSchema = z.object({
  email: emailField,
  phone: phoneField,
  password: passwordField,
  name: nameField,
  companyName: optionalText(companyField),
  gstNumber: optionalText(gstinField),
  // Dealer and admin accounts are created by Homelia staff, never by self sign-up
  role: z.enum(['B2B_CUSTOMER', 'RETAIL_CUSTOMER']).optional(),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  try {
    if (!rateLimit(res, `register:ip:${clientIp(req)}`, 10, 60 * 60 * 1000)) return;
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: parsed.error.issues[0].message });
    }

    const input = parsed.data;

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: input.email }, { phone: input.phone }] },
      select: { email: true },
    });
    if (existing) {
      if (existing.email === input.email) throw ApiError.conflict('Email already registered');
      throw ApiError.conflict('Phone number already registered');
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const role = input.role || 'RETAIL_CUSTOMER';

    // One transaction so a failed notification can't leave a half-created account behind
    const { user, accessToken, refreshToken } = await prisma.$transaction(async tx => {
      const created = await tx.user.create({
        data: {
          email: input.email,
          phone: input.phone,
          passwordHash,
          name: input.name,
          companyName: input.companyName,
          gstNumber: input.gstNumber,
          stateCode: input.gstNumber ? getStateCodeFromGSTIN(input.gstNumber) : undefined,
          role,
        },
        select: { id: true, email: true, phone: true, name: true, role: true, companyName: true, gstNumber: true, isVerified: true, creditLimit: true },
      });

      const access = generateAccessToken(created.id, created.role);
      const refresh = generateRefreshToken(created.id);
      await tx.user.update({ where: { id: created.id }, data: { refreshToken: refresh } });

      await tx.notification.create({
        data: {
          type: 'USER_REGISTERED',
          title: 'New User Registration',
          message: `New ${created.role.toLowerCase().replace('_', ' ')} registered: ${created.name} (${created.email})`,
          data: { userId: created.id, name: created.name, email: created.email, role: created.role },
          recipientRole: 'ADMIN',
        },
      });

      return { user: created, accessToken: access, refreshToken: refresh };
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: { user, tokens: { accessToken, refreshToken } },
    });
  } catch (err) {
    handleApiError(err, res);
  }
}
