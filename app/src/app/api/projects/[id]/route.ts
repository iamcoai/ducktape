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

  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      department: true,
      owner: { select: { id: true, name: true, email: true } },
      members: {
        include: { user: { select: { id: true, name: true, email: true } } },
      },
      boards: {
        include: {
          columns: {
            orderBy: { order: 'asc' },
            include: {
              tasks: { orderBy: { order: 'asc' } },
              _count: { select: { tasks: true } },
            },
          },
        },
      },
    },
  });

  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  // Calculate progress
  let totalTasks = 0;
  let doneTasks = 0;
  for (const board of project.boards) {
    for (const col of board.columns) {
      totalTasks += col._count.tasks;
      if (col.name === 'Done') doneTasks += col._count.tasks;
    }
  }
  const progress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  // Fetch running agent tasks per kanban task
  const kanbanTaskIds = project.boards.flatMap(b =>
    b.columns.flatMap(c => c.tasks.map(t => t.id))
  );
  const runningAgentTasks = kanbanTaskIds.length > 0
    ? await prisma.agentTask.findMany({
        where: { kanbanTaskId: { in: kanbanTaskIds }, status: { in: ['QUEUED', 'RUNNING'] } },
        select: { id: true, kanbanTaskId: true, status: true },
      })
    : [];
  const agentTaskMap: Record<string, { id: string; status: string }> = {};
  for (const at of runningAgentTasks) {
    if (at.kanbanTaskId) agentTaskMap[at.kanbanTaskId] = { id: at.id, status: at.status };
  }

  // Merge agentTaskStatus into each task
  const projectWithAgentStatus = {
    ...project,
    progress,
    totalTasks,
    doneTasks,
    boards: project.boards.map(b => ({
      ...b,
      columns: b.columns.map(c => ({
        ...c,
        tasks: c.tasks.map(t => ({
          ...t,
          agentTaskId: agentTaskMap[t.id]?.id ?? null,
          agentTaskStatus: agentTaskMap[t.id]?.status ?? null,
        })),
      })),
    })),
  };

  return NextResponse.json(projectWithAgentStatus);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json();
  const { name, description, status, color, icon, startDate, endDate } = body;

  const data: Record<string, unknown> = {};
  if (name !== undefined) data.name = name;
  if (description !== undefined) data.description = description;
  if (status !== undefined) data.status = status;
  if (color !== undefined) data.color = color;
  if (icon !== undefined) data.icon = icon;
  if (startDate !== undefined) data.startDate = startDate ? new Date(startDate) : null;
  if (endDate !== undefined) data.endDate = endDate ? new Date(endDate) : null;

  const updated = await prisma.project.update({
    where: { id },
    data,
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  // Soft delete: set status to ARCHIVED
  await prisma.project.update({
    where: { id },
    data: { status: 'ARCHIVED' },
  });

  return NextResponse.json({ success: true });
}
