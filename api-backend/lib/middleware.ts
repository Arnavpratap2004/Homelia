import type { NextApiRequest, NextApiResponse } from 'next';
import { verifyAccessToken, AuthPayload } from './auth';
import { prisma } from './prisma';
import { handleApiError } from './errors';

export interface AuthenticatedRequest extends NextApiRequest {
  user?: AuthPayload;
}

type ApiHandler = (
  req: AuthenticatedRequest,
  res: NextApiResponse
) => Promise<void>;

/**
 * Middleware wrapper: require valid JWT token
 */
export function withAuth(handler: ApiHandler): ApiHandler {
  return async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.substring(7);
    const decoded = verifyAccessToken(token);
    if (!decoded) {
      return res.status(401).json({ success: false, message: 'Invalid or expired token' });
    }

    // Verify user still exists and is active
    let user;
    try {
      user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, role: true, isActive: true, isVerified: true },
      });
    } catch (err) {
      return handleApiError(err, res);
    }

    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'User not found or inactive' });
    }

    req.user = { userId: user.id, role: user.role, isVerified: user.isVerified };
    return handler(req, res);
  };
}

/**
 * Role used for catalogue pricing. Dealer and business prices apply only once an admin
 * has verified the account, so a fresh sign-up can't unlock trade prices on its own.
 */
export function pricingRole(user: AuthPayload | undefined): string | undefined {
  if (!user) return undefined;
  if ((user.role === 'DEALER' || user.role === 'B2B_CUSTOMER') && !user.isVerified) return 'RETAIL_CUSTOMER';
  return user.role;
}

/**
 * Decode an optional Bearer token on public routes. Returns undefined for guests or bad tokens.
 */
export async function optionalUser(req: NextApiRequest): Promise<AuthPayload | undefined> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return undefined;
  const decoded = verifyAccessToken(header.substring(7));
  if (!decoded) return undefined;
  const user = await prisma.user.findUnique({
    where: { id: decoded.userId },
    select: { id: true, role: true, isActive: true, isVerified: true },
  });
  if (!user || !user.isActive) return undefined;
  return { userId: user.id, role: user.role, isVerified: user.isVerified };
}

/**
 * Middleware wrapper: require admin role
 */
export function withAdmin(handler: ApiHandler): ApiHandler {
  return withAuth(async (req, res) => {
    if (req.user?.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Insufficient permissions' });
    }
    return handler(req, res);
  });
}

/**
 * Middleware wrapper: require specific role(s)
 */
export function withRole(...roles: string[]) {
  return (handler: ApiHandler): ApiHandler => {
    return withAuth(async (req, res) => {
      if (!req.user || !roles.includes(req.user.role)) {
        return res.status(403).json({ success: false, message: 'Insufficient permissions' });
      }
      return handler(req, res);
    });
  };
}

/**
 * Helper to restrict HTTP methods
 */
export function allowMethods(methods: string[]) {
  return (req: NextApiRequest, res: NextApiResponse): boolean => {
    if (!methods.includes(req.method || '')) {
      res.setHeader('Allow', methods.join(', '));
      res.status(405).json({ success: false, message: `Method ${req.method} not allowed` });
      return false;
    }
    return true;
  };
}
