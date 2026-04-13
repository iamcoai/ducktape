import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { workspaceUserSelect } from '@/lib/workspace-actor';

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
      owner: { select: workspaceUserSelect },
      manager: { select: workspaceUserSelect },
      contact: { select: { id: true, name: true, email: true, phone: true, isCompany: true } },
      crmLead: { select: { id: true, name: true, partnerName: true, contactName: true } },
      members: {
        include: { user: { select: workspaceUserSelect } },
      },
      milestones: {
        orderBy: [{ isReached: 'asc' }, { deadline: 'asc' }],
      },
      boards: {
        include: {
          columns: {
            orderBy: { order: 'asc' },
            include: {
              tasks: {
                orderBy: { order: 'asc' },
                include: {
                  assignee: {
                    select: workspaceUserSelect,
                  },
                  agent: {
                    select: { id: true, name: true, status: true, title: true, icon: true },
                  },
                },
              },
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
  let overdueTasks = 0;
  let allocatedHours = 0;
  let plannedHours = 0;
  for (const board of project.boards) {
    for (const col of board.columns) {
      totalTasks += col._count.tasks;
      if (col.name === 'Done') doneTasks += col._count.tasks;
      for (const task of col.tasks) {
        if (task.dueDate && new Date(task.dueDate).getTime() < Date.now() && col.name !== 'Done') {
          overdueTasks += 1;
        }
        plannedHours += task.allocatedHours ?? task.estimatedHours ?? 0;
      }
    }
  }
  allocatedHours = project.allocatedHours || plannedHours;
  const progress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const openTasks = totalTasks - doneTasks;
  const reachedMilestones = project.milestones.filter((milestone) => milestone.isReached).length;
  const lateMilestones = project.milestones.filter(
    (milestone) => milestone.deadline && !milestone.isReached && new Date(milestone.deadline).getTime() < Date.now()
  ).length;

  // Fetch running agent tasks per kanban task
  const kanbanTaskIds = project.boards.flatMap(b =>
    b.columns.flatMap(c => c.tasks.map(t => t.id))
  );
  const runningAgentTasks = kanbanTaskIds.length > 0
    ? await prisma.agentTask.findMany({
        where: { kanbanTaskId: { in: kanbanTaskIds }, status: { in: ['QUEUED', 'RUNNING'] } },
        select: { id: true, kanbanTaskId: true, status: true, agentId: true, task: true, startedAt: true, agent: { select: { id: true, name: true, status: true, title: true } } },
      })
    : [];
  const agentTaskMap: Record<string, { id: string; status: string; agentId: string; agentName: string; task: string; startedAt: Date | null }> = {};
  for (const at of runningAgentTasks) {
    if (at.kanbanTaskId) agentTaskMap[at.kanbanTaskId] = { id: at.id, status: at.status, agentId: at.agentId, agentName: at.agent.name, task: at.task, startedAt: at.startedAt };
  }

  // Merge agentTaskStatus into each task
  const projectWithAgentStatus = {
    ...project,
    progress,
    totalTasks,
    doneTasks,
    openTasks,
    overdueTasks,
    allocatedHours,
    plannedHours,
    reachedMilestones,
    lateMilestones,
    boards: project.boards.map(b => ({
      ...b,
      columns: b.columns.map(c => ({
        ...c,
        tasks: c.tasks.map(t => ({
          ...t,
          agentTaskId: agentTaskMap[t.id]?.id ?? null,
          agentTaskStatus: agentTaskMap[t.id]?.status ?? null,
          agentTaskAgentName: agentTaskMap[t.id]?.agentName ?? null,
          agentTaskStartedAt: agentTaskMap[t.id]?.startedAt ?? null,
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
  const {
    name,
    description,
    status,
    color,
    icon,
    startDate,
    endDate,
    managerId,
    contactId,
    crmLeadId,
    privacyVisibility,
    allowTaskDependencies,
    allowMilestones,
    allowTimesheets,
    allowRecurringTasks,
    allocatedHours,
    tags,
    labelTasks,
  } = body;

  const data: Record<string, unknown> = {};
  if (name !== undefined) data.name = name;
  if (description !== undefined) data.description = description;
  if (status !== undefined) data.status = status;
  if (color !== undefined) data.color = color;
  if (icon !== undefined) data.icon = icon;
  if (startDate !== undefined) data.startDate = startDate ? new Date(startDate) : null;
  if (endDate !== undefined) data.endDate = endDate ? new Date(endDate) : null;
  if (managerId !== undefined) data.managerId = managerId || null;
  if (contactId !== undefined) data.contactId = contactId || null;
  if (crmLeadId !== undefined) data.crmLeadId = crmLeadId || null;
  if (privacyVisibility !== undefined) data.privacyVisibility = privacyVisibility;
  if (allowTaskDependencies !== undefined) data.allowTaskDependencies = Boolean(allowTaskDependencies);
  if (allowMilestones !== undefined) data.allowMilestones = Boolean(allowMilestones);
  if (allowTimesheets !== undefined) data.allowTimesheets = Boolean(allowTimesheets);
  if (allowRecurringTasks !== undefined) data.allowRecurringTasks = Boolean(allowRecurringTasks);
  if (allocatedHours !== undefined) data.allocatedHours = Number(allocatedHours || 0);
  if (tags !== undefined) data.tags = tags || '';
  if (labelTasks !== undefined) data.labelTasks = labelTasks || 'Tasks';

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
