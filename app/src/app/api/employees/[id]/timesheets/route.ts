/**
 * GET /api/employees/[id]/timesheets?from=&to=
 *
 * Returns time entries for an employee with totals per project.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;
    const sp = req.nextUrl.searchParams;
    const from = sp.get('from');
    const to = sp.get('to');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: Record<string, any> = { employeeId: id };
    if (from || to) {
      where.date = {};
      if (from) where.date.gte = new Date(from);
      if (to) where.date.lte = new Date(to);
    }
    const rows = await prisma.timeEntry.findMany({
      where,
      orderBy: [{ date: 'desc' }],
      include: {
        project: { select: { id: true, name: true, prefix: true, color: true } },
        task: { select: { id: true, title: true, taskNumber: true } },
      },
    });
    const byProject = new Map<
      string,
      { projectId: string; projectName: string; prefix: string; color: string; totalHours: number }
    >();
    for (const r of rows) {
      const ex = byProject.get(r.projectId);
      if (ex) ex.totalHours += r.hours;
      else
        byProject.set(r.projectId, {
          projectId: r.projectId,
          projectName: r.project.name,
          prefix: r.project.prefix,
          color: r.project.color,
          totalHours: r.hours,
        });
    }
    return NextResponse.json({
      rows,
      byProject: Array.from(byProject.values()).sort(
        (a, b) => b.totalHours - a.totalHours
      ),
      totals: {
        hours: rows.reduce((s, r) => s + r.hours, 0),
        count: rows.length,
      },
    });
  } catch (err) {
    console.error('[employees/timesheets GET]', err);
    return NextResponse.json(
      { error: 'Failed to load employee timesheets' },
      { status: 500 }
    );
  }
}
