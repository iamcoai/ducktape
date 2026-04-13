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

  const members = await prisma.projectMember.findMany({
    where: { projectId: id },
    include: { user: { select: workspaceUserSelect } },
    orderBy: { createdAt: 'asc' },
  });

  return NextResponse.json(members);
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
  const body = await req.json();
  const { userId, role } = body;

  if (!userId) {
    return NextResponse.json({ error: 'userId is required' }, { status: 400 });
  }

  await prisma.projectMember.upsert({
    where: { projectId_userId: { projectId: id, userId } },
    update: { role: role || 'MEMBER' },
    create: { projectId: id, userId, role: role || 'MEMBER' },
  });

  const member = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId: id, userId } },
    include: { user: { select: workspaceUserSelect } },
  });

  return NextResponse.json(member, { status: 201 });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('userId');

  if (!userId) {
    return NextResponse.json({ error: 'userId is required' }, { status: 400 });
  }

  await prisma.projectMember.deleteMany({
    where: { projectId: id, userId },
  });

  return NextResponse.json({ success: true });
}
