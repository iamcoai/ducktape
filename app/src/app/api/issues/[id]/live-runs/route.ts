import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

async function resolveIssue(id: string) {
  const task = await prisma.agentTask.findUnique({ where: { id } });
  if (task) return task;
  return prisma.agentTask.findFirst({ where: { identifier: id } });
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

  const runs = await prisma.heartbeatRun.findMany({
    where: {
      status: { in: ['queued', 'running'] },
      checkedOutTasks: {
        some: { id: issue.id },
      },
    },
    include: { agent: { select: { name: true, adapterType: true } } },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json(
    runs.map((run) => ({
      id: run.id,
      issueId: issue.id,
      status: run.status,
      invocationSource: run.invocationSource ?? null,
      triggerDetail: run.triggerDetail ?? null,
      startedAt: run.startedAt ? run.startedAt.toISOString() : null,
      finishedAt: run.finishedAt ? run.finishedAt.toISOString() : null,
      createdAt: run.createdAt.toISOString(),
      agentId: run.agentId,
      agentName: run.agent?.name ?? run.agentId.slice(0, 8),
      adapterType: run.agent?.adapterType ?? null,
    }))
  );
}
