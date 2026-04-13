import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { normalizeIssueDocumentKey } from '@/lib/issue-documents';
import { resolveNativePaperclipCompany } from '@/lib/paperclip-native';

async function resolveIssue(id: string) {
  const task = await prisma.agentTask.findUnique({ where: { id } });
  if (task) return task;
  return prisma.agentTask.findFirst({ where: { identifier: id } });
}

function mapDocument(doc: {
  id: string;
  companyId: string | null;
  issueId: string;
  key: string;
  title: string | null;
  format: string;
  latestRevisionId: string | null;
  latestRevisionNumber: number;
  createdByAgentId: string | null;
  createdByUserId: string | null;
  updatedByAgentId: string | null;
  updatedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  latestRevision?: { body: string } | null;
}) {
  return {
    id: doc.id,
    companyId: doc.companyId ?? null,
    issueId: doc.issueId,
    key: doc.key,
    title: doc.title,
    format: doc.format,
    body: doc.latestRevision?.body ?? '',
    latestRevisionId: doc.latestRevisionId ?? null,
    latestRevisionNumber: doc.latestRevisionNumber,
    createdByAgentId: doc.createdByAgentId,
    createdByUserId: doc.createdByUserId,
    updatedByAgentId: doc.updatedByAgentId,
    updatedByUserId: doc.updatedByUserId,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; key: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id, key } = await params;
  const issue = await resolveIssue(id);
  if (!issue) return NextResponse.json({ error: 'Issue not found' }, { status: 404 });

  const normalizedKey = normalizeIssueDocumentKey(key ?? '');
  if (!normalizedKey) return NextResponse.json({ error: 'Invalid document key' }, { status: 400 });

  const doc = await prisma.issueDocument.findUnique({
    where: { issueId_key: { issueId: issue.id, key: normalizedKey } },
    include: { latestRevision: { select: { body: true } } },
  });
  if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

  return NextResponse.json(mapDocument(doc));
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; key: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id, key } = await params;
  const issue = await resolveIssue(id);
  if (!issue) return NextResponse.json({ error: 'Issue not found' }, { status: 404 });

  const normalizedKey = normalizeIssueDocumentKey(key ?? '');
  if (!normalizedKey) return NextResponse.json({ error: 'Invalid document key' }, { status: 400 });

  const payload = await req.json();
  const body = typeof payload?.body === 'string' ? payload.body : '';
  if (!body.trim()) {
    return NextResponse.json({ error: 'Document body is required' }, { status: 400 });
  }

  const format = typeof payload?.format === 'string' ? payload.format : 'markdown';
  const title = typeof payload?.title === 'string' ? payload.title.trim() || null : null;
  const baseRevisionId =
    typeof payload?.baseRevisionId === 'string' && payload.baseRevisionId.length > 0
      ? payload.baseRevisionId
      : null;
  const changeSummary =
    typeof payload?.changeSummary === 'string' && payload.changeSummary.length > 0
      ? payload.changeSummary
      : null;

  const company = await resolveNativePaperclipCompany();

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.issueDocument.findUnique({
      where: { issueId_key: { issueId: issue.id, key: normalizedKey } },
      include: { latestRevision: { select: { body: true } } },
    });

    if (!existing) {
      const created = await tx.issueDocument.create({
        data: {
          issueId: issue.id,
          companyId: issue.companyId ?? company.id,
          key: normalizedKey,
          title,
          format,
          latestRevisionNumber: 1,
          createdByUserId: session.user.id,
          updatedByUserId: session.user.id,
        },
      });

      const revision = await tx.issueDocumentRevision.create({
        data: {
          issueId: issue.id,
          companyId: issue.companyId ?? company.id,
          documentId: created.id,
          key: normalizedKey,
          revisionNumber: 1,
          title,
          format,
          body,
          changeSummary,
          createdByUserId: session.user.id,
        },
      });

      const updated = await tx.issueDocument.update({
        where: { id: created.id },
        data: {
          latestRevisionId: revision.id,
          latestRevisionNumber: 1,
          updatedByUserId: session.user.id,
        },
        include: { latestRevision: { select: { body: true } } },
      });

      return { created: true, doc: updated };
    }

    if (!baseRevisionId) {
      return { conflict: true, currentRevisionId: existing.latestRevisionId };
    }
    if (existing.latestRevisionId && baseRevisionId !== existing.latestRevisionId) {
      return { conflict: true, currentRevisionId: existing.latestRevisionId };
    }

    const nextRevisionNumber = existing.latestRevisionNumber + 1;
    const revision = await tx.issueDocumentRevision.create({
      data: {
        issueId: issue.id,
        companyId: issue.companyId ?? company.id,
        documentId: existing.id,
        key: normalizedKey,
        revisionNumber: nextRevisionNumber,
        title: title ?? existing.title,
        format,
        body,
        changeSummary,
        createdByUserId: session.user.id,
      },
    });

    const updated = await tx.issueDocument.update({
      where: { id: existing.id },
      data: {
        title: title ?? existing.title,
        format,
        latestRevisionId: revision.id,
        latestRevisionNumber: nextRevisionNumber,
        updatedByUserId: session.user.id,
      },
      include: { latestRevision: { select: { body: true } } },
    });

    return { created: false, doc: updated };
  });

  if ('conflict' in result && result.conflict) {
    return NextResponse.json(
      { error: 'Document was updated by someone else', currentRevisionId: result.currentRevisionId },
      { status: 409 },
    );
  }

  const { doc, created } = result as { doc: Awaited<ReturnType<typeof prisma.issueDocument.findUnique>>; created: boolean };
  return NextResponse.json(mapDocument(doc as NonNullable<typeof doc>), { status: created ? 201 : 200 });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; key: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id, key } = await params;
  const issue = await resolveIssue(id);
  if (!issue) return NextResponse.json({ error: 'Issue not found' }, { status: 404 });

  const normalizedKey = normalizeIssueDocumentKey(key ?? '');
  if (!normalizedKey) return NextResponse.json({ error: 'Invalid document key' }, { status: 400 });

  try {
    await prisma.issueDocument.delete({
      where: { issueId_key: { issueId: issue.id, key: normalizedKey } },
    });
  } catch {
    return NextResponse.json({ error: 'Document not found' }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
