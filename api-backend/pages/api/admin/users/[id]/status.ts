import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { prisma } from '../../../../../lib/prisma';
import { withAdmin, AuthenticatedRequest } from '../../../../../lib/middleware';
import { handleApiError, ApiError } from '../../../../../lib/errors';
import { assertAdminRemains } from '../../../../../lib/users';

const statusSchema = z.object({ isActive: z.boolean() });

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  try {
    const id = req.query.id as string;

    if (req.method === 'PATCH') {
      const parsed = statusSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ success: false, message: 'isActive must be true or false' });
      const { isActive } = parsed.data;

      const user = await prisma.$transaction(async tx => {
        if (!isActive) await assertAdminRemains(tx, id, req.user!.userId);
        // Deactivating also ends the refresh session; withAuth already rejects inactive users
        return tx.user.update({ where: { id }, data: { isActive, ...(!isActive && { refreshToken: null }) }, select: { id: true, email: true, name: true, isActive: true } });
      });
      return res.json({ success: true, message: isActive ? 'User activated' : 'User deactivated', data: user });
    }

    if (req.method === 'DELETE') {
      await prisma.$transaction(async tx => {
        await assertAdminRemains(tx, id, req.user!.userId);
        const history = await tx.user.findUnique({ where: { id }, select: { _count: { select: { orders: true, quotes: true, creditRequests: true } } } });
        if (history && (history._count.orders || history._count.quotes || history._count.creditRequests)) {
          throw ApiError.conflict('This user has orders, quotes or credit requests. Suspend the account instead of deleting it.');
        }
        await tx.notification.deleteMany({ where: { recipientId: id } });
        await tx.user.delete({ where: { id } });
      });
      return res.json({ success: true, message: 'User deleted successfully' });
    }

    res.setHeader('Allow', 'PATCH, DELETE');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  } catch (err) { handleApiError(err, res); }
}

export default withAdmin(handler);
