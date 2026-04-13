/**
 * GET  /api/time-entries?employeeId=&projectId=&from=&to=&status=
 * POST /api/time-entries  { employeeId, projectId, taskId?, date, hours, description?, status? }
 *
 * Time entries are the unit of urenregistratie. They link an Employee to a
 * Project (and optionally to a KanbanTask).
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const VALID_STATUSES = new Set(['draft', 'submitted', 'approved', 'rejected']);

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const sp = req.nextUrl.searchParams;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: Record<string, any> = {};
    const employeeId = sp.get('employeeId');
    const projectId = sp.get('projectId');
    const status = sp.get('status');
    const from = sp.get('from');
    const to = sp.get('to');
    if (employeeId) where.employeeId = employeeId;
    if (projectId) where.projectId = projectId;
    if (status && VALID_STATUSES.has(status)) where.status = status;
    if (from || to) {
      where.date = {};
      if (from) where.date.gte = new Date(from);
      if (to) where.date.lte = new Date(to);
    }
    const rows = await prisma.timeEntry.findMany({
      where,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      include: {
        employee: { select: { id: true, name: true, jobTitle: true } },
        project: { select: { id: true, name: true, prefix: true } },
        task: { select: { id: true, title: true, taskNumber: true } },
      },
    });
    return NextResponse.json(rows);
  } catch (err) {
    console.error('[time-entries GET]', err);
    return NextResponse.json(
      { error: 'Failed to load time entries' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const body = (await req.json()) as {
      employeeId: string;
      projectId: string;
      taskId?: string | null;
      date: string;
      hours: number;
      description?: string;
      status?: string;
    };
    if (!body.employeeId || !body.projectId || !body.date || body.hours == null) {
      return NextResponse.json(
        { error: 'employeeId, projectId, date and hours are required' },
        { status: 400 }
      );
    }
    if (body.hours <= 0 || body.hours > 24) {
      return NextResponse.json(
        { error: 'hours must be between 0 and 24' },
        { status: 400 }
      );
    }
    const status = body.status ?? 'draft';
    if (!VALID_STATUSES.has(status)) {
      return NextResponse.json({ error: 'invalid status' }, { status: 400 });
    }
    const created = await prisma.timeEntry.create({
      data: {
        employeeId: body.employeeId,
        projectId: body.projectId,
        taskId: body.taskId ?? null,
        date: new Date(body.date),
        hours: body.hours,
        description: body.description ?? null,
        status,
      },
      include: {
        project: { select: { id: true, name: true, prefix: true } },
        employee: { select: { id: true, name: true } },
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error('[time-entries POST]', err);
    return NextResponse.json(
      { error: 'Failed to create time entry' },
      { status: 500 }
    );
  }
}
