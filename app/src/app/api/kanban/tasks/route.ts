import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, KanbanTaskCreateSchema } from '@/lib/validate';
import { workspaceUserSelect } from '@/lib/workspace-actor';

/* ------------------------------------------------------------------ */
/*  GET  /api/kanban/tasks                                             */
/*  Returns all columns with their tasks, ordered.                     */
/* ------------------------------------------------------------------ */

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const boardId = searchParams.get('boardId');
    const priority = searchParams.get('priority');
    const label = searchParams.get('label');

    // Non-admins must be a project member when filtering by boardId
    if (boardId && session.user.role !== 'ADMIN') {
      const board = await prisma.kanbanBoard.findUnique({
        where: { id: boardId },
        select: { projectId: true },
      });
      if (board?.projectId) {
        const membership = await prisma.projectMember.findFirst({
          where: { projectId: board.projectId, userId: session.user.id },
        });
        if (!membership) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
      }
    }

    const where: Record<string, unknown> = {};
    if (boardId) where.boardId = boardId;

    const columns = await prisma.kanbanColumn.findMany({
      where,
      orderBy: { order: 'asc' },
      include: {
        tasks: {
          where: {
            ...(priority ? { priority } : {}),
            ...(label ? { labels: { contains: label } } : {}),
          },
          orderBy: { order: 'asc' },
          include: {
            assignee: {
              select: workspaceUserSelect,
            },
          },
        },
      },
    });

    // Collect all kanban task IDs across all columns
    const allTaskIds = columns.flatMap(col => col.tasks.map(t => t.id));

    // Fetch running AgentTasks linked to these kanban tasks (for pulsing badge)
    const runningAgentTasks = allTaskIds.length > 0
      ? await prisma.agentTask.findMany({
          where: { kanbanTaskId: { in: allTaskIds }, status: 'RUNNING' },
          select: { id: true, kanbanTaskId: true, agentId: true },
        })
      : [];

    const runningByKanbanTaskId = new Map(
      runningAgentTasks.map(t => [t.kanbanTaskId!, t.id])
    );

    // Inject runningAgentTaskId into each task
    const columnsWithAgentStatus = columns.map(col => ({
      ...col,
      tasks: col.tasks.map(task => ({
        ...task,
        runningAgentTaskId: runningByKanbanTaskId.get(task.id) ?? null,
      })),
    }));

    return NextResponse.json(columnsWithAgentStatus);
  } catch (error) {
    console.error('[GET /api/kanban/tasks]', error);
    return NextResponse.json(
      { error: 'Failed to fetch tasks' },
      { status: 500 },
    );
  }
}

/* ------------------------------------------------------------------ */
/*  POST  /api/kanban/tasks                                            */
/*  Create a new task in a given column.                               */
/* ------------------------------------------------------------------ */

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = parseBody(KanbanTaskCreateSchema, await req.json());
    if (!parsed.success) return parsed.response;
    const { title, description, priority, labels, columnId, assigneeId, agentId, milestoneId, dependencies, dueDate, startDate, estimatedHours } = parsed.data;
    const parentTaskId: string | null = null;

    const maxOrder = await prisma.kanbanTask.aggregate({
      where: { columnId },
      _max: { order: true },
    });
    const nextOrder = (maxOrder._max.order ?? -1) + 1;

    // Non-admins must be a project member to create tasks
    if (session.user.role !== 'ADMIN') {
      const col = await prisma.kanbanColumn.findUnique({
        where: { id: columnId },
        select: { board: { select: { projectId: true } } },
      });
      if (col?.board?.projectId) {
        const membership = await prisma.projectMember.findFirst({
          where: { projectId: col.board.projectId, userId: session.user.id },
        });
        if (!membership) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
      }
    }

    // Auto task numbering: if column belongs to a project board, increment counter
    let finalTaskNumber: string | null = null;
    if (!finalTaskNumber) {
      const column = await prisma.kanbanColumn.findUnique({
        where: { id: columnId },
        include: { board: { include: { project: true } } },
      });
      if (column?.board?.project) {
        const project = await prisma.project.update({
          where: { id: column.board.project.id },
          data: { taskCounter: { increment: 1 } },
        });
        finalTaskNumber = `${column.board.project.prefix}-${project.taskCounter}`;
      }
    }

    const task = await prisma.kanbanTask.create({
      data: {
        title,
        description: description ?? null,
        priority: priority ?? 'MEDIUM',
        labels: labels ?? '',
        columnId,
        assigneeId: assigneeId ?? null,
        agentId: agentId ?? null,
        milestoneId: milestoneId ?? null,
        dependencies: dependencies ?? '',
        order: nextOrder,
        taskNumber: finalTaskNumber,
        dateAssign: assigneeId ? new Date() : null,
        dateLastStageUpdate: new Date(),
        startDate: startDate ? new Date(startDate) : null,
        estimatedHours: estimatedHours ?? null,
        parentTaskId: parentTaskId ?? null,
        dueDate: dueDate ? new Date(dueDate) : null,
      },
      include: {
        assignee: {
          select: workspaceUserSelect,
        },
      },
    });

    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    console.error('[POST /api/kanban/tasks]', error);
    return NextResponse.json(
      { error: 'Failed to create task' },
      { status: 500 },
    );
  }
}

