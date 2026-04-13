import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { workspaceUserSelect } from '@/lib/workspace-actor';

function buildProjectPrefix(seed: string) {
  return seed
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .map((part) => part.slice(0, 1).toUpperCase())
    .join('')
    .slice(0, 5) || 'PRJ';
}

async function generateUniquePrefix(seed: string) {
  const base = buildProjectPrefix(seed);
  let prefix = base;
  let counter = 1;

  while (await prisma.project.findUnique({ where: { prefix } })) {
    counter += 1;
    prefix = `${base}${counter}`;
  }

  return prefix;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const lead = await prisma.crmLead.findUnique({
    where: { id },
    include: {
      contact: true,
      projects: {
        select: { id: true, name: true, prefix: true, status: true },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!lead) {
    return NextResponse.json({ error: 'Lead niet gevonden' }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const department =
    (body.departmentId
      ? await prisma.department.findUnique({ where: { id: body.departmentId } })
      : await prisma.department.findFirst({ orderBy: { order: 'asc' } }));

  if (!department) {
    return NextResponse.json({ error: 'Geen afdeling beschikbaar voor projectcreatie' }, { status: 400 });
  }

  const prefix = await generateUniquePrefix(lead.partnerName || lead.contactName || lead.name);
  const projectName =
    body.name ||
    (lead.partnerName
      ? `${lead.partnerName} Implementatie`
      : `${lead.name} Project`);

  const createdProject = await prisma.project.create({
    data: {
      name: projectName,
      description:
        body.description ||
        lead.description ||
        `Aangemaakt vanuit commerciële flow: ${lead.name}`,
      prefix,
      departmentId: department.id,
      ownerId: session.user.id,
      managerId: lead.userId || session.user.id,
      contactId: lead.contactId,
      crmLeadId: lead.id,
      privacyVisibility: 'portal',
      color: '#3B82F6',
      icon: 'Folder',
      tags: lead.tags || '',
      labelTasks: 'Tasks',
      allowTaskDependencies: true,
      allowMilestones: true,
      allowTimesheets: false,
      allowRecurringTasks: false,
      allocatedHours: 0,
    },
  });

  await prisma.kanbanBoard.create({
    data: {
      name: `${prefix} Board`,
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

  await prisma.projectMember.create({
    data: {
      projectId: createdProject.id,
      userId: session.user.id,
      role: 'OWNER',
    },
  });

  if (lead.userId && lead.userId !== session.user.id) {
    await prisma.projectMember.upsert({
      where: { projectId_userId: { projectId: createdProject.id, userId: lead.userId } },
      update: { role: 'MANAGER' },
      create: { projectId: createdProject.id, userId: lead.userId, role: 'MANAGER' },
    });
  }

  const project = await prisma.project.findUnique({
    where: { id: createdProject.id },
    include: {
      department: { select: { name: true, color: true, icon: true } },
      owner: { select: workspaceUserSelect },
      manager: { select: workspaceUserSelect },
      contact: { select: { id: true, name: true, email: true, phone: true, isCompany: true } },
      crmLead: { select: { id: true, name: true, partnerName: true, contactName: true } },
      members: { include: { user: { select: workspaceUserSelect } } },
      milestones: { select: { id: true, isReached: true, deadline: true }, orderBy: { deadline: 'asc' } },
      _count: { select: { members: true, boards: true, milestones: true } },
    },
  });

  return NextResponse.json({ project }, { status: 201 });
}
