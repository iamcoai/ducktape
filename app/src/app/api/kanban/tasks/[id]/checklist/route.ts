import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const items = await prisma.checklistItem.findMany({
    where: { taskId: id },
    orderBy: { order: 'asc' },
  });
  return NextResponse.json(items);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { title } = await req.json();

  if (!title) {
    return NextResponse.json({ error: 'title is required' }, { status: 400 });
  }

  const maxOrder = await prisma.checklistItem.aggregate({
    where: { taskId: id },
    _max: { order: true },
  });

  const item = await prisma.checklistItem.create({
    data: {
      title,
      taskId: id,
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });

  return NextResponse.json(item, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const { itemId, completed, title } = await req.json();

  if (!itemId) {
    return NextResponse.json({ error: 'itemId is required' }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  if (completed !== undefined) data.completed = completed;
  if (title !== undefined) data.title = title;

  const item = await prisma.checklistItem.update({
    where: { id: itemId },
    data,
  });

  return NextResponse.json(item);
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const itemId = searchParams.get('itemId');

  if (!itemId) {
    return NextResponse.json({ error: 'itemId is required' }, { status: 400 });
  }

  await prisma.checklistItem.delete({ where: { id: itemId } });
  return NextResponse.json({ success: true });
}
