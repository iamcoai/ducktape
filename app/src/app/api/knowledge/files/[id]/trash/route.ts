/**
 * POST /api/knowledge/files/[id]/trash — soft delete (move to trash)
 *
 * Adopted pattern from myDrive's trashFile
 * (mydrive-reference/backend/controllers/file-controller.ts:526).
 *
 * Sets `deletedAt` on the row. The actual storage object is preserved
 * until permanent delete (handled by DELETE on /api/knowledge/files
 * with ?permanent=1, see existing files/route.ts).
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
    const updated = await prisma.knowledgeFile.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    // Recursively trash descendants if folder
    if (file.type === 'FOLDER') {
      await trashDescendants(id);
    }
    return NextResponse.json({ success: true, file: serialize(updated) });
  } catch (error) {
    console.error('[knowledge/trash] error:', error);
    return NextResponse.json({ error: 'Trash failed' }, { status: 500 });
  }
}

async function trashDescendants(parentId: string): Promise<void> {
  const children = await prisma.knowledgeFile.findMany({ where: { parentId } });
  for (const child of children) {
    await prisma.knowledgeFile.update({
      where: { id: child.id },
      data: { deletedAt: new Date() },
    });
    if (child.type === 'FOLDER') {
      await trashDescendants(child.id);
    }
  }
}

function serialize(file: { sizeBytes: bigint | null } & Record<string, unknown>) {
  return {
    ...file,
    sizeBytes: file.sizeBytes ? Number(file.sizeBytes) : null,
  };
}
