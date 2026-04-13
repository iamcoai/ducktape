import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

async function resolveIssue(id: string) {
  const task = await prisma.agentTask.findUnique({ where: { id } });
  if (task) return task;
  return prisma.agentTask.findFirst({ where: { identifier: id } });
}

function parseDetails(value: string | null) {
  if (!value) return null;
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return null;
  }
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

  const [comments, activityLogs] = await Promise.all([
    prisma.issueComment.findMany({
      where: { issueId: issue.id },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.agentActivityLog.findMany({
      where: { agentTaskId: issue.id },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const commentEvents = comments.map((comment) => ({
    id: `comment-${comment.id}`,
    companyId: comment.companyId ?? null,
    actorType: comment.authorAgentId ? 'agent' : comment.authorUserId ? 'user' : 'system',
    actorId: comment.authorAgentId ?? comment.authorUserId ?? 'system',
    action: 'issue.comment_added',
    entityType: 'issue',
    entityId: comment.issueId,
    details: { commentId: comment.id },
    createdAt: comment.createdAt.toISOString(),
  }));

  const logEvents = activityLogs.map((log) => ({
    id: log.id,
    companyId: log.companyId ?? null,
    actorType: 'agent',
    actorId: log.agentId,
    action: log.action,
    entityType: log.entityType ?? 'issue',
    entityId: log.entityId ?? issue.id,
    details: parseDetails(log.details),
    createdAt: log.createdAt.toISOString(),
  }));

  const events = [...commentEvents, ...logEvents].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return NextResponse.json(events);
}
