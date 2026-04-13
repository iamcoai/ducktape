/**
 * POST /api/knowledge/upload
 *
 * Multipart upload entry point. Adopted pattern from myDrive's
 * file-controller.uploadFile + chunk-service.uploadFile flow
 * (mydrive-reference/backend/controllers/file-controller.ts:76).
 *
 * Differences from myDrive:
 *  - We use Next.js native FormData parsing instead of busboy (simpler for cycle 1).
 *  - We do not encrypt at-rest in cycle 1 — encryption-at-rest is deferred.
 *  - Backend defaults to local filesystem (LocalBackend).
 *  - Persists a KnowledgeFile row alongside the storage object.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getStorageBackend } from '@/lib/storage';
import { processDocument } from '@/lib/knowledge-processor';
import { canCreateKnowledgeDoc, logSandboxViolation } from '@/lib/sandbox-enforcer';

export const runtime = 'nodejs';
// Allow larger uploads — Next 15 default is 1MB which is too small.
export const maxDuration = 60;

const ALLOWED_PARENT_TYPES = new Set(['FOLDER']);

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN' && !session.user.canAccessKnowledge) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Sandbox quota check
    const sandbox = await canCreateKnowledgeDoc(session.user.id);
    if (!sandbox.allowed) {
      await logSandboxViolation(
        session.user.id,
        'KNOWLEDGE_CREATE',
        sandbox.reason!
      );
      return NextResponse.json({ error: sandbox.reason }, { status: 403 });
    }

    const form = await req.formData();
    const file = form.get('file');
    const parentId = (form.get('parentId') as string | null) ?? null;
    const overrideName = (form.get('name') as string | null) ?? null;

    if (!file || typeof file === 'string') {
      return NextResponse.json(
        { error: 'No file in upload' },
        { status: 400 }
      );
    }

    // Validate parent
    let parentPath = '';
    if (parentId) {
      const parent = await prisma.knowledgeFile.findUnique({
        where: { id: parentId },
      });
      if (!parent || !ALLOWED_PARENT_TYPES.has(parent.type)) {
        return NextResponse.json(
          { error: 'Parent folder not found' },
          { status: 404 }
        );
      }
      parentPath = parent.path;
    }

    const fileName = (overrideName ?? file.name ?? 'unnamed').trim() || 'unnamed';
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const storage = getStorageBackend();
    const stored = await storage.putBuffer(buffer);

    const path = parentPath ? `${parentPath}/${fileName}` : `/${fileName}`;
    const isText = isTextLike(file.type, fileName);
    const contentForIndex = isText ? buffer.toString('utf-8') : '';
    const meta = isText
      ? processDocument(fileName, contentForIndex, path)
      : {
          abstract: null,
          keywords: '',
          category: categoryFromMime(file.type),
          language: 'nl',
          wordCount: 0,
        };

    const created = await prisma.knowledgeFile.create({
      data: {
        name: fileName,
        path,
        type: 'FILE',
        parentId: parentId ?? null,
        content: isText ? contentForIndex : null,
        tags: '',
        abstract: meta.abstract,
        keywords: meta.keywords,
        category: meta.category,
        language: meta.language,
        wordCount: meta.wordCount,
        mimeType: file.type || guessMime(fileName),
        sizeBytes: BigInt(stored.sizeBytes),
        storageBackend: 'local',
        storageKey: stored.key,
        uploadStatus: 'complete',
      },
    });

    return NextResponse.json(serialize(created), { status: 201 });
  } catch (error) {
    console.error('[knowledge/upload] error:', error);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}

function isTextLike(mime: string | undefined, name: string): boolean {
  if (mime?.startsWith('text/')) return true;
  if (mime === 'application/json' || mime === 'application/xml') return true;
  return /\.(md|markdown|txt|json|xml|csv|log|yaml|yml|ts|tsx|js|jsx|py|rb|go|java|cs|sh)$/i.test(
    name
  );
}

function categoryFromMime(mime: string | undefined): string {
  if (!mime) return 'other';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime === 'application/pdf') return 'pdf';
  if (mime.includes('word') || mime.includes('officedocument'))
    return 'document';
  return 'other';
}

function guessMime(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    pdf: 'application/pdf',
    md: 'text/markdown',
    markdown: 'text/markdown',
    txt: 'text/plain',
    json: 'application/json',
    csv: 'text/csv',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
    svg: 'image/svg+xml',
    mp4: 'video/mp4',
    mov: 'video/quicktime',
    webm: 'video/webm',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
  };
  return map[ext] ?? 'application/octet-stream';
}

function serialize(file: { sizeBytes: bigint | null } & Record<string, unknown>) {
  return {
    ...file,
    sizeBytes: file.sizeBytes ? Number(file.sizeBytes) : null,
  };
}
