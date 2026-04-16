/**
 * GET /api/portrait-studio/variants/[id]/image
 * Streams a single portrait variant PNG (or clip poster webp) to the admin UI.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  openPortraitStream,
  resolvePortraitPath,
  statPortrait,
} from '@/lib/portrait-studio';
import { promises as fsp } from 'node:fs';
import { Readable } from 'node:stream';

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user.role !== 'ADMIN')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await params;
  const preview = new URL(req.url).searchParams.get('preview') === '1';

  // Check portrait variant first
  const img = await prisma.characterPortraitVariant.findUnique({
    where: { id },
    select: { storageKey: true, previewKey: true },
  });
  if (img) {
    const key = preview && img.previewKey ? img.previewKey : img.storageKey;
    if (!key) return NextResponse.json({ error: 'No storage key' }, { status: 404 });
    const stat = await statPortrait(key);
    if (!stat) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    // Serve via node stream
    try {
      await fsp.access(resolvePortraitPath(key));
    } catch {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    const stream = openPortraitStream(key);
    const mime = key.endsWith('.webp') ? 'image/webp' : 'image/png';
    return new NextResponse(Readable.toWeb(stream as Readable) as ReadableStream, {
      headers: {
        'Content-Type': mime,
        'Content-Length': String(stat.sizeBytes),
        'Cache-Control': 'private, max-age=300',
      },
    });
  }

  // Otherwise try a clip variant's poster
  const clip = await prisma.characterClipVariant.findUnique({
    where: { id },
    select: { previewKey: true },
  });
  if (clip?.previewKey) {
    const stat = await statPortrait(clip.previewKey);
    if (!stat) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const stream = openPortraitStream(clip.previewKey);
    return new NextResponse(Readable.toWeb(stream as Readable) as ReadableStream, {
      headers: {
        'Content-Type': 'image/webp',
        'Content-Length': String(stat.sizeBytes),
        'Cache-Control': 'private, max-age=300',
      },
    });
  }

  return NextResponse.json({ error: 'Not found' }, { status: 404 });
}
