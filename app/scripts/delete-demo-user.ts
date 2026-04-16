import { prisma } from '../src/lib/prisma';

async function main() {
  const deleted = await prisma.user.deleteMany({
    where: { email: 'info@co-creatie.ai' },
  });
  console.log(`Deleted ${deleted.count} user(s).`);

  const remaining = await prisma.user.count();
  console.log(`Users remaining in DB: ${remaining}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
