import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const comments = await prisma.taskComment.findMany({
    where: { taskId: id },
    include: { author: { select: { id: true, name: true, avatar: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json(comments);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const { content } = await req.json();

  if (!content) {
    return NextResponse.json({ error: 'content is required' }, { status: 400 });
  }

  const comment = await prisma.taskComment.create({
    data: {
      content,
      taskId: id,
      authorId: session.user.id,
    },
    include: { author: { select: { id: true, name: true, avatar: true } } },
  });

  // Log activity
  await prisma.taskActivity.create({
    data: {
      taskId: id,
      userId: session.user.id,
      action: 'COMMENTED',
    },
  }).catch(() => {});

  return NextResponse.json(comment, { status: 201 });
}
