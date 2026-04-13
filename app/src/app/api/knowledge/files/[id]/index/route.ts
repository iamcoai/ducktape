/**
 * POST /api/knowledge/files/[id]/index — build hierarchical PageIndex tree
 * GET  /api/knowledge/files/[id]/index — return persisted tree (titles only)
 *
 * Adopted algorithm from PageIndex md_to_tree
 *   pageindex-reference/pageindex/page_index_md.py
 *
 * Cycle 1: only Markdown / text content is indexed. PDF support comes later
 * via pdf-parse + the page_index.py port.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { mdToTree } from '@/lib/page-index/build-md';
import { persistTree } from '@/lib/page-index/persist';
import { getDocumentStructure } from '@/lib/page-index/retrieve';
import { getStorageBackend } from '@/lib/storage';

export const runtime = 'nodejs';

export async function POST(
  _req: NextRequest,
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
    if (file.type !== 'FILE') {
      return NextResponse.json(
        { error: 'Only files (not folders) can be indexed' },
        { status: 400 }
      );
    }

    // Resolve content: prefer inline `content` (markdown documents), else
    // try to read it from storage (uploaded text files).
    let content = file.content ?? '';
    if (!content && file.storageKey) {
      const storage = getStorageBackend(file.storageBackend);
      const chunks: Buffer[] = [];
      const stream = storage.createReadStream({ key: file.storageKey });
      await new Promise<void>((resolve, reject) => {
        stream.on('data', (c: Buffer) => chunks.push(c));
        stream.on('end', resolve);
        stream.on('error', reject);
      });
      content = Buffer.concat(chunks).toString('utf-8');
    }
    if (!content) {
      return NextResponse.json(
        { error: 'No textual content available to index' },
        { status: 400 }
      );
    }

    const tree = await mdToTree(content, {
      docName: file.name,
      thinning: false,
    });
    const { inserted } = await persistTree(id, tree);

    return NextResponse.json({
      ok: true,
      inserted,
      lineCount: tree.lineCount,
      rootNodes: tree.structure.length,
    });
  } catch (error) {
    console.error('[knowledge/index POST] error:', error);
    return NextResponse.json({ error: 'Index build failed' }, { status: 500 });
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;
    const tree = await getDocumentStructure(id);
    return NextResponse.json({ tree });
  } catch (error) {
    console.error('[knowledge/index GET] error:', error);
    return NextResponse.json({ error: 'Failed to fetch index' }, { status: 500 });
  }
}
