import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { prisma } from '../../../../../lib/prisma';
import { withAdmin, AuthenticatedRequest } from '../../../../../lib/middleware';
import { handleApiError } from '../../../../../lib/errors';
import { changeOrderStatus } from '../../../../../lib/orders';
import { notesField } from '../../../../../lib/validation';

const updateStatusSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'INVOICED', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED']),
  adminNotes: notesField.optional(),
});

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') { res.setHeader('Allow', 'PATCH'); return res.status(405).json({ success: false, message: 'Method not allowed' }); }
  try {
    const id = req.query.id as string;
    const parsed = updateStatusSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.issues[0].message });

    const order = await changeOrderStatus(id, parsed.data.status, { adminNotes: parsed.data.adminNotes });
    if (order.previousStatus !== order.status) {
      await prisma.notification.create({
        data: {
          type: 'ORDER_STATUS_UPDATE', title: 'Order Update',
          message: `Order ${order.orderNumber} status: ${order.status}`,
          data: { orderNumber: order.orderNumber, status: order.status },
          recipientId: order.userId,
        },
      });
    }
    res.json({ success: true, message: 'Order status updated', data: { id: order.id, orderNumber: order.orderNumber, status: order.status } });
  } catch (err) { handleApiError(err, res); }
}

export default withAdmin(handler);
