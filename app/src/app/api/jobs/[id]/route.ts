import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, JobPositionUpdateSchema } from '@/lib/validate';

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

    const job = await prisma.jobPosition.findUnique({
      where: { id },
      include: {
        department: true,
        employees: {
          select: { id: true, name: true, avatar: true, status: true },
          where: { status: 'active' },
        },
      },
    });

    if (!job) {
      return NextResponse.json({ error: 'Functie niet gevonden' }, { status: 404 });
    }

    return NextResponse.json(job);
  } catch (error) {
    console.error('[JOB_GET]', error);
    return NextResponse.json(
      { error: 'Kon functie niet ophalen' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const existing = await prisma.jobPosition.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Functie niet gevonden' }, { status: 404 });
    }

    const parsed = parseBody(JobPositionUpdateSchema, await req.json());
    if (!parsed.success) return parsed.response;
    const data = parsed.data;

    const updateData: Record<string, unknown> = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.departmentId !== undefined) updateData.departmentId = data.departmentId || null;
    if (data.description !== undefined) updateData.description = data.description || null;
    if (data.requirements !== undefined) updateData.requirements = data.requirements || null;
    if (data.status !== undefined) updateData.status = data.status;

    const job = await prisma.jobPosition.update({
      where: { id },
      data: updateData,
      include: {
        department: { select: { id: true, name: true, color: true } },
        _count: { select: { employees: true } },
      },
    });

    return NextResponse.json(job);
  } catch (error) {
    console.error('[JOB_PATCH]', error);
    return NextResponse.json(
      { error: 'Kon functie niet bijwerken' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const existing = await prisma.jobPosition.findUnique({
      where: { id },
      include: { _count: { select: { employees: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Functie niet gevonden' }, { status: 404 });
    }

    // Unlink employees from this position before deleting
    await prisma.employee.updateMany({
      where: { jobPositionId: id },
      data: { jobPositionId: null },
    });

    await prisma.jobPosition.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[JOB_DELETE]', error);
    return NextResponse.json(
      { error: 'Kon functie niet verwijderen' },
      { status: 500 }
    );
  }
}
