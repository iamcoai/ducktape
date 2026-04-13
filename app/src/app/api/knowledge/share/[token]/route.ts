/**
 * GET /api/knowledge/share/[token]
 *
 * Public endpoint — no auth required. Resolves a share token and streams the
 * underlying file. Adopted pattern from myDrive's getPublicDownload
 * (mydrive-reference/backend/controllers/file-controller.ts public download flow).
 *
 * Validates expiry, password (?password=...), and consumes one-time tokens.
 */
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getStorageBackend } from '@/lib/storage';
import { Readable } from 'node:stream';
import crypto from 'node:crypto';

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const share = await prisma.knowledgeShare.findUnique({
      where: { token },
      include: { file: true },
    });
    if (!share) {
      return NextResponse.json({ error: 'Share not found' }, { status: 404 });
    }
    if (share.file.deletedAt) {
      return NextResponse.json({ error: 'File trashed' }, { status: 410 });
    }
    if (share.expiresAt && share.expiresAt < new Date()) {
      return NextResponse.json({ error: 'Share expired' }, { status: 410 });
    }
    if (share.oneTime && share.usedAt) {
      return NextResponse.json({ error: 'One-time link already used' }, { status: 410 });
    }
    if (share.passwordHash) {
      const provided = req.nextUrl.searchParams.get('password') ?? '';
      const providedHash = crypto
        .createHash('sha256')
        .update(provided)
        .digest('hex');
      if (providedHash !== share.passwordHash) {
        return NextResponse.json({ error: 'Password required' }, { status: 401 });
      }
    }

    if (share.oneTime) {
      await prisma.knowledgeShare.update({
        where: { id: share.id },
        data: { usedAt: new Date() },
      });
    }

    const file = share.file;
    if (!file.storageKey) {
      if (file.content != null) {
        return new NextResponse(file.content, {
          headers: {
            'Content-Type': file.mimeType ?? 'text/plain; charset=utf-8',
            'Content-Disposition': `inline; filename="${file.name.replace(/["\\]/g, '_')}"`,
          },
        });
      }
      return NextResponse.json({ error: 'No payload' }, { status: 404 });
    }

    const storage = getStorageBackend(file.storageBackend);
    const nodeStream = storage.createReadStream({ key: file.storageKey });
    const webStream = Readable.toWeb(nodeStream as Readable) as ReadableStream;
    const stat = await storage.stat({ key: file.storageKey });
    return new NextResponse(webStream, {
      headers: {
        'Content-Type': file.mimeType ?? 'application/octet-stream',
        'Content-Length': stat ? String(stat.sizeBytes) : '',
        'Content-Disposition': `attachment; filename="${file.name.replace(/["\\]/g, '_')}"`,
      },
    });
  } catch (error) {
    console.error('[knowledge/share/token] error:', error);
    return NextResponse.json({ error: 'Share retrieval failed' }, { status: 500 });
  }
}
