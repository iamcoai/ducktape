import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get all unique skills across all employees with counts per level
    const skills = await prisma.employeeSkill.groupBy({
      by: ['name', 'level'],
      _count: { _all: true },
      orderBy: { name: 'asc' },
    });

    // Group by skill name
    const skillMap: Record<string, { name: string; total: number; levels: Record<string, number> }> = {};
    for (const s of skills) {
      if (!skillMap[s.name]) {
        skillMap[s.name] = { name: s.name, total: 0, levels: {} };
      }
      skillMap[s.name].levels[s.level] = s._count._all;
      skillMap[s.name].total += s._count._all;
    }

    return NextResponse.json(Object.values(skillMap).sort((a, b) => b.total - a.total));
  } catch (error) {
    console.error('[EMPLOYEES_SKILLS]', error);
    return NextResponse.json(
      { error: 'Kon vaardigheden niet ophalen' },
      { status: 500 }
    );
  }
}
