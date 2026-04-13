import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/projects/[id]/agent-tasks
 *
 * Returns active AgentTasks (QUEUED + RUNNING) for kanban tasks in this project.
 * Used by the Agents tab command center to show AgentLiveCards.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: projectId } = await params;

  // Get all kanban task IDs for this project
  const boards = await prisma.kanbanBoard.findMany({
    where: { projectId },
    select: {
      columns: {
        select: {
          tasks: {
            select: { id: true },
          },
        },
      },
    },
  });

  const kanbanTaskIds = boards.flatMap(b =>
    b.columns.flatMap(c => c.tasks.map(t => t.id))
  );

  if (kanbanTaskIds.length === 0) {
    return NextResponse.json([]);
  }

  // Fetch active agent tasks linked to those kanban tasks
  const activeTasks = await prisma.agentTask.findMany({
    where: {
      kanbanTaskId: { in: kanbanTaskIds },
      status: { in: ['QUEUED', 'RUNNING'] },
    },
    select: {
      id: true,
      task: true,
      status: true,
      startedAt: true,
      createdAt: true,
      agentId: true,
      kanbanTaskId: true,
      agent: {
        select: {
          id: true,
          name: true,
          status: true,
          title: true,
          icon: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  // Also fetch recently completed tasks (last hour) for context
  const recentCompleted = await prisma.agentTask.findMany({
    where: {
      kanbanTaskId: { in: kanbanTaskIds },
      status: { in: ['SUCCEEDED', 'FAILED'] },
      updatedAt: { gte: new Date(Date.now() - 3600_000) },
    },
    select: {
      id: true,
      task: true,
      status: true,
      startedAt: true,
      createdAt: true,
      updatedAt: true,
      agentId: true,
      kanbanTaskId: true,
      output: true,
      error: true,
      agent: {
        select: {
          id: true,
          name: true,
          status: true,
          title: true,
          icon: true,
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
    take: 10,
  });

  return NextResponse.json({
    active: activeTasks,
    recent: recentCompleted,
  });
}
