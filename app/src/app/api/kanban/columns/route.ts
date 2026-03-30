import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const { name, boardId, order } = await req.json();

    const column = await prisma.kanbanColumn.create({
      data: { name, boardId, order },
      include: { tasks: true },
    });

    return NextResponse.json(column);
  } catch (error) {
    console.error('Column create error:', error);
    return NextResponse.json({ error: 'Failed to create column' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const { id, name, order } = await req.json();

    const column = await prisma.kanbanColumn.update({
      where: { id },
      data: { name, order },
    });

    return NextResponse.json(column);
  } catch (error) {
    console.error('Column update error:', error);
    return NextResponse.json({ error: 'Failed to update column' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { id } = await req.json();
    await prisma.kanbanColumn.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Column delete error:', error);
    return NextResponse.json({ error: 'Failed to delete column' }, { status: 500 });
  }
}
