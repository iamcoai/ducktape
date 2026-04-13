import { NextResponse } from 'next/server';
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
  latestRevision: { body: string } | null;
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

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string; key: string; revisionId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id, key, revisionId } = await params;
  const issue = await resolveIssue(id);
  if (!issue) return NextResponse.json({ error: 'Issue not found' }, { status: 404 });

  const normalizedKey = normalizeIssueDocumentKey(key ?? '');
  if (!normalizedKey) return NextResponse.json({ error: 'Invalid document key' }, { status: 400 });

  const revision = await prisma.issueDocumentRevision.findUnique({
    where: { id: revisionId },
  });
  if (!revision || revision.issueId !== issue.id || revision.key !== normalizedKey) {
    return NextResponse.json({ error: 'Revision not found' }, { status: 404 });
  }

  const company = await resolveNativePaperclipCompany();

  const result = await prisma.$transaction(async (tx) => {
    const document = await tx.issueDocument.findUnique({
      where: { issueId_key: { issueId: issue.id, key: normalizedKey } },
      include: { latestRevision: { select: { body: true } } },
    });
    if (!document) return null;

    const nextRevisionNumber = document.latestRevisionNumber + 1;
    const newRevision = await tx.issueDocumentRevision.create({
      data: {
        issueId: issue.id,
        companyId: issue.companyId ?? company.id,
        documentId: document.id,
        key: normalizedKey,
        revisionNumber: nextRevisionNumber,
        title: revision.title,
        format: revision.format,
        body: revision.body,
        changeSummary: `Restored from revision ${revision.revisionNumber}`,
        createdByUserId: session.user.id,
      },
    });

    return tx.issueDocument.update({
      where: { id: document.id },
      data: {
        title: revision.title,
        format: revision.format,
        latestRevisionId: newRevision.id,
        latestRevisionNumber: nextRevisionNumber,
        updatedByUserId: session.user.id,
      },
      include: { latestRevision: { select: { body: true } } },
    });
  });

  if (!result) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

  return NextResponse.json(mapDocument(result));
}
