import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: projectId } = await params;
  const body = await req.json();
  const { name, description, deadline } = body;

  if (!name) {
    return NextResponse.json({ error: 'Naam is verplicht' }, { status: 400 });
  }

  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    return NextResponse.json({ error: 'Project niet gevonden' }, { status: 404 });
  }

  const milestone = await prisma.projectMilestone.create({
    data: {
      projectId,
      name,
      description: description || null,
      deadline: deadline ? new Date(deadline) : null,
    },
  });

  return NextResponse.json(milestone, { status: 201 });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: projectId } = await params;
  const body = await req.json();
  const { milestoneId, name, description, deadline, isReached } = body;

  if (!milestoneId) {
    return NextResponse.json({ error: 'milestoneId is verplicht' }, { status: 400 });
  }

  const existing = await prisma.projectMilestone.findFirst({
    where: { id: milestoneId, projectId },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Mijlpaal niet gevonden' }, { status: 404 });
  }

  const milestone = await prisma.projectMilestone.update({
    where: { id: milestoneId },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(description !== undefined ? { description: description || null } : {}),
      ...(deadline !== undefined ? { deadline: deadline ? new Date(deadline) : null } : {}),
      ...(isReached !== undefined
        ? {
            isReached: Boolean(isReached),
            reachedAt: isReached ? existing.reachedAt ?? new Date() : null,
          }
        : {}),
    },
  });

  return NextResponse.json(milestone);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: projectId } = await params;
  const milestoneId = req.nextUrl.searchParams.get('milestoneId');
  if (!milestoneId) {
    return NextResponse.json({ error: 'milestoneId is verplicht' }, { status: 400 });
  }

  const existing = await prisma.projectMilestone.findFirst({
    where: { id: milestoneId, projectId },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Mijlpaal niet gevonden' }, { status: 404 });
  }

  await prisma.projectMilestone.delete({ where: { id: milestoneId } });
  return NextResponse.json({ success: true });
}
