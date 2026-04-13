import { NextRequest, NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { validateCron, nextCronTickFromExpression } from '@/lib/cron';
import { resolveNativePaperclipCompany } from '@/lib/paperclip-native';

// GET /api/routines/[id]/triggers
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const triggers = await prisma.routineTrigger.findMany({
    where: { routineId: id },
    orderBy: { createdAt: 'asc' },
  });

  return NextResponse.json(triggers);
}

// POST /api/routines/[id]/triggers — add a cron trigger to a routine
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;

  const routine = await prisma.routine.findUnique({ where: { id } });
  if (!routine) return NextResponse.json({ error: 'Routine niet gevonden' }, { status: 404 });

  const body = await req.json();
  const { kind, label, cronExpression, timezone, enabled } = body;

  if (!kind) return NextResponse.json({ error: 'kind is verplicht (cron | webhook | manual)' }, { status: 400 });

  if (kind === 'cron') {
    if (!cronExpression) return NextResponse.json({ error: 'cronExpression is verplicht voor cron triggers' }, { status: 400 });
    const cronError = validateCron(cronExpression);
    if (cronError) return NextResponse.json({ error: `Ongeldig cron patroon: ${cronError}` }, { status: 400 });
  }

  const tz = timezone ?? 'UTC';
  const nextRunAt = kind === 'cron' && cronExpression
    ? nextCronTickFromExpression(cronExpression, new Date())
    : null;
  const company = await resolveNativePaperclipCompany();

  const trigger = await prisma.routineTrigger.create({
    data: {
      companyId: company.id,
      routineId: id,
      kind,
      label: label ?? null,
      enabled: enabled ?? true,
      cronExpression: cronExpression ?? null,
      timezone: tz,
      nextRunAt,
    },
  });

  return NextResponse.json(trigger, { status: 201 });
}
