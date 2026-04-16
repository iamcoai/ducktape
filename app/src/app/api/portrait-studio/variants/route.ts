/**
 * GET /api/portrait-studio/variants?characterId=&modality=image|video&cursor=
 * DELETE /api/portrait-studio/variants?id=...&modality=image|video
 *
 * GET hides archived rows.
 * DELETE is a hard delete: removes file(s) from storage + DB row. Refuses
 * (409) if the variant is currently the active portrait/clip — admin must
 * promote a different variant first.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { removePortrait } from '@/lib/portrait-studio/storage';

export const runtime = 'nodejs';

async function assertAdmin() {
  const s = await auth();
  if (!s?.user?.id)
    return { ok: false as const, res: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (s.user.role !== 'ADMIN')
    return { ok: false as const, res: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  return { ok: true as const };
}

export async function GET(req: NextRequest) {
  const a = await assertAdmin();
  if (!a.ok) return a.res;
  const url = new URL(req.url);
  const characterId = url.searchParams.get('characterId');
  const modality = url.searchParams.get('modality') ?? 'image';
  const cursorRaw = url.searchParams.get('cursor');
  const take = Math.min(100, Math.max(1, parseInt(url.searchParams.get('limit') ?? '50', 10)));

  if (!characterId) {
    return NextResponse.json({ error: 'characterId required' }, { status: 400 });
  }

  const shared = {
    where: {
      characterId,
      // Hide archived rows from the gallery — keep them addressable by id only.
      status: { not: 'archived' as const },
    },
    orderBy: { createdAt: 'desc' as const },
    take: take + 1,
    ...(cursorRaw ? { cursor: { id: cursorRaw }, skip: 1 } : {}),
  };

  if (modality === 'video') {
    const rows = await prisma.characterClipVariant.findMany(shared);
    const hasMore = rows.length > take;
    const trimmed = hasMore ? rows.slice(0, take) : rows;
    return NextResponse.json({
      variants: trimmed.map((v) => ({
        ...v,
        previewUrl: `/api/portrait-studio/variants/${v.id}/video`,
        posterUrl: `/api/portrait-studio/variants/${v.id}/image`,
      })),
      nextCursor: hasMore ? trimmed[trimmed.length - 1]!.id : null,
    });
  }

  const rows = await prisma.characterPortraitVariant.findMany(shared);
  const hasMore = rows.length > take;
  const trimmed = hasMore ? rows.slice(0, take) : rows;
  return NextResponse.json({
    variants: trimmed.map((v) => ({
      ...v,
      previewUrl: `/api/portrait-studio/variants/${v.id}/image`,
    })),
    nextCursor: hasMore ? trimmed[trimmed.length - 1]!.id : null,
  });
}

export async function DELETE(req: NextRequest) {
  const a = await assertAdmin();
  if (!a.ok) return a.res;
  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  const modality = url.searchParams.get('modality') ?? 'image';
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  try {
    if (modality === 'video') {
      const variant = await prisma.characterClipVariant.findUnique({ where: { id } });
      if (!variant) {
        return NextResponse.json({ error: 'not_found' }, { status: 404 });
      }
      const activeClip = await prisma.characterClip.findUnique({
        where: { characterId: variant.characterId },
      });
      if (activeClip?.variantId === id) {
        return NextResponse.json(
          {
            error: 'is_active',
            message:
              'Deze clip staat nu actief. Promote eerst een andere clip (of klik "Herstel vorige") en probeer opnieuw.',
          },
          { status: 409 }
        );
      }
      // Null out previousId chains so revert never points at a deleted row.
      await prisma.characterClip.updateMany({
        where: { previousId: id },
        data: { previousId: null },
      });
      // Remove files
      if (variant.storageKey) await removePortrait(variant.storageKey);
      if (variant.previewKey) await removePortrait(variant.previewKey);
      await prisma.characterClipVariant.delete({ where: { id } });
      console.log(`[portrait-studio] hard-deleted clip variant ${id}`);
      return NextResponse.json({ deleted: true, id });
    }

    // Image
    const variant = await prisma.characterPortraitVariant.findUnique({ where: { id } });
    if (!variant) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }
    const activePortrait = await prisma.characterPortrait.findUnique({
      where: { characterId: variant.characterId },
    });
    if (activePortrait?.variantId === id) {
      return NextResponse.json(
        {
          error: 'is_active',
          message:
            'Dit portret staat nu actief. Promote eerst een andere variant (of klik "Herstel vorige / standaard") en probeer opnieuw.',
        },
        { status: 409 }
      );
    }
    await prisma.characterPortrait.updateMany({
      where: { previousId: id },
      data: { previousId: null },
    });
    // Pack-shot pointers are nullable strings, not FKs — null them out so
    // the kit gallery can show "deleted" cleanly instead of broken thumbs.
    await prisma.characterIdentityPackShot.updateMany({
      where: { variantId: id },
      data: { variantId: null, status: 'failed', reason: 'variant_deleted' },
    });
    if (variant.storageKey) await removePortrait(variant.storageKey);
    if (variant.previewKey) await removePortrait(variant.previewKey);
    await prisma.characterPortraitVariant.delete({ where: { id } });
    console.log(`[portrait-studio] hard-deleted image variant ${id}`);
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    console.error('[portrait-studio] DELETE variant error', err);
    const msg = err instanceof Error ? err.message : 'delete_failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
