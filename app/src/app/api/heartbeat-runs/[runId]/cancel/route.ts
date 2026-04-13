import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ runId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { runId } = await params;
  const run = await prisma.heartbeatRun.findUnique({ where: { id: runId } });
  if (!run) return NextResponse.json({ error: 'Heartbeat run not found' }, { status: 404 });

  if (run.status === 'done' || run.status === 'failed' || run.status === 'cancelled') {
    return NextResponse.json({ ok: true });
  }

  await prisma.heartbeatRun.update({
    where: { id: runId },
    data: {
      status: 'cancelled',
      finishedAt: new Date(),
    },
  });

  return NextResponse.json({ ok: true });
}
