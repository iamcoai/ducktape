/**
 * POST /api/knowledge/files/[id]/restore — restore from trash
 *
 * Adopted pattern from myDrive's restoreFile
 * (mydrive-reference/backend/controllers/file-controller.ts:543).
 *
 * Sets `deletedAt = null`. If restoring a folder, restores all descendants.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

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
    if (!file) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    await prisma.knowledgeFile.update({
      where: { id },
      data: { deletedAt: null },
    });
    if (file.type === 'FOLDER') {
      await restoreDescendants(id);
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[knowledge/restore] error:', error);
    return NextResponse.json({ error: 'Restore failed' }, { status: 500 });
  }
}

async function restoreDescendants(parentId: string): Promise<void> {
  const children = await prisma.knowledgeFile.findMany({ where: { parentId } });
  for (const child of children) {
    await prisma.knowledgeFile.update({
      where: { id: child.id },
      data: { deletedAt: null },
    });
    if (child.type === 'FOLDER') {
      await restoreDescendants(child.id);
    }
  }
}