/* ------------------------------------------------------------------ */
/*  PATCH  /api/kanban/tasks                                           */
/*  Update a task (move between columns, re-order, edit fields).       */
/* ------------------------------------------------------------------ */

export async function PATCH(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { id, columnId, order, title, description, priority, labels, assigneeId, agentId, milestoneId, dependencies, dueDate, startDate, estimatedHours } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'Task id is required' },
        { status: 400 },
      );
    }

    const existing = await prisma.kanbanTask.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: 'Task not found' },
        { status: 404 },
      );
    }

    // Non-admins must be project members to update tasks
    if (session.user.role !== 'ADMIN') {
      const col = await prisma.kanbanColumn.findUnique({
        where: { id: existing.columnId },
        select: { board: { select: { projectId: true } } },
      });
      if (col?.board?.projectId) {
        const membership = await prisma.projectMember.findFirst({
          where: { projectId: col.board.projectId, userId: session.user.id },
        });
        if (!membership) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
      }
    }

    const targetColumnId = columnId ?? existing.columnId;
    const targetOrder = order ?? existing.order;
    const isMoving =
      targetColumnId !== existing.columnId || targetOrder !== existing.order;

    /* ---- Re-order sibling tasks when the task moves ---- */
    if (isMoving) {
      // Close the gap in the old column
      if (targetColumnId !== existing.columnId) {
        await prisma.kanbanTask.updateMany({
          where: {
            columnId: existing.columnId,
            order: { gt: existing.order },
          },
          data: { order: { decrement: 1 } },
        });
      }

      // Make space in the target column
      await prisma.kanbanTask.updateMany({
        where: {
          columnId: targetColumnId,
          order: { gte: targetOrder },
          id: { not: id },
        },
        data: { order: { increment: 1 } },
      });
    }

    const task = await prisma.kanbanTask.update({
      where: { id },
      data: {
        ...(columnId !== undefined && { columnId }),
        ...(order !== undefined && { order: targetOrder }),
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
        ...(priority !== undefined && { priority }),
        ...(labels !== undefined && { labels }),
        ...(assigneeId !== undefined && { assigneeId }),
        ...(agentId !== undefined && { agentId }),
        ...(milestoneId !== undefined && { milestoneId: milestoneId || null }),
        ...(dependencies !== undefined && { dependencies: dependencies || '' }),
        ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
        ...(startDate !== undefined && { startDate: startDate ? new Date(startDate) : null }),
        ...(estimatedHours !== undefined && { estimatedHours }),
        ...((assigneeId !== undefined && assigneeId !== existing.assigneeId) && { dateAssign: assigneeId ? new Date() : null }),
        ...((columnId !== undefined && columnId !== existing.columnId) && { dateLastStageUpdate: new Date() }),
      },
      include: {
        assignee: {
          select: workspaceUserSelect,
        },
      },
    });

    // Log activity for important changes
    const userId = session?.user?.id;
    if (userId) {
      const changes: Array<{ action: string; field: string; oldValue: string; newValue: string }> = [];
      if (priority !== undefined && priority !== existing.priority)
        changes.push({ action: 'PRIORITY_CHANGED', field: 'priority', oldValue: existing.priority, newValue: priority });
      if (columnId !== undefined && columnId !== existing.columnId)
        changes.push({ action: 'MOVED', field: 'columnId', oldValue: existing.columnId, newValue: columnId });
      if (assigneeId !== undefined && assigneeId !== existing.assigneeId)
        changes.push({ action: 'ASSIGNED', field: 'assigneeId', oldValue: existing.assigneeId || '', newValue: assigneeId || '' });
      if (milestoneId !== undefined && milestoneId !== existing.milestoneId)
        changes.push({ action: 'MILESTONE_CHANGED', field: 'milestoneId', oldValue: existing.milestoneId || '', newValue: milestoneId || '' });
      if (dependencies !== undefined && dependencies !== existing.dependencies)
        changes.push({ action: 'DEPENDENCIES_CHANGED', field: 'dependencies', oldValue: existing.dependencies || '', newValue: dependencies || '' });

      for (const change of changes) {
        await prisma.taskActivity.create({
          data: { taskId: id, userId, ...change },
        }).catch(() => {});
      }
    }

    return NextResponse.json(task);
  } catch (error) {
    console.error('[PATCH /api/kanban/tasks]', error);
    return NextResponse.json(
      { error: 'Failed to update task' },
      { status: 500 },
    );
  }
}
