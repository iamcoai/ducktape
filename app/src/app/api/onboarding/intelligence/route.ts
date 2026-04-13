import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const JSON_FIELDS = [
  'identity', 'brand', 'customers', 'customerSuccess',
  'sales', 'product', 'operations', 'growth',
  'sectionScores', 'analysisLog', 'scrapeAssets',
] as const;

function parseJsonFields(row: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...row };
  for (const key of JSON_FIELDS) {
    const val = row[key];
    if (typeof val === 'string') {
      try { out[key] = JSON.parse(val); } catch { out[key] = null; }
    }
  }
  return out;
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const ci = await prisma.companyIntelligence.findUnique({
    where: { userId: session.user.id },
  });

  if (!ci) return NextResponse.json({ data: null });

  return NextResponse.json({ data: parseJsonFields(ci as unknown as Record<string, unknown>) });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();

  const scrapePages = body.scrapeData ? (Array.isArray(body.scrapeData) ? body.scrapeData.length : 0) : 0;
  console.log(`[onboarding] POST intelligence — user=${session.user.id}, scrapePages=${scrapePages}, url=${body.websiteUrl ?? 'none'}`);

  const ci = await prisma.companyIntelligence.upsert({
    where: { userId: session.user.id },
    create: {
      userId: session.user.id,
      websiteUrl: body.websiteUrl ?? null,
      scrapeData: body.scrapeData ? JSON.stringify(body.scrapeData) : null,
      scrapeAssets: body.scrapeAssets ? JSON.stringify(body.scrapeAssets) : null,
    },
    update: {
      websiteUrl: body.websiteUrl ?? undefined,
      scrapeData: body.scrapeData ? JSON.stringify(body.scrapeData) : undefined,
      scrapeAssets: body.scrapeAssets ? JSON.stringify(body.scrapeAssets) : undefined,
    },
  });

  return NextResponse.json({ data: ci }, { status: 201 });
}
