/**
 * GET /api/knowledge/download/[id]
 *
 * Stream a knowledge file from storage. Adopted pattern from myDrive's
 * downloadFile + streamVideo controller flow
 * (mydrive-reference/backend/controllers/file-controller.ts:421,356).
 *
 * Supports HTTP range requests for video / audio streaming and large files.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getStorageBackend } from '@/lib/storage';
import { Readable } from 'node:stream';

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN' && !session.user.canAccessKnowledge) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const file = await prisma.knowledgeFile.findUnique({ where: { id } });
    if (!file || file.deletedAt) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (!file.storageKey) {
      // Legacy text-only document — fall back to inline content stream.
      if (file.content != null) {
        return new NextResponse(file.content, {
          headers: {
            'Content-Type': file.mimeType ?? 'text/plain; charset=utf-8',
            'Content-Disposition': contentDisposition(
              req,
              file.name,
              'inline'
            ),
          },
        });
      }
      return NextResponse.json({ error: 'No payload' }, { status: 404 });
    }

    const storage = getStorageBackend(file.storageBackend);
    const stat = await storage.stat({ key: file.storageKey });
    if (!stat) {
      return NextResponse.json({ error: 'Storage object missing' }, { status: 410 });
    }
    const totalSize = stat.sizeBytes;
    const mimeType = file.mimeType ?? 'application/octet-stream';
    const dispositionType =
      req.nextUrl.searchParams.get('download') === '1' ? 'attachment' : 'inline';

    const rangeHeader = req.headers.get('range');
    if (rangeHeader) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
      if (m) {
        const start = m[1] ? parseInt(m[1], 10) : 0;
        const end = m[2] ? parseInt(m[2], 10) : totalSize - 1;
        if (start >= totalSize || end >= totalSize || start > end) {
          return new NextResponse('Range Not Satisfiable', {
            status: 416,
            headers: { 'Content-Range': `bytes */${totalSize}` },
          });
        }
        const nodeStream = storage.createReadStreamWithRange({
          key: file.storageKey,
          start,
          end,
        });
        const webStream = Readable.toWeb(nodeStream as Readable) as ReadableStream;
        return new NextResponse(webStream, {
          status: 206,
          headers: {
            'Content-Range': `bytes ${start}-${end}/${totalSize}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': String(end - start + 1),
            'Content-Type': mimeType,
            'Content-Disposition': contentDisposition(
              req,
              file.name,
              dispositionType
            ),
          },
        });
      }
    }

    const nodeStream = storage.createReadStream({ key: file.storageKey });
    const webStream = Readable.toWeb(nodeStream as Readable) as ReadableStream;
    return new NextResponse(webStream, {
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(totalSize),
        'Accept-Ranges': 'bytes',
        'Content-Disposition': contentDisposition(req, file.name, dispositionType),
      },
    });
  } catch (error) {
    console.error('[knowledge/download] error:', error);
    return NextResponse.json({ error: 'Download failed' }, { status: 500 });
  }
}

function contentDisposition(
  _req: NextRequest,
  name: string,
  type: 'inline' | 'attachment'
): string {
  const safeName = name.replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(name);
  return `${type}; filename="${safeName}"; filename*=UTF-8''${encoded}`;
}
