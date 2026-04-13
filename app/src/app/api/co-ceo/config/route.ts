import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { buildWorkspaceSnapshot } from '@/lib/co-ceo/workspace-snapshot';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [brand, snapshot] = await Promise.all([
    prisma.brandConfig.findFirst({
      select: { selectedCoFounder: true, companyName: true },
    }),
    buildWorkspaceSnapshot(session.user.id),
  ]);

  return NextResponse.json({
    founderId: brand?.selectedCoFounder ?? 'alex',
    companyName: brand?.companyName ?? 'Mijn Werkruimte',
    snapshot,
  });
}
