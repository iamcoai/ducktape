import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { canCreateProject, logSandboxViolation } from '@/lib/sandbox-enforcer';
import { workspaceUserSelect } from '@/lib/workspace-actor';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const departmentId = searchParams.get('departmentId');
  const status = searchParams.get('status');
  const search = searchParams.get('search');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: Record<string, any> = {};
  if (departmentId) where.departmentId = departmentId;
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { description: { contains: search } },
      { prefix: { contains: search } },
    ];
  }

  const projects = await prisma.project.findMany({
    where,
    include: {
      department: { select: { name: true, color: true, icon: true } },
      owner: { select: workspaceUserSelect },
      manager: { select: workspaceUserSelect },
      contact: { select: { id: true, name: true, email: true, phone: true, isCompany: true } },
      crmLead: { select: { id: true, name: true, partnerName: true, contactName: true } },
      members: {
        include: {
          user: {
            select: workspaceUserSelect,
          },
        },
      },
      milestones: {
        select: { id: true, isReached: true, deadline: true },
        orderBy: { deadline: 'asc' },
      },
      _count: { select: { members: true, boards: true, milestones: true } },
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
  const {
    name,
    description,
    prefix,
    departmentId,
    color,
    icon,
    startDate,
    endDate,
    managerId,
      contactId,
      crmLeadId,
      privacyVisibility,
    allowTaskDependencies,
    allowMilestones,
    allowTimesheets,
    allowRecurringTasks,
    allocatedHours,
    tags,
    labelTasks,
  } = body;

  if (!name || !prefix || !departmentId) {
    return NextResponse.json(
      { error: 'name, prefix, and departmentId are required' },
      { status: 400 }
    );
  }

  if (managerId) {
    const manager = await prisma.user.findUnique({ where: { id: managerId } });
    if (!manager) {
      return NextResponse.json({ error: 'Projectmanager niet gevonden' }, { status: 404 });
    }
  }

  if (contactId) {
    const contact = await prisma.contact.findUnique({ where: { id: contactId } });
    if (!contact) {
      return NextResponse.json({ error: 'Klant niet gevonden' }, { status: 404 });
    }
  }

  if (crmLeadId) {
    const lead = await prisma.crmLead.findUnique({ where: { id: crmLeadId } });
    if (!lead) {
      return NextResponse.json({ error: 'Commerciële oorsprong niet gevonden' }, { status: 404 });
    }
  }

  // Sandbox check: project limit
  const sandboxCheck = await canCreateProject(session.user.id);
  if (!sandboxCheck.allowed) {
    await logSandboxViolation(session.user.id, 'PROJECT_CREATE', sandboxCheck.reason!);
    return NextResponse.json({ error: sandboxCheck.reason }, { status: 403 });
  }

  const createdProject = await prisma.project.create({
    data: {
      name,
      description: description || null,
      prefix: prefix.toUpperCase(),
      departmentId,
      ownerId: session.user.id,
      managerId: managerId || session.user.id,
      contactId: contactId || null,
      crmLeadId: crmLeadId || null,
      privacyVisibility: privacyVisibility || 'portal',
      color: color || '#3B82F6',
      icon: icon || 'Folder',
      tags: tags || '',
      labelTasks: labelTasks || 'Tasks',
      allowTaskDependencies: Boolean(allowTaskDependencies),
      allowMilestones: Boolean(allowMilestones),
      allowTimesheets: Boolean(allowTimesheets),
      allowRecurringTasks: Boolean(allowRecurringTasks),
      allocatedHours: Number(allocatedHours || 0),
      startDate: startDate ? new Date(startDate) : null,
      endDate: endDate ? new Date(endDate) : null,
    },
  });

  // Create default board with 5 columns
  await prisma.kanbanBoard.create({
    data: {
      name: `${prefix.toUpperCase()} Board`,
      projectId: createdProject.id,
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
      projectId: createdProject.id,
      userId: session.user.id,
      role: 'OWNER',
    },
  });

  const project = await prisma.project.findUnique({
    where: { id: createdProject.id },
    include: {
      department: { select: { name: true, color: true, icon: true } },
      owner: { select: workspaceUserSelect },
      manager: { select: workspaceUserSelect },
      contact: { select: { id: true, name: true, email: true, phone: true, isCompany: true } },
      crmLead: { select: { id: true, name: true, partnerName: true, contactName: true } },
      members: {
        include: {
          user: {
            select: workspaceUserSelect,
          },
        },
      },
      milestones: {
        select: { id: true, isReached: true, deadline: true },
        orderBy: { deadline: 'asc' },
      },
      _count: { select: { members: true, boards: true, milestones: true } },
    },
  });

  return NextResponse.json(project, { status: 201 });
}
