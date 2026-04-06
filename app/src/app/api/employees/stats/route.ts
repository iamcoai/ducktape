import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const [totalActive, totalArchived, departments, recentHires] = await Promise.all([
      prisma.employee.count({ where: { status: 'active' } }),
      prisma.employee.count({ where: { status: 'archived' } }),
      prisma.department.findMany({
        select: {
          id: true,
          name: true,
          color: true,
          icon: true,
          _count: { select: { employees: { where: { status: 'active' } } } },
        },
        orderBy: { name: 'asc' },
      }),
      prisma.employee.findMany({
        where: {
          status: 'active',
          startDate: { gte: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) },
        },
        select: {
          id: true,
          name: true,
          jobTitle: true,
          startDate: true,
          department: { select: { name: true } },
        },
        orderBy: { startDate: 'desc' },
        take: 10,
      }),
    ]);

    return NextResponse.json({
      totalActive,
      totalArchived,
      total: totalActive + totalArchived,
      perDepartment: departments.map((d) => ({
        id: d.id,
        name: d.name,
        color: d.color,
        icon: d.icon,
        count: d._count.employees,
      })),
      recentHires,
    });
  } catch (error) {
    console.error('[EMPLOYEES_STATS]', error);
    return NextResponse.json(
      { error: 'Kon statistieken niet ophalen' },
      { status: 500 }
    );
  }
}
