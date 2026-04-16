/**
 * GET /api/portrait-studio/portraits/[characterId] → { active, history }
 * POST /api/portrait-studio/portraits/[characterId] → promote a variant
 * DELETE /api/portrait-studio/portraits/[characterId] → revert to previous
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { emitPortraitPromoted } from '@/lib/socket/portrait-events';

export const runtime = 'nodejs';

async function assertAdmin(): Promise<
  | { ok: true; userId: string }
  | { ok: false; res: NextResponse }
> {
  const session = await auth();
  if (!session?.user?.id)
    return {
      ok: false,
      res: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  if (session.user.role !== 'ADMIN')
    return {
      ok: false,
      res: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    };
  return { ok: true, userId: session.user.id };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ characterId: string }> }
) {
  const a = await assertAdmin();
  if (!a.ok) return a.res;
  const { characterId } = await params;

  const active = await prisma.characterPortrait.findUnique({
    where: { characterId },
    include: { variant: true },
  });
  const history = await prisma.characterPortraitVariant.findMany({
    where: { characterId, status: { in: ['pending_review', 'promoted', 'archived'] } },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return NextResponse.json({ active, history });
}

const PromoteBody = z.object({ variantId: z.string() });

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ characterId: string }> }
) {
  const a = await assertAdmin();
  if (!a.ok) return a.res;
  const { characterId } = await params;
  const parsed = PromoteBody.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }
  const variant = await prisma.characterPortraitVariant.findUnique({
    where: { id: parsed.data.variantId },
  });
  if (!variant || variant.characterId !== characterId) {
    return NextResponse.json({ error: 'Variant not found' }, { status: 404 });
  }

  const previous = await prisma.characterPortrait.findUnique({
    where: { characterId },
  });

  const portrait = await prisma.characterPortrait.upsert({
    where: { characterId },
    create: {
      characterId,
      variantId: variant.id,
      promotedById: a.userId,
      previousId: null,
      metadata: {
        provider: variant.provider,
        model: variant.model,
        costCents: variant.costCents,
      },
    },
    update: {
      variantId: variant.id,
      promotedAt: new Date(),
      promotedById: a.userId,
      previousId: previous?.variantId ?? null,
      metadata: {
        provider: variant.provider,
        model: variant.model,
        costCents: variant.costCents,
      },
    },
  });

  await prisma.characterPortraitVariant.update({
    where: { id: variant.id },
    data: { status: 'promoted' },
  });
  if (previous?.variantId && previous.variantId !== variant.id) {
    await prisma.characterPortraitVariant.update({
      where: { id: previous.variantId },
      data: { status: 'archived' },
    });
  }

  emitPortraitPromoted({
    characterId,
    modality: 'image',
    storageKey: variant.storageKey,
    variantId: variant.id,
  });

  console.log(
    `[portrait-studio] portrait promoted: ${characterId} → ${variant.id} (${variant.provider})`
  );
  return NextResponse.json({ portrait });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ characterId: string }> }
) {
  const a = await assertAdmin();
  if (!a.ok) return a.res;
  const { characterId } = await params;
  const active = await prisma.characterPortrait.findUnique({
    where: { characterId },
  });
  if (!active) {
    return NextResponse.json({ reverted: false, active: null });
  }
  if (active.previousId) {
    const prev = await prisma.characterPortraitVariant.findUnique({
      where: { id: active.previousId },
    });
    if (prev) {
      await prisma.characterPortrait.update({
        where: { characterId },
        data: {
          variantId: prev.id,
          previousId: null,
          promotedAt: new Date(),
          promotedById: a.userId,
        },
      });
      await prisma.characterPortraitVariant.update({
        where: { id: prev.id },
        data: { status: 'promoted' },
      });
      emitPortraitPromoted({
        characterId,
        modality: 'image',
        storageKey: prev.storageKey,
        variantId: prev.id,
      });
      return NextResponse.json({ reverted: true, variantId: prev.id });
    }
  }
  // Fall back to static asset by removing the active row entirely.
  await prisma.characterPortrait.delete({ where: { characterId } });
  await prisma.characterPortraitVariant.update({
    where: { id: active.variantId },
    data: { status: 'archived' },
  });
  emitPortraitPromoted({
    characterId,
    modality: 'image',
    storageKey: '',
    variantId: '',
  });
  return NextResponse.json({ reverted: true, variantId: null });
}
