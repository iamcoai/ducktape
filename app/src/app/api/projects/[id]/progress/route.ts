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

  const boards = await prisma.kanbanBoard.findMany({
    where: { projectId: id },
    include: {
      columns: {
        include: { _count: { select: { tasks: true } } },
      },
    },
  });

  let totalTasks = 0;
  let doneTasks = 0;

  for (const board of boards) {
    for (const col of board.columns) {
      totalTasks += col._count.tasks;
      if (col.name === 'Done') doneTasks += col._count.tasks;
    }
  }

  const progress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  return NextResponse.json({ totalTasks, doneTasks, progress });
}
