import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '../../../lib/prisma';
import { handleApiError } from '../../../lib/errors';
import { clampTake } from '../../../lib/helpers';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }
  try {
    const limit = clampTake(req.query.limit, 10);
    const products = await prisma.product.findMany({
      where: { isFeatured: true, isActive: true, productCode: { not: 'MISC-001' } },
      take: limit,
      select: {
        id: true, name: true, productCode: true, brand: true, category: true, finish: true, texture: true,
        price: true, isPriceOnRequest: true, moq: true, stockQuantity: true, images: true, colors: true,
        isFeatured: true, isBestseller: true,
      },
    });
    res.json({ success: true, data: products });
  } catch (err) {
    handleApiError(err, res);
  }
}
