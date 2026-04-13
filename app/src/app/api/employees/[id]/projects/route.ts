/**
 * GET /api/employees/[id]/projects
 *
 * Returns all ProjectTeamMember rows for an employee, including a snapshot
 * of the linked project (name/prefix/color/status). Used by the employee
 * detail Projects tab.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;
    const rows = await prisma.projectTeamMember.findMany({
      where: { employeeId: id },
      orderBy: [{ createdAt: 'desc' }],
      include: {
        project: {
          select: {
            id: true,
            name: true,
            prefix: true,
            color: true,
            status: true,
            description: true,
          },
        },
      },
    });
    const totalAllocated = rows.reduce(
      (s, r) => s + r.allocatedHoursWeekly,
      0
    );
    return NextResponse.json({
      rows,
      totals: {
        projects: rows.length,
        allocatedHoursWeekly: totalAllocated,
        fteEquivalent: totalAllocated / 40,
      },
    });
  } catch (err) {
    console.error('[employees/projects GET]', err);
    return NextResponse.json(
      { error: 'Failed to load employee projects' },
      { status: 500 }
    );
  }
}
