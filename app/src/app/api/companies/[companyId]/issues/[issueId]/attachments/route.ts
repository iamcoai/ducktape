import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { isAllowedContentType, MAX_ATTACHMENT_BYTES } from '@/lib/issue-attachment-types';
import { storeIssueAttachment, attachmentContentPath, deleteIssueAttachment } from '@/lib/issue-attachments';

export const runtime = 'nodejs';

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

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ companyId: string; issueId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { companyId, issueId } = await params;
  const issue = await resolveIssue(issueId);
  if (!issue) return NextResponse.json({ error: 'Issue not found' }, { status: 404 });

  if (issue.companyId && issue.companyId !== companyId) {
    return NextResponse.json({ error: 'Issue does not belong to company' }, { status: 422 });
  }

  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file field 'file'" }, { status: 400 });
  }

  if (file.size <= 0) {
    return NextResponse.json({ error: 'Attachment is empty' }, { status: 422 });
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return NextResponse.json({ error: `Attachment exceeds ${MAX_ATTACHMENT_BYTES} bytes` }, { status: 422 });
  }

  const contentType = (file.type || 'application/octet-stream').toLowerCase();
  if (!isAllowedContentType(contentType)) {
    return NextResponse.json({ error: `Unsupported attachment type: ${contentType || 'unknown'}` }, { status: 422 });
  }

  const issueCommentIdValue = form.get('issueCommentId');
  const issueCommentId =
    typeof issueCommentIdValue === 'string' && issueCommentIdValue.length > 0
      ? issueCommentIdValue
      : null;

  if (issueCommentId) {
    const comment = await prisma.issueComment.findUnique({
      where: { id: issueCommentId },
      select: { issueId: true },
    });
    if (!comment || comment.issueId !== issue.id) {
      return NextResponse.json({ error: 'Invalid issueCommentId' }, { status: 422 });
    }
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const objectId = randomUUID();
  const stored = await storeIssueAttachment({
    issueId: issue.id,
    objectId,
    buffer,
    contentType,
    originalFilename: file.name || null,
  });

  try {
    const attachment = await prisma.issueAttachment.create({
      data: {
        issueId: issue.id,
        companyId: issue.companyId ?? companyId ?? null,
        issueCommentId,
        provider: stored.provider,
        objectKey: stored.objectKey,
        contentType: stored.contentType,
        byteSize: stored.byteSize,
        sha256: stored.sha256,
        originalFilename: stored.originalFilename,
        createdByUserId: session.user.id,
      },
    });

    return NextResponse.json(mapAttachment(attachment), { status: 201 });
  } catch (error) {
    await deleteIssueAttachment(stored.objectKey).catch(() => {});
    console.error('[issue attachment] Failed to persist attachment', error);
    return NextResponse.json({ error: 'Failed to store attachment' }, { status: 500 });
  }
}
