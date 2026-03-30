import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/* ------------------------------------------------------------------ */
/*  GET  /api/kanban/tasks                                             */
/*  Returns all columns with their tasks, ordered.                     */
/* ------------------------------------------------------------------ */

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const boardId = searchParams.get('boardId');
    const priority = searchParams.get('priority');
    const label = searchParams.get('label');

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
              select: { id: true, name: true, avatar: true },
            },
          },
        },
      },
    });

    return NextResponse.json(columns);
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
    const body = await req.json();
    const { title, description, priority, labels, columnId, assigneeId, agentId } = body;

    if (!title || !columnId) {
      return NextResponse.json(
        { error: 'title and columnId are required' },
        { status: 400 },
      );
    }

    const maxOrder = await prisma.kanbanTask.aggregate({
      where: { columnId },
      _max: { order: true },
    });
    const nextOrder = (maxOrder._max.order ?? -1) + 1;

    const task = await prisma.kanbanTask.create({
      data: {
        title,
        description: description ?? null,
        priority: priority ?? 'MEDIUM',
        labels: labels ?? [],
        columnId,
        assigneeId: assigneeId ?? null,
        agentId: agentId ?? null,
        order: nextOrder,
      },
      include: {
        assignee: {
          select: { id: true, name: true, avatar: true },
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
    const body = await req.json();
    const { id, columnId, order, title, description, priority, labels, assigneeId, agentId } = body;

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
      },
      include: {
        assignee: {
          select: { id: true, name: true, avatar: true },
        },
      },
    });

    return NextResponse.json(task);
  } catch (error) {
    console.error('[PATCH /api/kanban/tasks]', error);
    return NextResponse.json(
      { error: 'Failed to update task' },
      { status: 500 },
    );
  }
}
