import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

async function resolveIssue(id: string) {
  const task = await prisma.agentTask.findUnique({ where: { id } });
  if (task) return task;
  return prisma.agentTask.findFirst({ where: { identifier: id } });
}

function toIso(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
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

  if (!issue.checkoutRunId) return NextResponse.json(null);

  const run = await prisma.heartbeatRun.findUnique({
    where: { id: issue.checkoutRunId },
    include: { agent: { select: { id: true, name: true } } },
  });
  if (!run || (run.status !== 'queued' && run.status !== 'running')) {
    return NextResponse.json(null);
  }

  return NextResponse.json({
    id: run.id,
    companyId: run.companyId ?? null,
    agentId: run.agentId,
    status: run.status,
    createdAt: run.createdAt.toISOString(),
    startedAt: toIso(run.startedAt),
    finishedAt: toIso(run.finishedAt),
    agent: run.agent ? { id: run.agent.id, name: run.agent.name } : null,
    error: run.error ?? null,
    stderrExcerpt: null,
    contextSnapshot: { issueId: issue.id, taskId: issue.id },
  });
}
