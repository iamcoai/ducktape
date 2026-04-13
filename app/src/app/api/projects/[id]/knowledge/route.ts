/**
 * Project ↔ Kennisbank links
 *
 *   GET    /api/projects/[id]/knowledge          — list KnowledgeFiles linked to a project
 *   POST   /api/projects/[id]/knowledge          — link a KnowledgeFile { knowledgeFileId, priority? }
 *   DELETE /api/projects/[id]/knowledge?fileId=  — unlink a KnowledgeFile
 *
 * The link is stored as ProjectKnowledgeFile rows. Agents that operate on
 * project tasks query this list (via knowledge-query.ts) so they only see
 * the documents their project owner has whitelisted.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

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
    const links = await prisma.projectKnowledgeFile.findMany({
      where: { projectId: id },
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      include: {
        knowledgeFile: {
          select: {
            id: true,
            name: true,
            path: true,
            type: true,
            mimeType: true,
            sizeBytes: true,
            updatedAt: true,
          },
        },
        addedBy: { select: { id: true, name: true, email: true } },
      },
    });
    return NextResponse.json(
      links.map((l) => ({
        ...l,
        knowledgeFile: {
          ...l.knowledgeFile,
          sizeBytes: l.knowledgeFile.sizeBytes
            ? Number(l.knowledgeFile.sizeBytes)
            : null,
        },
      }))
    );
  } catch (err) {
    console.error('[projects/knowledge GET]', err);
    return NextResponse.json(
      { error: 'Failed to load project knowledge' },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;
    const body = (await req.json()) as {
      knowledgeFileId: string;
      priority?: number;
      visibility?: string;
    };
    if (!body.knowledgeFileId) {
      return NextResponse.json(
        { error: 'knowledgeFileId is required' },
        { status: 400 }
      );
    }
    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }
    const file = await prisma.knowledgeFile.findUnique({
      where: { id: body.knowledgeFileId },
    });
    if (!file) {
      return NextResponse.json(
        { error: 'KnowledgeFile not found' },
        { status: 404 }
      );
    }
    const link = await prisma.projectKnowledgeFile.upsert({
      where: {
        projectId_knowledgeFileId: {
          projectId: id,
          knowledgeFileId: body.knowledgeFileId,
        },
      },
      create: {
        projectId: id,
        knowledgeFileId: body.knowledgeFileId,
        priority: body.priority ?? 0,
        visibility: body.visibility ?? 'team',
        addedById: session.user.id,
      },
      update: {
        priority: body.priority ?? 0,
        visibility: body.visibility ?? 'team',
      },
      include: {
        knowledgeFile: {
          select: { id: true, name: true, mimeType: true },
        },
      },
    });
    return NextResponse.json(link, { status: 201 });
  } catch (err) {
    console.error('[projects/knowledge POST]', err);
    return NextResponse.json(
      { error: 'Failed to link knowledge file' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;
    const fileId = req.nextUrl.searchParams.get('fileId');
    if (!fileId) {
      return NextResponse.json(
        { error: 'fileId query parameter is required' },
        { status: 400 }
      );
    }
    await prisma.projectKnowledgeFile
      .delete({
        where: {
          projectId_knowledgeFileId: {
            projectId: id,
            knowledgeFileId: fileId,
          },
        },
      })
      .catch(() => null);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[projects/knowledge DELETE]', err);
    return NextResponse.json(
      { error: 'Failed to unlink knowledge file' },
      { status: 500 }
    );
  }
}
