import { NextRequest, NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// GET /api/routines/[id]
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;

  const routine = await prisma.routine.findUnique({
    where: { id },
    include: {
      triggers: { orderBy: { createdAt: 'asc' } },
      assigneeAgent: { select: { id: true, name: true, title: true, icon: true, status: true } },
      goal: { select: { id: true, title: true } },
    },
  });

  if (!routine) return NextResponse.json({ error: 'Routine niet gevonden' }, { status: 404 });
  return NextResponse.json(routine);
}

// PATCH /api/routines/[id]
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const body = await req.json();

  const existing = await prisma.routine.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: 'Routine niet gevonden' }, { status: 404 });

  const { title, description, assigneeAgentId, goalId, priority, concurrencyPolicy, catchUpPolicy, status } = body;

  const updated = await prisma.routine.update({
    where: { id },
    data: {
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(assigneeAgentId !== undefined && { assigneeAgentId }),
      ...(goalId !== undefined && { goalId }),
      ...(priority !== undefined && { priority }),
      ...(concurrencyPolicy !== undefined && { concurrencyPolicy }),
      ...(catchUpPolicy !== undefined && { catchUpPolicy }),
      ...(status !== undefined && { status }),
    },
    include: {
      triggers: true,
      assigneeAgent: { select: { id: true, name: true, title: true, icon: true } },
    },
  });

  return NextResponse.json(updated);
}

// DELETE /api/routines/[id]
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;

  const existing = await prisma.routine.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: 'Routine niet gevonden' }, { status: 404 });

  await prisma.routine.delete({ where: { id } });
  return new NextResponse(null, { status: 204 });
}
