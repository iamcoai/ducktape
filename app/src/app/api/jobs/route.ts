import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, JobPositionCreateSchema } from '@/lib/validate';

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const departmentId = searchParams.get('departmentId');
    const status = searchParams.get('status');

    const where: Record<string, unknown> = {};
    if (departmentId) where.departmentId = departmentId;
    if (status && status !== 'all') where.status = status;

    const jobs = await prisma.jobPosition.findMany({
      where,
      include: {
        department: { select: { id: true, name: true, color: true } },
        _count: { select: { employees: true } },
      },
      orderBy: { title: 'asc' },
    });

    return NextResponse.json(jobs);
  } catch (error) {
    console.error('[JOBS_GET]', error);
    return NextResponse.json(
      { error: 'Kon functies niet ophalen' },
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

    const parsed = parseBody(JobPositionCreateSchema, await req.json());
    if (!parsed.success) return parsed.response;
    const data = parsed.data;

    if (data.departmentId) {
      const dept = await prisma.department.findUnique({ where: { id: data.departmentId } });
      if (!dept) {
        return NextResponse.json({ error: 'Afdeling niet gevonden' }, { status: 404 });
      }
    }

    const job = await prisma.jobPosition.create({
      data: {
        title: data.title,
        departmentId: data.departmentId || null,
        description: data.description || null,
        requirements: data.requirements || null,
        status: data.status || 'open',
      },
      include: {
        department: { select: { id: true, name: true, color: true } },
        _count: { select: { employees: true } },
      },
    });

    return NextResponse.json(job, { status: 201 });
  } catch (error) {
    console.error('[JOBS_POST]', error);
    return NextResponse.json(
      { error: 'Kon functie niet aanmaken' },
      { status: 500 }
    );
  }
}
