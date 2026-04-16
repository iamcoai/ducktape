/**
 * GET /api/portrait-studio/audit?characterId=&modality=image|video&limit=50
 * Derives events from CharacterPortraitVariant / CharacterClipVariant rows
 * plus CharacterPortrait / CharacterClip promotion timestamps.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user.role !== 'ADMIN')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const url = new URL(req.url);
  const characterId = url.searchParams.get('characterId') ?? undefined;
  const modality = url.searchParams.get('modality') ?? 'image';
  const limit = Math.min(200, Math.max(1, parseInt(url.searchParams.get('limit') ?? '50', 10)));

  const whereImg = characterId ? { characterId } : {};
  const whereVid = characterId ? { characterId } : {};

  const imgVariants = modality === 'video' ? [] : await prisma.characterPortraitVariant.findMany({
    where: whereImg,
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  const imgPortraits = modality === 'video' ? [] : await prisma.characterPortrait.findMany({
    where: whereImg,
    orderBy: { promotedAt: 'desc' },
    take: limit,
  });
  const vidVariants = modality === 'image' ? [] : await prisma.characterClipVariant.findMany({
    where: whereVid,
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  const vidPromotions = modality === 'image' ? [] : await prisma.characterClip.findMany({
    where: whereVid,
    orderBy: { promotedAt: 'desc' },
    take: limit,
  });

  type Event = {
    at: Date;
    type: string;
    characterId: string;
    details: unknown;
  };
  const events: Event[] = [];
  for (const v of imgVariants) {
    events.push({
      at: v.createdAt,
      type: `image.${v.status}`,
      characterId: v.characterId,
      details: {
        batchId: v.batchId,
        variantId: v.id,
        provider: v.provider,
        costCents: v.costCents,
      },
    });
  }
  for (const p of imgPortraits) {
    events.push({
      at: p.promotedAt,
      type: 'image.promoted',
      characterId: p.characterId,
      details: { variantId: p.variantId },
    });
  }
  for (const v of vidVariants) {
    events.push({
      at: v.createdAt,
      type: `video.${v.status}`,
      characterId: v.characterId,
      details: {
        batchId: v.batchId,
        variantId: v.id,
        provider: v.provider,
        costCents: v.costCents,
        durationSec: v.durationSec,
      },
    });
  }
  for (const p of vidPromotions) {
    events.push({
      at: p.promotedAt,
      type: 'video.promoted',
      characterId: p.characterId,
      details: { variantId: p.variantId },
    });
  }
  events.sort((a, b) => b.at.getTime() - a.at.getTime());
  return NextResponse.json({ events: events.slice(0, limit) });
}
