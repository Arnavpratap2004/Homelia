import { prisma } from './prisma';
import { toIST } from './gst';

/**
 * Generate unique order number: ORD-2024-00001
 */
export async function generateOrderNumber(): Promise<string> {
  const year = toIST().getUTCFullYear();
  const sequence = await prisma.orderSequence.upsert({
    where: { year },
    update: { lastNumber: { increment: 1 } },
    create: { year, lastNumber: 1, prefix: 'ORD' },
  });
  return `ORD-${year}-${sequence.lastNumber.toString().padStart(5, '0')}`;
}

/**
 * Generate unique quote number: RFQ-2024-00001
 */
export async function generateQuoteNumber(): Promise<string> {
  const year = toIST().getUTCFullYear();
  const sequence = await prisma.quoteSequence.upsert({
    where: { year },
    update: { lastNumber: { increment: 1 } },
    create: { year, lastNumber: 1, prefix: 'RFQ' },
  });
  return `RFQ-${year}-${sequence.lastNumber.toString().padStart(5, '0')}`;
}

/**
 * Generate unique invoice number: INV/2024-25/00001
 */
export async function generateInvoiceNumber(financialYear: string, prefix: string = 'INV'): Promise<string> {
  const sequence = await prisma.invoiceSequence.upsert({
    where: { financialYear },
    update: { lastNumber: { increment: 1 } },
    create: { financialYear, lastNumber: 1, prefix },
  });
  return `${prefix}/${financialYear}/${sequence.lastNumber.toString().padStart(5, '0')}`;
}

/**
 * Pagination helpers
 */
export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

const clampPage = (page?: number) => Math.max(1, Math.floor(Number(page) || 1));
const clampLimit = (limit?: number, fallback = 20) => Math.min(100, Math.max(1, Math.floor(Number(limit) || fallback)));

export function getPaginationParams(params: PaginationParams): { skip: number; take: number } {
  const page = clampPage(params.page);
  const limit = clampLimit(params.limit);
  return { skip: (page - 1) * limit, take: limit };
}

/** Bounded `take` for list endpoints that accept a raw ?limit= */
export function clampTake(limit: unknown, fallback = 8): number {
  return clampLimit(Number(limit), fallback);
}

export function createPaginatedResult<T>(
  data: T[],
  total: number,
  page: number,
  limit: number
): PaginatedResult<T> {
  // Report the same bounds getPaginationParams applied to the query
  page = clampPage(page);
  limit = clampLimit(limit);
  const totalPages = Math.ceil(total / limit);
  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  };
}

/**
 * Role-based pricing
 */
export function getPriceForRole(
  role: string | undefined,
  retailPrice: number | null,
  b2bPrice: number | null,
  dealerPrice: number | null
): number | null {
  switch (role) {
    case 'ADMIN':
    case 'DEALER':
      return dealerPrice ?? b2bPrice ?? retailPrice;
    case 'B2B_CUSTOMER':
      return b2bPrice ?? retailPrice;
    default:
      return retailPrice;
  }
}
