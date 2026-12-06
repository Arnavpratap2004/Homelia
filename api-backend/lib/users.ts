import type { Prisma } from '@prisma/client';
import { ApiError } from './errors';

/**
 * Stop an admin from locking everyone out: they can't demote, deactivate or delete their own
 * account here, and the last active admin can't be removed.
 */
export async function assertAdminRemains(tx: Prisma.TransactionClient, targetId: string, actingId: string) {
  if (targetId === actingId) throw ApiError.badRequest('You can’t change or remove your own admin account. Ask another admin.');
  const target = await tx.user.findUnique({ where: { id: targetId }, select: { role: true, isActive: true } });
  if (!target) throw ApiError.notFound('User not found');
  if (target.role === 'ADMIN' && target.isActive) {
    const activeAdmins = await tx.user.count({ where: { role: 'ADMIN', isActive: true } });
    if (activeAdmins <= 1) throw ApiError.badRequest('At least one active admin account is required');
  }
}
