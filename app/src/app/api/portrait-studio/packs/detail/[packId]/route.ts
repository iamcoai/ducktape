/**
 * GET /api/portrait-studio/packs/detail/[packId]
 *   → full pack + shots (includes prompt for audit)
 *
 * GET /api/portrait-studio/packs/detail/[packId]?export=higgsfield
 *   → JSON export shaped for Higgsfield character rigs
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ packId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user.role !== 'ADMIN')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { packId } = await params;
  const pack = await prisma.characterIdentityPack.findUnique({
    where: { id: packId },
    include: { shots: { orderBy: { ordinal: 'asc' } } },
  });
  if (!pack) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const url = new URL(req.url);
  const mode = url.searchParams.get('export');

  if (mode === 'higgsfield') {
    const identity = await prisma.characterIdentity.findUnique({
      where: { characterId: pack.characterId },
    });
    const body = {
      character_id: pack.characterId,
      display_name: identity?.displayName ?? pack.characterId,
      style_lock_version: identity?.styleLockVersion ?? 'cocreators-mkb-clay-v3',
      pack: {
        id: pack.id,
        name: pack.name,
        preset: pack.preset,
        expression_set: pack.expressionSet,
        output_mode: pack.outputMode,
        higgsfield_optimized: pack.higgsfieldOptimized,
        status: pack.status,
        shot_count: pack.shotCount,
        completed_count: pack.completedCount,
      },
      identity_pack: pack.shots
        .filter((s) => s.status === 'done' && s.variantId)
        .map((s) => ({
          shot: s.shotName,
          angle: s.angle,
          expression: s.expression,
          pose: s.pose,
          image_url: `/api/portrait-studio/variants/${s.variantId}/image`,
          variant_id: s.variantId,
        })),
      generated_at: pack.createdAt,
    };
    return NextResponse.json(body, {
      headers: {
        'Content-Disposition': `attachment; filename="${pack.name}.higgsfield.json"`,
      },
    });
  }

  return NextResponse.json({
    pack: {
      ...pack,
      shots: pack.shots.map((s) => ({
        ...s,
        previewUrl: s.variantId
          ? `/api/portrait-studio/variants/${s.variantId}/image`
          : null,
      })),
    },
  });
}
