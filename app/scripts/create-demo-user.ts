import { prisma } from '../src/lib/prisma';
import bcrypt from 'bcryptjs';

async function main() {
  const EMAIL = 'info@co-creatie.ai';
  const PASSWORD = 'admin123';
  const hashed = await bcrypt.hash(PASSWORD, 10);

  const user = await prisma.user.create({
    data: {
      email: EMAIL,
      name: 'Chris',
      passwordHash: hashed,
      role: 'admin',
      canAccessKnowledge: true,
      aiEnabled: true,
      userLanguage: 'nl',
      onboardingCompleted: false,
    },
    select: { id: true, email: true, name: true, role: true, onboardingCompleted: true },
  });
  console.log('Created:', JSON.stringify(user, null, 2));
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
