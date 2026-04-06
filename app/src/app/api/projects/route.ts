import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { canCreateProject, logSandboxViolation } from '@/lib/sandbox-enforcer';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const departmentId = searchParams.get('departmentId');
  const status = searchParams.get('status');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: Record<string, any> = {};
  if (departmentId) where.departmentId = departmentId;
  if (status) where.status = status;

  const projects = await prisma.project.findMany({
    where,
    include: {
      department: { select: { name: true, color: true, icon: true } },
      owner: { select: { name: true, email: true } },
      _count: { select: { members: true, boards: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json(projects);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const { name, description, prefix, departmentId, color, icon, startDate, endDate } = body;

  if (!name || !prefix || !departmentId) {
    return NextResponse.json(
      { error: 'name, prefix, and departmentId are required' },
      { status: 400 }
    );
  }

  // Sandbox check: project limit
  const sandboxCheck = await canCreateProject(session.user.id);
  if (!sandboxCheck.allowed) {
    await logSandboxViolation(session.user.id, 'PROJECT_CREATE', sandboxCheck.reason!);
    return NextResponse.json({ error: sandboxCheck.reason }, { status: 403 });
  }

  const project = await prisma.project.create({
    data: {
      name,
      description: description || null,
      prefix: prefix.toUpperCase(),
      departmentId,
      ownerId: session.user.id,
      color: color || '#3B82F6',
      icon: icon || 'Folder',
      startDate: startDate ? new Date(startDate) : null,
      endDate: endDate ? new Date(endDate) : null,
    },
  });

  // Create default board with 5 columns
  await prisma.kanbanBoard.create({
    data: {
      name: `${prefix.toUpperCase()} Board`,
      projectId: project.id,
      columns: {
        create: [
          { name: 'Backlog', order: 0 },
          { name: 'Todo', order: 1 },
          { name: 'In Progress', order: 2 },
          { name: 'Review', order: 3 },
          { name: 'Done', order: 4 },
        ],
      },
    },
  });

  // Add creator as project owner
  await prisma.projectMember.create({
    data: {
      projectId: project.id,
      userId: session.user.id,
      role: 'OWNER',
    },
  });

  return NextResponse.json(project, { status: 201 });
}
