import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await params;

  const approval = await prisma.approval.findUnique({
    where: { id },
    select: {
      id: true,
      requestedByAgentId: true,
      createdAt: true,
      payload: true,
    },
  });

  if (!approval) {
    return NextResponse.json({ error: 'Goedkeuring niet gevonden' }, { status: 404 });
  }

  let payload: Record<string, unknown> | null = null;
  try {
    payload = approval.payload ? JSON.parse(approval.payload) as Record<string, unknown> : null;
  } catch {
    payload = null;
  }

  const payloadTaskId = typeof payload?.taskId === 'string' ? payload.taskId : null;
  const payloadRunId = typeof payload?.runId === 'string' ? payload.runId : null;
  const payloadAgentId = typeof payload?.agentId === 'string' ? payload.agentId : null;
  const agentId = payloadAgentId ?? approval.requestedByAgentId ?? null;
  const windowStart = new Date(approval.createdAt.getTime() - 1000 * 60 * 60 * 24);

  const [linkedTasks, linkedRuns] = await Promise.all([
    prisma.agentTask.findMany({
      where: {
        OR: [
          ...(payloadTaskId ? [{ id: payloadTaskId }] : []),
          ...(agentId ? [{
            agentId,
            createdAt: { gte: windowStart },
          }] : []),
        ],
      },
      select: {
        id: true,
        task: true,
        label: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        checkoutRunId: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
    prisma.heartbeatRun.findMany({
      where: {
        OR: [
          ...(payloadRunId ? [{ id: payloadRunId }] : []),
          ...(agentId ? [{
            agentId,
            createdAt: { gte: windowStart },
          }] : []),
        ],
      },
      select: {
        id: true,
        agentId: true,
        status: true,
        createdAt: true,
        startedAt: true,
        finishedAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
  ]);

  return NextResponse.json({
    linkedTasks,
    linkedRuns,
  });
}
