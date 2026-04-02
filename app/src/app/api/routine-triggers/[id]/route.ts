import { NextRequest, NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { validateCron, nextCronTickFromExpression } from '@/lib/cron';

// PATCH /api/routine-triggers/[id]
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;

  const trigger = await prisma.routineTrigger.findUnique({ where: { id } });
  if (!trigger) return NextResponse.json({ error: 'Trigger niet gevonden' }, { status: 404 });

  const body = await req.json();
  const { label, cronExpression, timezone, enabled } = body;

  if (cronExpression !== undefined) {
    const cronError = validateCron(cronExpression);
    if (cronError) return NextResponse.json({ error: `Ongeldig cron patroon: ${cronError}` }, { status: 400 });
  }

  const newCron = cronExpression ?? trigger.cronExpression;
  const newTz = timezone ?? trigger.timezone ?? 'UTC';
  const nextRunAt = newCron ? nextCronTickFromExpression(newCron, new Date()) : trigger.nextRunAt;

  const updated = await prisma.routineTrigger.update({
    where: { id },
    data: {
      ...(label !== undefined && { label }),
      ...(cronExpression !== undefined && { cronExpression }),
      ...(timezone !== undefined && { timezone }),
      ...(enabled !== undefined && { enabled }),
      nextRunAt,
      timezone: newTz,
    },
  });

  return NextResponse.json(updated);
}

// DELETE /api/routine-triggers/[id]
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;

  const trigger = await prisma.routineTrigger.findUnique({ where: { id } });
  if (!trigger) return NextResponse.json({ error: 'Trigger niet gevonden' }, { status: 404 });

  await prisma.routineTrigger.delete({ where: { id } });
  return new NextResponse(null, { status: 204 });
}
