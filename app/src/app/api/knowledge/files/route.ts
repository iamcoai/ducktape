import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { processDocument } from '@/lib/knowledge-processor';
import { getAccessibleResourceIds } from '@/lib/access-control';
import { canCreateKnowledgeDoc, logSandboxViolation } from '@/lib/sandbox-enforcer';
import { getStorageBackend } from '@/lib/storage';

/* ------------------------------------------------------------------ */
/*  GET  — Return the full file tree (recursive)                       */
/* ------------------------------------------------------------------ */

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN' && !session.user.canAccessKnowledge) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // ?trash=1 returns trashed files only, otherwise filters them out.
    const showTrash = req.nextUrl.searchParams.get('trash') === '1';
    const rawFiles = await prisma.knowledgeFile.findMany({
      where: showTrash
        ? { deletedAt: { not: null } }
        : { deletedAt: null },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });

    // Defensive normalization: legacy rows may have lowercase 'folder' / 'document'
    // (from older onboarding generator). Always return uppercase to the client.
    // Also serialize BigInt sizeBytes to Number for JSON.
    const allFiles = rawFiles.map((f) => ({
      ...f,
      type:
        f.type === 'folder' || f.type === 'FOLDER'
          ? 'FOLDER'
          : 'FILE',
      sizeBytes: f.sizeBytes ? Number(f.sizeBytes) : null,
    }));

    // For non-admins, filter to explicitly granted files if any grants exist
    let files = allFiles;
    if (session.user.role !== 'ADMIN') {
      const accessibleIds = await getAccessibleResourceIds(
        session.user.id,
        session.user.role,
        'knowledgeFile',
        'read'
      );
      if (accessibleIds.length > 0) {
        files = allFiles.filter(f => accessibleIds.includes(f.id));
      }
    }

    // Build a tree from the flat list
    interface TreeNode {
      id: string;
      name: string;
      path: string;
      type: 'FOLDER' | 'FILE';
      parentId: string | null;
      tags: string;
      mimeType: string | null;
      sizeBytes: number | null;
      storageBackend: string;
      storageKey: string | null;
      thumbnailKey: string | null;
      uploadStatus: string;
      deletedAt: Date | null;
      createdAt: Date;
      updatedAt: Date;
      children: TreeNode[];
    }

    const map = new Map<string, TreeNode>();
    const roots: TreeNode[] = [];

    for (const f of files) {
      map.set(f.id, { ...f, children: [] } as TreeNode);
    }

    for (const node of map.values()) {
      if (node.parentId && map.has(node.parentId)) {
        map.get(node.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }

    // Sort children: folders first, then alphabetical
    const sortChildren = (nodes: TreeNode[]) => {
      nodes.sort((a, b) => {
        if (a.type !== b.type) return a.type === 'FOLDER' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      for (const n of nodes) sortChildren(n.children);
    };
    sortChildren(roots);

    return NextResponse.json(roots);
  } catch (error) {
    console.error('[knowledge/files] GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch file tree' },
      { status: 500 }
    );
  }
}

/* ------------------------------------------------------------------ */
/*  POST — Create a new file or folder                                 */
/* ------------------------------------------------------------------ */

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN' && !session.user.canAccessKnowledge) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const { name, type, parentId } = body as {
      name: string;
      type: 'FOLDER' | 'FILE';
      parentId?: string | null;
    };

    // Sandbox check: knowledge document limit (only for files, not folders)
    if (type === 'FILE') {
      const sandboxCheck = await canCreateKnowledgeDoc(session.user.id);
      if (!sandboxCheck.allowed) {
        await logSandboxViolation(session.user.id, 'KNOWLEDGE_CREATE', sandboxCheck.reason!);
        return NextResponse.json({ error: sandboxCheck.reason }, { status: 403 });
      }
    }

    if (!name || !type) {
      return NextResponse.json(
        { error: 'name and type are required' },
        { status: 400 }
      );
    }

    // Build the path
    let parentPath = '';
    if (parentId) {
      const parent = await prisma.knowledgeFile.findUnique({
        where: { id: parentId },
      });
      if (!parent || parent.type !== 'FOLDER') {
        return NextResponse.json(
          { error: 'Parent folder not found' },
          { status: 404 }
        );
      }
      parentPath = parent.path;
    }

    const path = parentPath ? `${parentPath}/${name}` : `/${name}`;

    const meta = type === 'FILE'
      ? processDocument(name, '', path)
      : { abstract: null, keywords: '', category: 'other', language: 'nl', wordCount: 0 };

    const file = await prisma.knowledgeFile.create({
      data: {
        name,
        path,
        type,
        parentId: parentId ?? null,
        content: type === 'FILE' ? '' : null,
        tags: '',
        abstract: meta.abstract,
        keywords: meta.keywords,
        category: meta.category,
        language: meta.language,
        wordCount: meta.wordCount,
      },
    });

    return NextResponse.json(file, { status: 201 });
  } catch (error) {
    console.error('[knowledge/files] POST error:', error);
    return NextResponse.json(
      { error: 'Failed to create file' },
      { status: 500 }
    );
  }
}

