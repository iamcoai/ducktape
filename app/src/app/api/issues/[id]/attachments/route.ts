import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { attachmentContentPath } from '@/lib/issue-attachments';

async function resolveIssue(id: string) {
  const task = await prisma.agentTask.findUnique({ where: { id } });
  if (task) return task;
  return prisma.agentTask.findFirst({ where: { identifier: id } });
}

function mapAttachment(attachment: {
  id: string;
  companyId: string | null;
  issueId: string;
  issueCommentId: string | null;
  provider: string;
  objectKey: string;
  contentType: string;
  byteSize: number;
  sha256: string;
  originalFilename: string | null;
  createdByAgentId: string | null;
  createdByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: attachment.id,
    companyId: attachment.companyId ?? null,
    issueId: attachment.issueId,
    issueCommentId: attachment.issueCommentId ?? null,
    provider: attachment.provider,
    objectKey: attachment.objectKey,
    contentType: attachment.contentType,
    byteSize: attachment.byteSize,
    sha256: attachment.sha256,
    originalFilename: attachment.originalFilename ?? null,
    createdByAgentId: attachment.createdByAgentId ?? null,
    createdByUserId: attachment.createdByUserId ?? null,
    createdAt: attachment.createdAt.toISOString(),
    updatedAt: attachment.updatedAt.toISOString(),
    contentPath: attachmentContentPath(attachment.id),
  };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const issue = await resolveIssue(id);
  if (!issue) return NextResponse.json({ error: 'Issue not found' }, { status: 404 });

  const attachments = await prisma.issueAttachment.findMany({
    where: { issueId: issue.id },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json(attachments.map(mapAttachment));
}
