import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/* ------------------------------------------------------------------ */
/*  GET  — Return the full file tree (recursive)                       */
/* ------------------------------------------------------------------ */

export async function GET() {
  try {
    const files = await prisma.knowledgeFile.findMany({
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });

    // Build a tree from the flat list
    interface TreeNode {
      id: string;
      name: string;
      path: string;
      type: 'FOLDER' | 'FILE';
      parentId: string | null;
      tags: string;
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
    const body = await req.json();
    const { name, type, parentId } = body as {
      name: string;
      type: 'FOLDER' | 'FILE';
      parentId?: string | null;
    };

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

    const file = await prisma.knowledgeFile.create({
      data: {
        name,
        path,
        type,
        parentId: parentId ?? null,
        content: type === 'FILE' ? '' : null,
        tags: '',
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
    await prisma.knowledgeFile.delete({ where: { id: child.id } });
  }
}
