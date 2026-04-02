import { NextRequest, NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// GET /api/routines/[id]/runs — AgentTask run history for this routine
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const url = new URL(req.url);
  const limit = Math.min(parseInt(url.searchParams.get('limit') ?? '50', 10), 100);

  const routine = await prisma.routine.findUnique({ where: { id }, select: { id: true, assigneeAgentId: true } });
  if (!routine) return NextResponse.json({ error: 'Routine niet gevonden' }, { status: 404 });

  // Tasks linked to this routine via label convention "routine:<id>"
  const runs = await prisma.agentTask.findMany({
    where: {
      agentId: routine.assigneeAgentId,
      label: `routine:${id}`,
      originKind: 'routine',
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      task: true,
      status: true,
      output: true,
      error: true,
      startedAt: true,
      completedAt: true,
      createdAt: true,
    },
  });

  return NextResponse.json(runs);
}
