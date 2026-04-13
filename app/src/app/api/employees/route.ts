import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, EmployeeCreateSchema } from '@/lib/validate';
import { syncUserForEmployee } from '@/lib/actor-sync';

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const departmentId = searchParams.get('departmentId');
    const status = searchParams.get('status') || 'active';
    const search = searchParams.get('search');

    const where: Record<string, unknown> = {};
    if (departmentId) where.departmentId = departmentId;
    if (status && status !== 'all') where.status = status;
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
        { jobTitle: { contains: search } },
      ];
    }

    const employees = await prisma.employee.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true, role: true, aiEnabled: true } },
        department: true,
        manager: { select: { id: true, name: true, avatar: true } },
        jobPosition: { select: { id: true, title: true } },
        skills: true,
        _count: { select: { directReports: true } },
      },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json(employees);
  } catch (error) {
    console.error('[EMPLOYEES_GET]', error);
    return NextResponse.json(
      { error: 'Kon medewerkers niet ophalen' },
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

    const parsed = parseBody(EmployeeCreateSchema, await req.json());
    if (!parsed.success) return parsed.response;
    const data = parsed.data;

    // Validate department exists if specified
    if (data.departmentId) {
      const dept = await prisma.department.findUnique({ where: { id: data.departmentId } });
      if (!dept) {
        return NextResponse.json({ error: 'Afdeling niet gevonden' }, { status: 404 });
      }
    }

    // Validate manager exists if specified
    if (data.managerId) {
      const mgr = await prisma.employee.findUnique({ where: { id: data.managerId } });
      if (!mgr) {
        return NextResponse.json({ error: 'Manager niet gevonden' }, { status: 404 });
      }
    }

    const createdEmployee = await prisma.employee.create({
      data: {
        name: data.name,
        email: data.email || null,
        phone: data.phone || null,
        jobTitle: data.jobTitle || null,
        departmentId: data.departmentId || null,
        managerId: data.managerId || null,
        jobPositionId: data.jobPositionId || null,
        userId: data.userId || null,
        startDate: data.startDate ? new Date(data.startDate) : null,
        address: data.address || null,
        emergencyContact: data.emergencyContact || null,
        emergencyPhone: data.emergencyPhone || null,
        notes: data.notes || null,
        status: data.status || 'active',
        avatar: data.avatar || null,
      },
    });

    await syncUserForEmployee(prisma, {
      employeeId: createdEmployee.id,
      userId: createdEmployee.userId,
      name: createdEmployee.name,
      email: createdEmployee.email,
      avatar: createdEmployee.avatar,
      status: createdEmployee.status as 'active' | 'archived',
    });

    // Update job position employee count
    if (data.jobPositionId) {
      const count = await prisma.employee.count({ where: { jobPositionId: data.jobPositionId } });
      await prisma.jobPosition.update({
        where: { id: data.jobPositionId },
        data: { employeeCount: count },
      });
    }

    const employee = await prisma.employee.findUnique({
      where: { id: createdEmployee.id },
      include: {
        user: { select: { id: true, name: true, email: true, role: true, aiEnabled: true } },
        department: true,
        manager: { select: { id: true, name: true } },
        jobPosition: { select: { id: true, title: true } },
        skills: true,
      },
    });

    return NextResponse.json(employee, { status: 201 });
  } catch (error) {
    console.error('[EMPLOYEES_POST]', error);
    return NextResponse.json(
      { error: 'Kon medewerker niet aanmaken' },
      { status: 500 }
    );
  }
}
