import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const task = await prisma.agentTask.findUnique({
    where: { id },
    select: {
      id: true,
      agentId: true,
      goalId: true,
      checkoutRunId: true,
      createdAt: true,
    },
  });

  if (!task) {
    return NextResponse.json({ error: 'Task not found' }, { status: 404 });
  }

  const [linkedRun, linkedApprovals, linkedGoal] = await Promise.all([
    task.checkoutRunId
      ? prisma.heartbeatRun.findUnique({
          where: { id: task.checkoutRunId },
          select: {
            id: true,
            agentId: true,
            status: true,
            createdAt: true,
            startedAt: true,
            finishedAt: true,
          },
        })
      : Promise.resolve(null),
    prisma.approval.findMany({
      where: {
        requestedByAgentId: task.agentId,
        createdAt: {
          gte: new Date(task.createdAt.getTime() - 1000 * 60 * 60 * 24),
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        type: true,
        status: true,
        payload: true,
        decisionNote: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    task.goalId
      ? prisma.goal.findUnique({
          where: { id: task.goalId },
          select: {
            id: true,
            title: true,
            status: true,
            level: true,
          },
        })
      : Promise.resolve(null),
  ]);

  return NextResponse.json({
    linkedRun,
    linkedApprovals: linkedApprovals.map((approval) => ({
      ...approval,
      payload: approval.payload ? JSON.parse(approval.payload) : null,
    })),
    linkedGoal,
  });
}
