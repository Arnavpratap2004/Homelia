require('dotenv').config({ quiet: true });
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const bcrypt = require('bcryptjs');

// Prisma 7 needs a driver adapter; scripts use the direct (non-Accelerate) connection when available
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL }) });

async function main() {
  // Test accounts for local development only. Usage: SEED_PASSWORD='...' node seed-users.js
  if (process.env.NODE_ENV === 'production') {
    console.error('Refusing to create test accounts with NODE_ENV=production.');
    process.exit(1);
  }
  const seedPassword = process.env.SEED_PASSWORD;
  if (!seedPassword || seedPassword.length < 8) {
    console.error('Set SEED_PASSWORD (8+ characters) in the environment.');
    process.exit(1);
  }
  const dealerPassword = await bcrypt.hash(seedPassword, 12);
  const b2bPassword = await bcrypt.hash(seedPassword, 12);

  const users = [
    {
      email: 'dealer@homelia.in',
      passwordHash: dealerPassword,
      name: 'Test Dealer',
      role: 'DEALER',
      phone: '+919876543211',
      isVerified: true,
      isActive: true,
      companyName: 'Laminate Hub',
      gstNumber: '27AAAAA0000A1Z6'
    },
    {
      email: 'b2b@homelia.in',
      passwordHash: b2bPassword,
      name: 'Test B2B Client',
      role: 'B2B_CUSTOMER',
      phone: '+919876543212',
      isVerified: true,
      isActive: true,
      companyName: 'BuildRight Constructions'
    }
  ];

  for (const userData of users) {
    const existingUser = await prisma.user.findUnique({ where: { email: userData.email } });
    if (!existingUser) {
      await prisma.user.create({ data: userData });
      console.log(`✅ Created ${userData.role} user:`, userData.email);
    } else {
      await prisma.user.update({
        where: { email: userData.email },
        data: userData
      });
      console.log(`✅ Updated ${userData.role} user:`, userData.email);
    }
  }

  console.log('\nTest accounts: dealer@homelia.in, b2b@homelia.in (password from SEED_PASSWORD)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
