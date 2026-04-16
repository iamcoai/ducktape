/**
 * GET /api/portrait-studio/variants/[id]/video
 * Streams a clip variant MP4 with HTTP range support.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { openClipStream, statPortrait } from '@/lib/portrait-studio';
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
  const v = await prisma.characterClipVariant.findUnique({
    where: { id },
    select: { storageKey: true },
  });
  if (!v?.storageKey) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const stat = await statPortrait(v.storageKey);
  if (!stat) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const size = stat.sizeBytes;
  const range = req.headers.get('range');
  if (range) {
    const match = /bytes=(\d+)-(\d*)/.exec(range);
    if (match) {
      const start = parseInt(match[1]!, 10);
      const end = match[2] ? parseInt(match[2], 10) : size - 1;
      const chunk = openClipStream(v.storageKey, { start, end });
      return new NextResponse(Readable.toWeb(chunk as Readable) as ReadableStream, {
        status: 206,
        headers: {
          'Content-Range': `bytes ${start}-${end}/${size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(end - start + 1),
          'Content-Type': 'video/mp4',
        },
      });
    }
  }
  const stream = openClipStream(v.storageKey);
  return new NextResponse(Readable.toWeb(stream as Readable) as ReadableStream, {
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Length': String(size),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=300',
    },
  });
}
