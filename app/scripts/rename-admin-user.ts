import { prisma } from '../src/lib/prisma';
import bcrypt from 'bcryptjs';

async function main() {
  const NEW_EMAIL = 'info@co-creatie.ai';
  const NEW_PASSWORD = 'admin123';

  const existing = await prisma.user.findMany({
    where: { email: { in: ['admin@driftawave.com', NEW_EMAIL] } },
    select: { id: true, email: true, name: true, createdAt: true },
  });
  console.log('Existing users:', JSON.stringify(existing, null, 2));

  const driftawave = existing.find((u) => u.email === 'admin@driftawave.com');
  const coCreatie = existing.find((u) => u.email === NEW_EMAIL);

  if (!driftawave) {
    console.log('admin@driftawave.com not found');
    if (coCreatie) {
      const hashed = await bcrypt.hash(NEW_PASSWORD, 10);
      await prisma.user.update({
        where: { id: coCreatie.id },
        data: { passwordHash: hashed },
      });
      console.log(`Updated password for existing ${NEW_EMAIL}`);
    }
    return;
  }

  if (coCreatie && coCreatie.id !== driftawave.id) {
    console.log(`Conflict: both emails exist. Deleting existing ${NEW_EMAIL} (${coCreatie.id}) so driftawave can take the email.`);
    await prisma.user.delete({ where: { id: coCreatie.id } });
  }

  const hashed = await bcrypt.hash(NEW_PASSWORD, 10);
  const updated = await prisma.user.update({
    where: { id: driftawave.id },
    data: { email: NEW_EMAIL, passwordHash: hashed },
    select: { id: true, email: true, name: true },
  });
  console.log('Renamed + password reset:', JSON.stringify(updated, null, 2));
  console.log('NextAuth v5 gebruikt JWT — clear cookies in browser om uit te loggen.');
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
