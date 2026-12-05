import dotenv from 'dotenv';
import { defineConfig } from 'prisma/config';

dotenv.config({ quiet: true });

// Prisma 7 CLI settings. The database URL is only needed by commands that touch the database
// (migrate, db push, studio), so `prisma generate` still works during builds without it.
export default defineConfig({
    schema: 'prisma/schema.prisma',
    migrations: {
        path: 'prisma/migrations',
        seed: 'tsx prisma/seed.ts',
    },
    datasource: {
        url: process.env.DATABASE_URL ?? '',
    },
});
