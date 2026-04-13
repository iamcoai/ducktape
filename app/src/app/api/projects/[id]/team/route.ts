/**
 * Project ↔ Employees (capacity tracking)
 *
 *   GET    /api/projects/[id]/team           — list ProjectTeamMember rows
 *   POST   /api/projects/[id]/team           — assign employee { employeeId, role?, allocatedHoursWeekly?, capacityPercent?, startDate?, endDate? }
 *   PATCH  /api/projects/[id]/team           — update an assignment { id, ...fields }
 *   DELETE /api/projects/[id]/team?id=       — remove an assignment by id
 *
 * Distinct from ProjectMember (which is User-level access). This is the
 * Employee capacity matrix used by the Team tab.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const VALID_ROLES = new Set(['lead', 'senior', 'member', 'support']);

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
      where: { projectId: id },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      include: {
        employee: {
          select: {
            id: true,
            name: true,
            email: true,
            jobTitle: true,
            avatar: true,
            department: { select: { id: true, name: true } },
          },
        },
      },
    });
    return NextResponse.json(rows);
  } catch (err) {
    console.error('[projects/team GET]', err);
    return NextResponse.json(
      { error: 'Failed to load project team' },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;
    const body = (await req.json()) as {
      employeeId: string;
      role?: string;
      allocatedHoursWeekly?: number;
      capacityPercent?: number;
      startDate?: string;
      endDate?: string | null;
      notes?: string;
    };
    if (!body.employeeId) {
      return NextResponse.json(
        { error: 'employeeId is required' },
        { status: 400 }
      );
    }
    const role = body.role ?? 'member';
    if (!VALID_ROLES.has(role)) {
      return NextResponse.json(
        { error: `role must be one of: ${[...VALID_ROLES].join(', ')}` },
        { status: 400 }
      );
    }
    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }
    const employee = await prisma.employee.findUnique({
      where: { id: body.employeeId },
    });
    if (!employee) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }
    const created = await prisma.projectTeamMember.upsert({
      where: {
        projectId_employeeId: { projectId: id, employeeId: body.employeeId },
      },
      create: {
        projectId: id,
        employeeId: body.employeeId,
        role,
        allocatedHoursWeekly: body.allocatedHoursWeekly ?? 0,
        capacityPercent: body.capacityPercent ?? 100,
        startDate: body.startDate ? new Date(body.startDate) : new Date(),
        endDate: body.endDate ? new Date(body.endDate) : null,
        notes: body.notes ?? null,
      },
      update: {
        role,
        allocatedHoursWeekly: body.allocatedHoursWeekly ?? 0,
        capacityPercent: body.capacityPercent ?? 100,
        ...(body.startDate ? { startDate: new Date(body.startDate) } : {}),
        ...(body.endDate !== undefined
          ? { endDate: body.endDate ? new Date(body.endDate) : null }
          : {}),
        notes: body.notes ?? null,
      },
      include: {
        employee: { select: { id: true, name: true, jobTitle: true } },
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error('[projects/team POST]', err);
    return NextResponse.json(
      { error: 'Failed to assign employee' },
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
    const { id: projectId } = await params;
    const body = (await req.json()) as {
      id: string;
      role?: string;
      allocatedHoursWeekly?: number;
      capacityPercent?: number;
      startDate?: string;
      endDate?: string | null;
      notes?: string;
    };
    const existing = await prisma.projectTeamMember.findUnique({
      where: { id: body.id },
    });
    if (!existing || existing.projectId !== projectId) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: Record<string, any> = {};
    if (body.role && VALID_ROLES.has(body.role)) data.role = body.role;
    if (body.allocatedHoursWeekly !== undefined)
      data.allocatedHoursWeekly = body.allocatedHoursWeekly;
    if (body.capacityPercent !== undefined)
      data.capacityPercent = body.capacityPercent;
    if (body.startDate) data.startDate = new Date(body.startDate);
    if (body.endDate !== undefined)
      data.endDate = body.endDate ? new Date(body.endDate) : null;
    if (body.notes !== undefined) data.notes = body.notes;
    const updated = await prisma.projectTeamMember.update({
      where: { id: body.id },
      data,
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error('[projects/team PATCH]', err);
    return NextResponse.json(
      { error: 'Failed to update team member' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id: projectId } = await params;
    const rowId = req.nextUrl.searchParams.get('id');
    if (!rowId) {
      return NextResponse.json(
        { error: 'id query parameter is required' },
        { status: 400 }
      );
    }
    const existing = await prisma.projectTeamMember.findUnique({
      where: { id: rowId },
    });
    if (!existing || existing.projectId !== projectId) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    await prisma.projectTeamMember.delete({ where: { id: rowId } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[projects/team DELETE]', err);
    return NextResponse.json(
      { error: 'Failed to remove team member' },
      { status: 500 }
    );
  }
}
