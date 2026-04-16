/**
 * GET /api/portrait-studio/packs/[characterId]
 * Lists all identity packs for one character, newest first.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ characterId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user.role !== 'ADMIN')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { characterId } = await params;
  const packs = await prisma.characterIdentityPack.findMany({
    where: { characterId },
    orderBy: { createdAt: 'desc' },
    include: {
      shots: {
        orderBy: { ordinal: 'asc' },
      },
    },
  });
  const mapped = packs.map((p) => ({
    id: p.id,
    name: p.name,
    preset: p.preset,
    expressionSet: p.expressionSet,
    outputMode: p.outputMode,
    higgsfieldOptimized: p.higgsfieldOptimized,
    status: p.status,
    shotCount: p.shotCount,
    completedCount: p.completedCount,
    costCents: p.costCents,
    provider: p.provider,
    createdAt: p.createdAt,
    shots: p.shots.map((s) => ({
      id: s.id,
      shotName: s.shotName,
      angle: s.angle,
      expression: s.expression,
      pose: s.pose,
      status: s.status,
      reason: s.reason,
      variantId: s.variantId,
      previewUrl: s.variantId
        ? `/api/portrait-studio/variants/${s.variantId}/image`
        : null,
      costCents: s.costCents,
      latencyMs: s.latencyMs,
      ordinal: s.ordinal,
    })),
  }));
  return NextResponse.json({ packs: mapped });
}
