import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const MAX_COMMENT_LIMIT = 500;
const STATUS_MAP: Record<string, string> = {
  queued: 'todo',
  running: 'in_progress',
  succeeded: 'done',
  failed: 'blocked',
  cancelled: 'cancelled',
};

async function resolveIssue(id: string) {
  const task = await prisma.agentTask.findUnique({ where: { id } });
  if (task) return task;
  return prisma.agentTask.findFirst({ where: { identifier: id } });
}

function issueStatusFromTask(task: { status: string; issueStatus?: string | null }) {
  if (task.issueStatus) return task.issueStatus;
  const normalized = task.status.toLowerCase();
  return STATUS_MAP[normalized] ?? normalized;
}

function mapComment(comment: {
  id: string;
  companyId: string | null;
  issueId: string;
  authorAgentId: string | null;
  authorUserId: string | null;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: comment.id,
    companyId: comment.companyId ?? null,
    issueId: comment.issueId,
    authorAgentId: comment.authorAgentId ?? null,
    authorUserId: comment.authorUserId ?? null,
    body: comment.body,
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
  };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const issue = await resolveIssue(id);
  if (!issue) return NextResponse.json({ error: 'Issue not found' }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const after = searchParams.get('after');
  const orderParam = (searchParams.get('order') || 'asc').toLowerCase();
  const order = orderParam === 'desc' ? 'desc' : 'asc';
  const limit = Math.min(
    MAX_COMMENT_LIMIT,
    Math.max(1, Number(searchParams.get('limit') || MAX_COMMENT_LIMIT))
  );

  let afterDate: Date | null = null;
  if (after) {
    const afterComment = await prisma.issueComment.findUnique({
      where: { id: after },
      select: { createdAt: true },
    });
    if (afterComment) afterDate = afterComment.createdAt;
  }

  const comments = await prisma.issueComment.findMany({
    where: {
      issueId: issue.id,
      ...(afterDate
        ? {
            createdAt: order === 'asc' ? { gt: afterDate } : { lt: afterDate },
          }
        : {}),
    },
    orderBy: { createdAt: order },
    take: limit,
  });

  return NextResponse.json(comments.map(mapComment));
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const issue = await resolveIssue(id);
  if (!issue) return NextResponse.json({ error: 'Issue not found' }, { status: 404 });

  const body = await req.json();
  if (typeof body?.body !== 'string' || !body.body.trim()) {
    return NextResponse.json({ error: 'Comment body is required' }, { status: 400 });
  }

  const reopenRequested = body.reopen === true;
  if (reopenRequested) {
    const currentStatus = issueStatusFromTask(issue);
    const isClosed = currentStatus === 'done' || currentStatus === 'cancelled';
    if (isClosed) {
      await prisma.agentTask.update({
        where: { id: issue.id },
        data: { issueStatus: 'todo' },
      });
    }
  }

  const comment = await prisma.issueComment.create({
    data: {
      issueId: issue.id,
      companyId: issue.companyId ?? null,
      authorUserId: session.user.id,
      body: body.body.trim(),
    },
  });

  return NextResponse.json(mapComment(comment), { status: 201 });
}
