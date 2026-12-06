import type { NextApiResponse } from 'next';

export class ApiError extends Error {
  statusCode: number;
  code?: string;

  constructor(statusCode: number, message: string, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.name = 'ApiError';
  }

  static badRequest(message: string, code?: string) {
    return new ApiError(400, message, code);
  }
  static unauthorized(message: string = 'Unauthorized', code?: string) {
    return new ApiError(401, message, code);
  }
  static forbidden(message: string = 'Forbidden', code?: string) {
    return new ApiError(403, message, code);
  }
  static notFound(message: string = 'Not found', code?: string) {
    return new ApiError(404, message, code);
  }
  static conflict(message: string, code?: string) {
    return new ApiError(409, message, code);
  }
  static internal(message: string = 'Internal server error', code?: string) {
    return new ApiError(500, message, code);
  }
}

export function handleApiError(err: unknown, res: NextApiResponse) {
  // Log the error type and code only: Prisma messages can echo query arguments such as password hashes
  const logged = err as { name?: string; code?: string; message?: string; meta?: unknown };
  if (err instanceof ApiError) {
    if (err.statusCode >= 500) console.error('API Error:', err.message);
  } else if (logged?.name?.startsWith('PrismaClient')) {
    console.error('API Error:', logged.name, logged.code ?? '', logged.meta ?? '');
  } else {
    console.error('API Error:', err);
  }

  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
    });
  }

  // Handle Prisma errors
  const prismaErr = err as { name?: string; code?: string; meta?: { target?: string[] } };
  if (prismaErr.name === 'PrismaClientKnownRequestError') {
    if (prismaErr.code === 'P2002') {
      const field = prismaErr.meta?.target?.[0] || 'field';
      return res.status(409).json({
        success: false,
        message: `A record with this ${field} already exists`,
        code: 'DUPLICATE_ENTRY',
      });
    }
    if (prismaErr.code === 'P2025') {
      return res.status(404).json({
        success: false,
        message: 'Record not found',
        code: 'NOT_FOUND',
      });
    }
    if (prismaErr.code === 'P2003') {
      return res.status(409).json({
        success: false,
        message: 'This record is linked to other records and cannot be changed this way',
        code: 'RELATED_RECORDS',
      });
    }
    // Malformed ids (for example a non-UUID path segment) shouldn't surface as server errors
    if (prismaErr.code === 'P2023') {
      return res.status(404).json({ success: false, message: 'Record not found', code: 'NOT_FOUND' });
    }
  }

  if (prismaErr.name === 'PrismaClientValidationError') {
    return res.status(400).json({ success: false, message: 'Invalid request', code: 'INVALID_REQUEST' });
  }

  return res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' ? 'An unexpected error occurred' : String(err),
  });
}
