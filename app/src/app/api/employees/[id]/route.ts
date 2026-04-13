import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, EmployeeUpdateSchema } from '@/lib/validate';
import { syncUserForEmployee } from '@/lib/actor-sync';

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

    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true, role: true, aiEnabled: true } },
        department: true,
        manager: { select: { id: true, name: true, avatar: true } },
        directReports: { select: { id: true, name: true, jobTitle: true, avatar: true } },
        jobPosition: { select: { id: true, title: true } },
        skills: { orderBy: { name: 'asc' } },
      },
    });

    if (!employee) {
      return NextResponse.json({ error: 'Medewerker niet gevonden' }, { status: 404 });
    }

    return NextResponse.json(employee);
  } catch (error) {
    console.error('[EMPLOYEE_GET]', error);
    return NextResponse.json(
      { error: 'Kon medewerker niet ophalen' },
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

    const existing = await prisma.employee.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Medewerker niet gevonden' }, { status: 404 });
    }

    const parsed = parseBody(EmployeeUpdateSchema, await req.json());
    if (!parsed.success) return parsed.response;
    const { skills, ...data } = parsed.data;

    const updateData: Record<string, unknown> = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.email !== undefined) updateData.email = data.email || null;
    if (data.phone !== undefined) updateData.phone = data.phone || null;
    if (data.jobTitle !== undefined) updateData.jobTitle = data.jobTitle || null;
    if (data.departmentId !== undefined) updateData.departmentId = data.departmentId || null;
    if (data.managerId !== undefined) updateData.managerId = data.managerId || null;
    if (data.jobPositionId !== undefined) updateData.jobPositionId = data.jobPositionId || null;
    if (data.userId !== undefined) updateData.userId = data.userId || null;
    if (data.startDate !== undefined) updateData.startDate = data.startDate ? new Date(data.startDate) : null;
    if (data.address !== undefined) updateData.address = data.address || null;
    if (data.emergencyContact !== undefined) updateData.emergencyContact = data.emergencyContact || null;
    if (data.emergencyPhone !== undefined) updateData.emergencyPhone = data.emergencyPhone || null;
    if (data.notes !== undefined) updateData.notes = data.notes || null;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.avatar !== undefined) updateData.avatar = data.avatar || null;

    const employee = await prisma.employee.update({
      where: { id },
      data: updateData,
      include: {
        user: { select: { id: true, name: true, email: true, role: true, aiEnabled: true } },
        department: true,
        manager: { select: { id: true, name: true } },
        jobPosition: { select: { id: true, title: true } },
        skills: true,
      },
    });

    await syncUserForEmployee(prisma, {
      employeeId: employee.id,
      userId: employee.userId,
      name: employee.name,
      email: employee.email,
      avatar: employee.avatar,
      status: employee.status as 'active' | 'archived',
    });

    // Handle skills update if provided (replace all)
    if (skills) {
      await prisma.employeeSkill.deleteMany({ where: { employeeId: id } });
      if (skills.length > 0) {
        await prisma.employeeSkill.createMany({
          data: skills.map((s) => ({
            employeeId: id,
            name: s.name,
            level: s.level || 'beginner',
          })),
        });
      }
    }

    // Update job position counts if position changed
    const oldJobId = existing.jobPositionId;
    const newJobId = data.jobPositionId;
    if (oldJobId !== newJobId) {
      if (oldJobId) {
        const count = await prisma.employee.count({ where: { jobPositionId: oldJobId } });
        await prisma.jobPosition.update({ where: { id: oldJobId }, data: { employeeCount: count } });
      }
      if (newJobId) {
        const count = await prisma.employee.count({ where: { jobPositionId: newJobId } });
        await prisma.jobPosition.update({ where: { id: newJobId }, data: { employeeCount: count } });
      }
    }

    // Re-fetch with skills
    const updated = await prisma.employee.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true, role: true, aiEnabled: true } },
        department: true,
        manager: { select: { id: true, name: true } },
        jobPosition: { select: { id: true, title: true } },
        skills: true,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('[EMPLOYEE_PATCH]', error);
    return NextResponse.json(
      { error: 'Kon medewerker niet bijwerken' },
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

    const existing = await prisma.employee.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Medewerker niet gevonden' }, { status: 404 });
    }

    // Re-parent direct reports to this employee's manager
    await prisma.employee.updateMany({
      where: { managerId: id },
      data: { managerId: existing.managerId },
    });

    // Delete skills first (cascade should handle, but be explicit)
    await prisma.employeeSkill.deleteMany({ where: { employeeId: id } });
    await prisma.employee.delete({ where: { id } });

    // Update job position count
    if (existing.jobPositionId) {
      const count = await prisma.employee.count({ where: { jobPositionId: existing.jobPositionId } });
      await prisma.jobPosition.update({
        where: { id: existing.jobPositionId },
        data: { employeeCount: count },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[EMPLOYEE_DELETE]', error);
    return NextResponse.json(
      { error: 'Kon medewerker niet verwijderen' },
      { status: 500 }
    );
  }
}
