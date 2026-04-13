import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { workspaceUserSelect } from '@/lib/workspace-actor';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const task = await prisma.kanbanTask.findUnique({
    where: { id },
    include: {
      assignee: { select: workspaceUserSelect },
      milestone: { select: { id: true, name: true, deadline: true, isReached: true } },
      subtasks: { orderBy: { order: 'asc' } },
      checklist: { orderBy: { order: 'asc' } },
      comments: {
        include: { author: { select: workspaceUserSelect } },
        orderBy: { createdAt: 'desc' },
      },
      activities: {
        include: { user: { select: workspaceUserSelect } },
        orderBy: { createdAt: 'desc' },
        take: 20,
      },
      column: {
        include: {
          board: {
            include: {
              project: {
                include: {
                  milestones: {
                    select: { id: true, name: true, deadline: true, isReached: true },
                    orderBy: [{ isReached: 'asc' }, { deadline: 'asc' }],
                  },
                  members: {
                    include: { user: { select: workspaceUserSelect } },
                    orderBy: { createdAt: 'asc' },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!task) {
    return NextResponse.json({ error: 'Task not found' }, { status: 404 });
  }

  // Fetch latest AgentTask for this kanban task (for Agent Activiteit tab)
  const agentTask = await prisma.agentTask.findFirst({
    where: { kanbanTaskId: id },
    orderBy: { createdAt: 'desc' },
    select: { id: true, status: true, progress: true, label: true, createdAt: true },
  });

  return NextResponse.json({ ...task, agentTask: agentTask ?? null });
}
