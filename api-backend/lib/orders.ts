import type { OrderStatus } from '@prisma/client';
import { prisma } from './prisma';
import { ApiError } from './errors';

/** Moves an order may make. Anything else (for example DELIVERED back to PENDING) is rejected. */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'PROCESSING', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'INVOICED', 'SHIPPED', 'CANCELLED'],
  PROCESSING: ['INVOICED', 'SHIPPED', 'CANCELLED'],
  INVOICED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: ['REFUNDED'],
  CANCELLED: [],
  REFUNDED: [],
};

const label = (status: string) => status.charAt(0) + status.slice(1).toLowerCase();

/**
 * Change an order's status in one transaction. The update is conditional on the status we
 * read, so two concurrent requests can't both apply, and stock is returned exactly once
 * when an order is cancelled.
 */
export async function changeOrderStatus(id: string, next: OrderStatus, options: { adminNotes?: string; allowedFrom?: OrderStatus[] } = {}) {
  return prisma.$transaction(async tx => {
    const order = await tx.order.findUnique({ where: { id }, select: { id: true, status: true, orderNumber: true, userId: true, items: { select: { productId: true, quantity: true } } } });
    if (!order) throw ApiError.notFound('Order not found');

    const allowed = options.allowedFrom ? options.allowedFrom.includes(order.status) && ORDER_TRANSITIONS[order.status].includes(next) : ORDER_TRANSITIONS[order.status].includes(next);
    if (order.status !== next && !allowed) {
      throw ApiError.badRequest(`An order that is ${label(order.status).toLowerCase()} can't be changed to ${label(next).toLowerCase()}`);
    }

    const updated = await tx.order.updateMany({
      where: { id, status: order.status },
      data: { status: next, ...(options.adminNotes !== undefined && { adminNotes: options.adminNotes }) },
    });
    if (updated.count === 0) throw ApiError.conflict('This order was just updated. Refresh and try again.');

    if (next === 'CANCELLED' && order.status !== 'CANCELLED') {
      for (const item of order.items) {
        await tx.product.update({ where: { id: item.productId }, data: { stockQuantity: { increment: item.quantity } } });
      }
    }

    return { ...order, previousStatus: order.status, status: next };
  });
}
