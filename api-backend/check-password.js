require('dotenv').config({ quiet: true });
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const bcrypt = require('bcryptjs');
// Prisma 7 needs a driver adapter; scripts use the direct (non-Accelerate) connection when available
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL }) });

async function check() {
  const user = await prisma.user.findUnique({ where: { email: 'admin@homelia.in' } });
  console.log('User found:', !!user);
  console.log('Hash stored:', user.passwordHash);
  console.log('Match with Admin@123:', bcrypt.compareSync('Admin@123', user.passwordHash));
  await prisma.$disconnect();
}
check();
