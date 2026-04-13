import { NextRequest, NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { validateCron, nextCronTickFromExpression } from '@/lib/cron';
import { resolveNativePaperclipCompany } from '@/lib/paperclip-native';

// GET /api/routines — list all routines with triggers
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const routines = await prisma.routine.findMany({
    include: {
      triggers: {
        select: { id: true, kind: true, label: true, enabled: true, nextRunAt: true, lastFiredAt: true, lastResult: true, cronExpression: true },
        orderBy: { createdAt: 'asc' },
      },
      assigneeAgent: {
        select: { id: true, name: true, title: true, icon: true, status: true },
      },
      goal: { select: { id: true, title: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json(routines);
}

// POST /api/routines — create a new routine (optionally with a cron trigger)
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { title, description, assigneeAgentId, goalId, priority, concurrencyPolicy, catchUpPolicy, cronExpression, timezone } = body;

  if (!title || !assigneeAgentId) {
    return NextResponse.json({ error: 'title en assigneeAgentId zijn verplicht' }, { status: 400 });
  }

  // Validate cron if provided
  if (cronExpression) {
    const cronError = validateCron(cronExpression);
    if (cronError) return NextResponse.json({ error: `Ongeldig cron patroon: ${cronError}` }, { status: 400 });
  }

  const agent = await prisma.agent.findUnique({ where: { id: assigneeAgentId } });
  if (!agent) return NextResponse.json({ error: 'Agent niet gevonden' }, { status: 404 });
  const company = await resolveNativePaperclipCompany();

  const routine = await prisma.routine.create({
    data: {
      companyId: company.id,
      title,
      description: description ?? null,
      assigneeAgentId,
      goalId: goalId ?? null,
      priority: priority ?? 'medium',
      concurrencyPolicy: concurrencyPolicy ?? 'coalesce_if_active',
      catchUpPolicy: catchUpPolicy ?? 'skip_missed',
      status: 'active',
    },
  });

  // Auto-create a cron trigger if cronExpression is provided
  if (cronExpression) {
    const tz = timezone ?? 'UTC';
    const now = new Date();
    const nextRunAt = nextCronTickFromExpression(cronExpression, now);

    await prisma.routineTrigger.create({
      data: {
        companyId: company.id,
        routineId: routine.id,
        kind: 'cron',
        label: `${title} — cron`,
        enabled: true,
        cronExpression,
        timezone: tz,
        nextRunAt,
      },
    });
  }

  const full = await prisma.routine.findUnique({
    where: { id: routine.id },
    include: {
      triggers: true,
      assigneeAgent: { select: { id: true, name: true, title: true, icon: true } },
      goal: { select: { id: true, title: true } },
    },
  });

  return NextResponse.json(full, { status: 201 });
}
