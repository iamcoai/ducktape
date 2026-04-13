import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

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

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const issue = await resolveIssue(id);
  if (!issue) return NextResponse.json({ error: 'Issue not found' }, { status: 404 });

  const documents = await prisma.issueDocument.findMany({
    where: { issueId: issue.id },
    include: { latestRevision: { select: { body: true } } },
    orderBy: { key: 'asc' },
  });

  return NextResponse.json(documents.map(mapDocument));
}
