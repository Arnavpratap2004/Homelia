import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { prisma } from '../../../../../lib/prisma';
import { withAdmin, AuthenticatedRequest } from '../../../../../lib/middleware';
import { handleApiError } from '../../../../../lib/errors';
import { assertAdminRemains } from '../../../../../lib/users';

const roleSchema = z.object({ role: z.enum(['ADMIN', 'DEALER', 'B2B_CUSTOMER', 'RETAIL_CUSTOMER']) });

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') { res.setHeader('Allow', 'PATCH'); return res.status(405).json({ success: false, message: 'Method not allowed' }); }
  try {
    const id = req.query.id as string;
    const parsed = roleSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Choose a valid role' });

    const user = await prisma.$transaction(async tx => {
      await assertAdminRemains(tx, id, req.user!.userId);
      // A role change ends the user's current refresh session so the new role applies cleanly
      return tx.user.update({ where: { id }, data: { role: parsed.data.role, refreshToken: null }, select: { id: true, email: true, name: true, role: true } });
    });
    res.json({ success: true, message: 'User role updated', data: user });
  } catch (err) { handleApiError(err, res); }
}

export default withAdmin(handler);
