import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

// Prisma 7 connects through the node-postgres driver adapter.
// connectionTimeoutMillis keeps Prisma 6's 5-second connect timeout (pg's default is no timeout).
export function createPrismaClient(connectionString: string, log: ('query' | 'info' | 'warn' | 'error')[] = ['error']): PrismaClient {
    const adapter = new PrismaPg({ connectionString, connectionTimeoutMillis: 5_000 });
    return new PrismaClient({ adapter, log });
}

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient(
    env.databaseUrl,
    env.nodeEnv === 'development' ? ['query', 'error', 'warn'] : ['error'],
);

if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = prisma;
}
export async function connectDatabase(): Promise<void> {
    try {
        await prisma.$connect();
        console.log('✅ Database connected successfully');
    } catch (error) {
        console.error('❌ Database connection failed:', error);
        process.exit(1);
    }
}

export async function disconnectDatabase(): Promise<void> {
    await prisma.$disconnect();
    console.log('Database disconnected');
}
