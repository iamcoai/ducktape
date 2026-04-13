import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { workspaceUserSelect } from '@/lib/workspace-actor';

export async function GET() {
  try {
    const boards = await prisma.kanbanBoard.findMany({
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
              },
            },
          },
        },
      },
    });

    return NextResponse.json(boards);
  } catch (error) {
    console.error('Boards GET error:', error);
    return NextResponse.json({ error: 'Failed to load boards' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { name } = await req.json();

    const board = await prisma.kanbanBoard.create({
      data: {
        name: name || 'New Board',
        columns: {
          create: [
            { name: 'Backlog', order: 0 },
            { name: 'Todo', order: 1 },
            { name: 'In Progress', order: 2 },
            { name: 'Review', order: 3 },
            { name: 'Done', order: 4 },
          ],
        },
      },
      include: {
        columns: {
          orderBy: { order: 'asc' },
          include: { tasks: true },
        },
      },
    });

    return NextResponse.json(board);
  } catch (error) {
    console.error('Board create error:', error);
    return NextResponse.json({ error: 'Failed to create board' }, { status: 500 });
  }
}
