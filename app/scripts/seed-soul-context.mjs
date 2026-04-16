import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const email = 'info@co-creatie.ai';
const user = await prisma.user.findUnique({ where: { email } });
if (!user) {
  console.error(`No user with email ${email}`);
  process.exit(1);
}

// Set soul UserContext fields if missing
const patched = await prisma.user.update({
  where: { id: user.id },
  data: {
    userRole: user.userRole ?? 'Founder',
    userLanguage: user.userLanguage ?? 'nl',
    userGoals: user.userGoals ?? JSON.stringify([
      'COCREATORS naar productie brengen',
      'AI team laten voelen als echte collega\'s',
      'Eerste 10 betalende MKB klanten',
    ]),
    userCommunicationStyle: user.userCommunicationStyle ?? 'direct, no fluff, geen jargon',
    userNotes: user.userNotes ?? 'Bouwt COCREATORS solo. Heeft AI partner nodig die écht uitvoert.',
    userContextUpdatedAt: new Date(),
  },
});
console.log('User soul context seeded:', {
  id: patched.id,
  email: patched.email,
  userRole: patched.userRole,
  userGoals: patched.userGoals,
});

// Ensure BrandConfig has valueProposition
const brand = await prisma.brandConfig.findFirst();
if (brand && !brand.valueProposition) {
  await prisma.brandConfig.update({
    where: { id: brand.id },
    data: {
      valueProposition: brand.tagline ?? brand.mission ?? 'AI-native workspace voor MKB Nederland',
    },
  });
  console.log('BrandConfig valueProposition seeded');
} else if (!brand) {
  console.warn('No BrandConfig found — run onboarding first');
} else {
  console.log('BrandConfig.valueProposition already set:', brand.valueProposition);
}

await prisma.$disconnect();
