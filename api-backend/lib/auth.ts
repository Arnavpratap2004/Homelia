import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';

export interface AuthPayload {
  userId: string;
  role: Role;
  /** Loaded from the database by withAuth; dealer and business prices need a verified account */
  isVerified?: boolean;
}

const ALGORITHM = 'HS256' as const;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '30d';

// Read lazily so a missing secret fails the request instead of the build
function secret(name: 'JWT_SECRET' | 'JWT_REFRESH_SECRET'): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export function generateAccessToken(userId: string, role: Role): string {
  return jwt.sign({ userId, role, type: 'access' }, secret('JWT_SECRET'), {
    algorithm: ALGORITHM,
    expiresIn: JWT_EXPIRES_IN as unknown as number,
  });
}

export function generateRefreshToken(userId: string): string {
  return jwt.sign({ userId, type: 'refresh' }, secret('JWT_REFRESH_SECRET'), {
    algorithm: ALGORITHM,
    expiresIn: JWT_REFRESH_EXPIRES_IN as unknown as number,
  });
}

export function verifyAccessToken(token: string): AuthPayload | null {
  try {
    const decoded = jwt.verify(token, secret('JWT_SECRET'), { algorithms: [ALGORITHM] }) as AuthPayload & { type?: string };
    // Tokens issued before the type claim existed have none; a refresh token is never accepted here
    if (decoded.type && decoded.type !== 'access') return null;
    return decoded;
  } catch {
    return null;
  }
}

export function verifyRefreshToken(token: string): { userId: string } | null {
  try {
    const decoded = jwt.verify(token, secret('JWT_REFRESH_SECRET'), { algorithms: [ALGORITHM] }) as {
      userId: string;
      type: string;
    };
    if (decoded.type !== 'refresh') return null;
    return { userId: decoded.userId };
  } catch {
    return null;
  }
}
