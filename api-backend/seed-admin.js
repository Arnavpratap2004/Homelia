require('dotenv').config({ quiet: true });
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const bcrypt = require('bcryptjs');

// Prisma 7 needs a driver adapter; scripts use the direct (non-Accelerate) connection when available
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL }) });

async function main() {
  // Usage: ADMIN_EMAIL=you@homelia.in ADMIN_PASSWORD='a long unique password' node seed-admin.js
  const email = (process.env.ADMIN_EMAIL || 'admin@homelia.in').toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 12) {
    console.error('Set ADMIN_PASSWORD (12+ characters) in the environment. It is never stored in this file.');
    process.exit(1);
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });

  if (!existingUser) {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name: 'Homelia Admin',
        role: 'ADMIN',
        phone: '+919876543210',
        isVerified: true,
        isActive: true,
      },
    });
    console.log('✅ Created admin user:', user.email);
  } else {
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.update({
      where: { email },
      data: { passwordHash, role: 'ADMIN', isActive: true, isVerified: true },
    });
    console.log('✅ Updated admin user:', email);
  }

  console.log('Admin email:', email);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
