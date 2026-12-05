import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

type LogLevel = 'info' | 'query' | 'warn' | 'error';

// Prisma 7 needs either a driver adapter (direct postgres:// URL) or an Accelerate URL
// (prisma:// or prisma+postgres://, used by Prisma Postgres).
function createPrismaClient(): PrismaClient {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Missing environment variable: DATABASE_URL');
  const log: LogLevel[] = process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'];
  if (/^prisma(\+postgres)?:\/\//.test(url)) {
    return new PrismaClient({ accelerateUrl: url, log });
  }
  // connectionTimeoutMillis keeps Prisma 6's 5-second connect timeout (pg's default is no timeout)
  const adapter = new PrismaPg({ connectionString: url, connectionTimeoutMillis: 5_000 });
  return new PrismaClient({ adapter, log });
}

const globalForPrisma = global as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
