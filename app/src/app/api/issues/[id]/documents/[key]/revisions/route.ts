import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { normalizeIssueDocumentKey } from '@/lib/issue-documents';

async function resolveIssue(id: string) {
  const task = await prisma.agentTask.findUnique({ where: { id } });
  if (task) return task;
  return prisma.agentTask.findFirst({ where: { identifier: id } });
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; key: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id, key } = await params;
  const issue = await resolveIssue(id);
  if (!issue) return NextResponse.json({ error: 'Issue not found' }, { status: 404 });

  const normalizedKey = normalizeIssueDocumentKey(key ?? '');
  if (!normalizedKey) return NextResponse.json({ error: 'Invalid document key' }, { status: 400 });

  const revisions = await prisma.issueDocumentRevision.findMany({
    where: { issueId: issue.id, key: normalizedKey },
    orderBy: { revisionNumber: 'desc' },
  });

  return NextResponse.json(
    revisions.map((rev) => ({
      id: rev.id,
      companyId: rev.companyId ?? null,
      documentId: rev.documentId,
      issueId: rev.issueId,
      key: rev.key,
      revisionNumber: rev.revisionNumber,
      title: rev.title,
      format: rev.format,
      body: rev.body,
      changeSummary: rev.changeSummary ?? null,
      createdByAgentId: rev.createdByAgentId ?? null,
      createdByUserId: rev.createdByUserId ?? null,
      createdAt: rev.createdAt.toISOString(),
    }))
  );
}
