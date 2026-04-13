/**
 * GET /api/projects/[id]/timesheets?from=&to=
 *
 * Aggregates time entries for a project. Returns:
 *   - rows: each TimeEntry with employee/task includes
 *   - byEmployee: { employeeId, employeeName, totalHours, allocatedHoursWeekly }
 *   - totals: { hours, billable }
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
    const { id: projectId } = await params;
    const sp = req.nextUrl.searchParams;
    const from = sp.get('from');
    const to = sp.get('to');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: Record<string, any> = { projectId };
    if (from || to) {
      where.date = {};
      if (from) where.date.gte = new Date(from);
      if (to) where.date.lte = new Date(to);
    }
    const [rows, team] = await Promise.all([
      prisma.timeEntry.findMany({
        where,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        include: {
          employee: { select: { id: true, name: true, jobTitle: true } },
          task: { select: { id: true, title: true, taskNumber: true } },
        },
      }),
      prisma.projectTeamMember.findMany({
        where: { projectId },
        include: { employee: { select: { id: true, name: true } } },
      }),
    ]);

    // Group by employee
    const byEmployeeMap = new Map<
      string,
      { employeeId: string; employeeName: string; totalHours: number; allocatedHoursWeekly: number }
    >();
    for (const tm of team) {
      byEmployeeMap.set(tm.employee.id, {
        employeeId: tm.employee.id,
        employeeName: tm.employee.name,
        totalHours: 0,
        allocatedHoursWeekly: tm.allocatedHoursWeekly,
      });
    }
    for (const r of rows) {
      const existing = byEmployeeMap.get(r.employeeId);
      if (existing) {
        existing.totalHours += r.hours;
      } else {
        byEmployeeMap.set(r.employeeId, {
          employeeId: r.employeeId,
          employeeName: r.employee?.name ?? 'Onbekend',
          totalHours: r.hours,
          allocatedHoursWeekly: 0,
        });
      }
    }
    const byEmployee = Array.from(byEmployeeMap.values()).sort(
      (a, b) => b.totalHours - a.totalHours
    );
    const totalHours = rows.reduce((sum, r) => sum + r.hours, 0);
    return NextResponse.json({
      rows,
      byEmployee,
      totals: { hours: totalHours, count: rows.length },
    });
  } catch (err) {
    console.error('[projects/timesheets GET]', err);
    return NextResponse.json(
      { error: 'Failed to load timesheets' },
      { status: 500 }
    );
  }
}
