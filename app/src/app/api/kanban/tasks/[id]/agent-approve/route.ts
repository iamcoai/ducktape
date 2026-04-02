import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * Approve or reject an agent's task result.
 * On approve: move task to next column.
 * On reject: log feedback, optionally re-run.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: kanbanTaskId } = await params;
  const { action, feedback } = await req.json() as {
    action: 'approve' | 'reject';
    feedback?: string;
  };

  const task = await prisma.kanbanTask.findUnique({
    where: { id: kanbanTaskId },
    include: {
      column: {
        include: {
          board: {
            include: {
              columns: { orderBy: { order: 'asc' } },
            },
          },
        },
      },
    },
  });

  if (!task) {
    return NextResponse.json({ error: 'Task not found' }, { status: 404 });
  }

  if (action === 'approve') {
    // Move task to next column
    const columns = task.column.board.columns;
    const currentIndex = columns.findIndex(c => c.id === task.columnId);
    const nextColumn = columns[currentIndex + 1];

    if (nextColumn) {
      const maxOrder = await prisma.kanbanTask.aggregate({
        where: { columnId: nextColumn.id },
        _max: { order: true },
      });

      await prisma.kanbanTask.update({
        where: { id: kanbanTaskId },
        data: {
          columnId: nextColumn.id,
          order: (maxOrder._max.order ?? -1) + 1,
        },
      });
    }

    await prisma.taskActivity.create({
      data: {
        taskId: kanbanTaskId,
        userId: session.user.id,
        action: 'STATUS_CHANGED',
        field: 'approval',
        oldValue: task.column.name,
        newValue: nextColumn?.name || 'approved',
      },
    });

    return NextResponse.json({ success: true, action: 'approved', movedTo: nextColumn?.name });
  }

  if (action === 'reject') {
    // Log rejection as comment
    if (feedback) {
      await prisma.taskComment.create({
        data: {
          content: `**Afgewezen:** ${feedback}`,
          taskId: kanbanTaskId,
          authorId: session.user.id,
        },
      });
    }

    await prisma.taskActivity.create({
      data: {
        taskId: kanbanTaskId,
        userId: session.user.id,
        action: 'AGENT_FAILED',
        metadata: feedback ? JSON.stringify({ feedback }) : null,
      },
    });

    return NextResponse.json({ success: true, action: 'rejected' });
  }

  return NextResponse.json({ error: 'action must be approve or reject' }, { status: 400 });
}
