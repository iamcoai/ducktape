import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { processDocument } from '@/lib/knowledge-processor';
import { createCheckpoint } from '@/lib/checkpoint';
import { logAudit } from '@/lib/session-audit';

export async function GET(req: NextRequest) {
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
      return NextResponse.json({ error: 'id query parameter is required' }, { status: 400 });
    }

    const doc = await prisma.knowledgeFile.findUnique({
      where: { id },
      select: {
        id: true, name: true, path: true, type: true,
        content: true, tags: true, metadata: true,
        createdAt: true, updatedAt: true,
      },
    });

    if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    if (doc.type === 'folder') return NextResponse.json({ error: 'Requested item is a folder' }, { status: 400 });

    // Log VIEW action
    if (session?.user?.id) {
      await prisma.documentAuditLog.create({
        data: {
          action: 'VIEW',
          knowledgeFileId: id,
          userId: session.user.id,
          source: 'KNOWLEDGE_PAGE',
        },
      }).catch(() => {});
    }

    return NextResponse.json(doc);
  } catch (error) {
    console.error('[knowledge/documents] GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch document' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN' && !session.user.canAccessKnowledge) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const userId = session.user.id;

    const body = await req.json();
    const { id, content, tags, name, source, sessionId, agentId } = body as {
      id: string;
      content?: string;
      tags?: string;
      name?: string;
      source?: string;
      sessionId?: string;
      agentId?: string;
    };

    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

    const existing = await prisma.knowledgeFile.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    if (existing.type !== 'FILE') return NextResponse.json({ error: 'Cannot update a folder' }, { status: 400 });

    // Snapshot current version before updating (backlog)
    if (userId && (content !== undefined || name !== undefined)) {
      const lastVersion = await prisma.documentVersion.findFirst({
        where: { knowledgeFileId: id },
        orderBy: { version: 'desc' },
        select: { version: true },
      });

      await prisma.documentVersion.create({
        data: {
          knowledgeFileId: id,
          version: (lastVersion?.version ?? 0) + 1,
          content: existing.content || '',
          name: existing.name,
          tags: existing.tags,
          editedById: userId,
          source: source || 'KNOWLEDGE_PAGE',
          sessionId: sessionId || null,
        },
      });
    }

    // Create checkpoint before modification (for rollback support)
    const checkpointBeforeState = {
      content: existing.content,
      name: existing.name,
      tags: existing.tags,
      path: existing.path,
    };

    // Build update payload
    const data: Record<string, unknown> = {};
    if (content !== undefined) data.content = content;
    if (tags !== undefined) data.tags = tags;
    if (name !== undefined) {
      data.name = name;
      const segments = existing.path.split('/');
      segments[segments.length - 1] = name;
      data.path = segments.join('/');
    }

    // Re-process metadata when content or name changes
    if (content !== undefined || name !== undefined) {
      const docName = (name as string) || existing.name;
      const docContent = (content as string) ?? existing.content ?? '';
      const docPath = (data.path as string) || existing.path;
      const meta = processDocument(docName, docContent, docPath);
      data.abstract = meta.abstract;
      data.keywords = meta.keywords;
      data.category = meta.category;
      data.language = meta.language;
      data.wordCount = meta.wordCount;
    }

    const updated = await prisma.knowledgeFile.update({
      where: { id },
      data,
      select: {
        id: true, name: true, path: true, type: true,
        content: true, tags: true, metadata: true,
        createdAt: true, updatedAt: true,
      },
    });

    // Write audit log
    if (userId) {
      await prisma.documentAuditLog.create({
        data: {
          action: 'EDIT',
          knowledgeFileId: id,
          userId,
          sessionId: sessionId || null,
          source: source || 'KNOWLEDGE_PAGE',
          details: JSON.stringify({
            fieldsChanged: Object.keys(data),
            ...(name !== undefined && { oldName: existing.name, newName: name }),
          }),
        },
      }).catch(() => {});

      // Create checkpoint with before/after state for rollback (only for agent-initiated edits)
      if (agentId) {
        const checkpointAfterState = {
          content: updated.content,
          name: updated.name,
          tags: updated.tags,
          path: updated.path,
        };
        await createCheckpoint({
          agentId,
          userId,
          sessionId: sessionId || undefined,
          action: 'KNOWLEDGE_EDIT',
          entityType: 'KnowledgeFile',
          entityId: id,
          beforeState: checkpointBeforeState,
          afterState: checkpointAfterState,
        }).catch(() => {}); // checkpoint should never break the save
      }

      // Log to session audit trail
      await logAudit({
        userId,
        sessionId: sessionId || undefined,
        action: 'KNOWLEDGE_EDIT',
        entityType: 'KnowledgeFile',
        entityId: id,
        summary: `Document "${updated.name}" bewerkt (${Object.keys(data).join(', ')})`,
        metadata: {
          fieldsChanged: Object.keys(data),
          source: source || 'KNOWLEDGE_PAGE',
        },
      });
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error('[knowledge/documents] PUT error:', error);
    return NextResponse.json({ error: 'Failed to update document' }, { status: 500 });
  }
}
