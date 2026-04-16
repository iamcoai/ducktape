/**
 * GET /api/team-image/[characterId]
 * Session-gated (any logged-in user). Serves the character's ACTIVE portrait
 * from storage, or 302-redirects to the static /team/<id>.png fallback.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { openPortraitStream, statPortrait } from '@/lib/portrait-studio';
import { getAllCharacters } from '@/lib/chat/character-routing';
import { Readable } from 'node:stream';

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ characterId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { characterId } = await params;
  const known = getAllCharacters().find((c) => c.id === characterId);
  if (!known) {
    return NextResponse.json({ error: 'Unknown character' }, { status: 404 });
  }
  const preview = new URL(req.url).searchParams.get('preview') === '1';

  const active = await prisma.characterPortrait.findUnique({
    where: { characterId },
    include: { variant: true },
  });
  if (active?.variant) {
    const key = preview && active.variant.previewKey ? active.variant.previewKey : active.variant.storageKey;
    const stat = await statPortrait(key);
    if (stat) {
      const stream = openPortraitStream(key);
      const mime = key.endsWith('.webp') ? 'image/webp' : 'image/png';
      return new NextResponse(Readable.toWeb(stream as Readable) as ReadableStream, {
        headers: {
          'Content-Type': mime,
          'Content-Length': String(stat.sizeBytes),
          'Cache-Control': 'public, max-age=0, must-revalidate, stale-while-revalidate=60',
          'X-Portrait-Source': 'dynamic',
        },
      });
    }
  }
  // Fallback: 302 to the static asset.
  return NextResponse.redirect(new URL(`/team/${characterId}.png`, req.url), {
    status: 302,
    headers: {
      'Cache-Control': 'public, max-age=0, must-revalidate, stale-while-revalidate=60',
      'X-Portrait-Source': 'static',
    },
  });
}