/* ------------------------------------------------------------------ */
/*  PATCH — Rename a file or folder                                    */
/* ------------------------------------------------------------------ */

export async function PATCH(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN' && !session.user.canAccessKnowledge) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const { id, name } = body as { id: string; name: string };

    if (!id || !name) {
      return NextResponse.json(
        { error: 'id and name are required' },
        { status: 400 }
      );
    }

    const existing = await prisma.knowledgeFile.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: 'File not found' },
        { status: 404 }
      );
    }

    // Compute new path
    const segments = existing.path.split('/');
    segments[segments.length - 1] = name;
    const newPath = segments.join('/');

    const updated = await prisma.knowledgeFile.update({
      where: { id },
      data: { name, path: newPath },
    });

    // If it's a folder, update all descendant paths
    if (existing.type === 'FOLDER') {
      const descendants = await prisma.knowledgeFile.findMany({
        where: { path: { startsWith: existing.path + '/' } },
      });
      for (const d of descendants) {
        await prisma.knowledgeFile.update({
          where: { id: d.id },
          data: {
            path: newPath + d.path.slice(existing.path.length),
          },
        });
      }
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error('[knowledge/files] PATCH error:', error);
    return NextResponse.json(
      { error: 'Failed to rename file' },
      { status: 500 }
    );
  }
}

/* ------------------------------------------------------------------ */
/*  DELETE — Delete a file or folder (cascades to children)            */
/* ------------------------------------------------------------------ */

export async function DELETE(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN' && !session.user.canAccessKnowledge) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'id is required' },
        { status: 400 }
      );
    }

    const existing = await prisma.knowledgeFile.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: 'File not found' },
        { status: 404 }
      );
    }

    // Delete all descendants first (children, grandchildren, etc.)
    if (existing.type === 'FOLDER') {
      await deleteDescendants(id);
    }

    // Remove storage object if there is one (myDrive pattern: cleanup chunks).
    if (existing.storageKey) {
      try {
        const storage = getStorageBackend(existing.storageBackend);
        await storage.remove({ key: existing.storageKey });
      } catch (err) {
        console.warn('[knowledge/files] storage cleanup failed:', err);
      }
    }

    await prisma.knowledgeFile.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[knowledge/files] DELETE error:', error);
    return NextResponse.json(
      { error: 'Failed to delete file' },
      { status: 500 }
    );
  }
}

/** Recursively delete all children of a folder */
async function deleteDescendants(parentId: string) {
  const children = await prisma.knowledgeFile.findMany({
    where: { parentId },
  });

  for (const child of children) {
    if (child.type === 'FOLDER') {
      await deleteDescendants(child.id);
    }
    if (child.storageKey) {
      try {
        const storage = getStorageBackend(child.storageBackend);
        await storage.remove({ key: child.storageKey });
      } catch (err) {
        console.warn('[knowledge/files] descendant storage cleanup failed:', err);
      }
    }
    await prisma.knowledgeFile.delete({ where: { id: child.id } });
  }
}
