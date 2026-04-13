import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const VALID_SECTIONS = [
  'identity', 'brand', 'customers', 'customerSuccess',
  'sales', 'product', 'operations', 'growth',
] as const;

type Section = (typeof VALID_SECTIONS)[number];

const SECTION_WEIGHTS: Record<Section, number> = {
  identity: 1.5,
  brand: 1.0,
  customers: 1.2,
  customerSuccess: 1.0,
  sales: 1.2,
  product: 1.0,
  operations: 0.8,
  growth: 1.0,
};

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { section } = await params;
  if (!VALID_SECTIONS.includes(section as Section)) {
    return NextResponse.json({ error: 'Invalid section' }, { status: 400 });
  }

  const body = await req.json();
  const { data, completeness, validatedFields } = body;

  const sectionData = {
    ...data,
    _completeness: completeness ?? 0,
    _analyzedAt: new Date().toISOString(),
    _validatedFields: validatedFields ?? [],
  };

  const sectionJson = JSON.stringify(sectionData);
  const fieldCount = Object.keys(data || {}).length;
  console.log(`[onboarding] PATCH ${section} — user=${session.user.id}, fields=${fieldCount}, completeness=${completeness}`);

  // Upsert the section
  const ci = await prisma.companyIntelligence.upsert({
    where: { userId: session.user.id },
    create: {
      userId: session.user.id,
      [section]: sectionJson,
    },
    update: {
      [section]: sectionJson,
    },
  });

  // Recalculate overall completeness
  const scores: Record<string, number> = {};
  let totalWeight = 0;
  let totalScore = 0;

  for (const [key, weight] of Object.entries(SECTION_WEIGHTS)) {
    totalWeight += weight;
    const raw = key === section ? sectionJson : (ci as Record<string, unknown>)[key];
    if (typeof raw === 'string' && raw) {
      try {
        const parsed = JSON.parse(raw);
        const sc = parsed._completeness ?? 0;
        scores[key] = sc;
        totalScore += sc * weight;
      } catch { /* skip invalid JSON */ }
    }
  }

  const overall = totalWeight > 0 ? totalScore / totalWeight : 0;

  await prisma.companyIntelligence.update({
    where: { userId: session.user.id },
    data: {
      completeness: overall,
      sectionScores: JSON.stringify(scores),
    },
  });

  // Sync onboarding step progress to User
  await prisma.user.update({
    where: { id: session.user.id },
    data: { onboardingStep: `phase3:specialist:${section}` },
  });

  return NextResponse.json({ completeness: overall, sectionScores: scores });
}
