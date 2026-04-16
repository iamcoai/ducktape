/**
 * GET /api/team-clip/[characterId]
 * Session-gated. Serves the character's ACTIVE intro clip (MP4) or 302s to
 * the static /team/<id>.mp4 when a static file exists (alex + linn currently).
 * Returns 404 for characters without any clip.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { openClipStream, statPortrait } from '@/lib/portrait-studio';
import { getAllCharacters } from '@/lib/chat/character-routing';
import { Readable } from 'node:stream';
import path from 'node:path';
import { promises as fsp } from 'node:fs';

export const runtime = 'nodejs';

const STATIC_CLIPS = new Set(['alex', 'linn']);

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
  const active = await prisma.characterClip.findUnique({
    where: { characterId },
    include: { variant: true },
  });

  if (active?.variant) {
    const stat = await statPortrait(active.variant.storageKey);
    if (stat) {
      const size = stat.sizeBytes;
      const range = req.headers.get('range');
      if (range) {
        const match = /bytes=(\d+)-(\d*)/.exec(range);
        if (match) {
          const start = parseInt(match[1]!, 10);
          const end = match[2] ? parseInt(match[2], 10) : size - 1;
          const chunk = openClipStream(active.variant.storageKey, { start, end });
          return new NextResponse(Readable.toWeb(chunk as Readable) as ReadableStream, {
            status: 206,
            headers: {
              'Content-Range': `bytes ${start}-${end}/${size}`,
              'Accept-Ranges': 'bytes',
              'Content-Length': String(end - start + 1),
              'Content-Type': 'video/mp4',
              'X-Clip-Source': 'dynamic',
            },
          });
        }
      }
      const stream = openClipStream(active.variant.storageKey);
      return new NextResponse(Readable.toWeb(stream as Readable) as ReadableStream, {
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Length': String(size),
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'public, max-age=60, stale-while-revalidate=3600',
          'X-Clip-Source': 'dynamic',
        },
      });
    }
  }

  if (STATIC_CLIPS.has(characterId)) {
    return NextResponse.redirect(new URL(`/team/${characterId}.mp4`, req.url), {
      status: 302,
      headers: { 'Cache-Control': 'public, max-age=60', 'X-Clip-Source': 'static' },
    });
  }

  // Edge case: static file might exist for other characters in the future.
  const staticPath = path.join(process.cwd(), 'public', 'team', `${characterId}.mp4`);
  try {
    await fsp.access(staticPath);
    return NextResponse.redirect(new URL(`/team/${characterId}.mp4`, req.url), {
      status: 302,
    });
  } catch {
    return NextResponse.json({ error: 'No clip for this character' }, { status: 404 });
  }
}
