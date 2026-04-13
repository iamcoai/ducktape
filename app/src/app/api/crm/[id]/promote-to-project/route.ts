/**
 * POST /api/crm/[id]/promote-to-project
 *
 * Convert a CrmLead into a Project. Body:
 *   { name?, prefix?, departmentId, managerId?, projectId? }
 *
 * If `projectId` is provided we *attach* the lead to an existing project.
 * Otherwise we create a fresh Project pre-filled with the lead's contact +
 * lead reference, then return the new project id.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id: leadId } = await params;
    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      prefix?: string;
      departmentId?: string;
      managerId?: string | null;
      projectId?: string;
    };

    const lead = await prisma.crmLead.findUnique({
      where: { id: leadId },
      include: { contact: true },
    });
    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    // Attach to existing project
    if (body.projectId) {
      const project = await prisma.project.findUnique({
        where: { id: body.projectId },
      });
      if (!project) {
        return NextResponse.json(
          { error: 'Target project not found' },
          { status: 404 }
        );
      }
      const updated = await prisma.project.update({
        where: { id: body.projectId },
        data: {
          crmLeadId: lead.id,
          contactId: lead.contactId ?? project.contactId,
        },
      });
      return NextResponse.json({ ok: true, project: updated, mode: 'attached' });
    }

    // Create a new project
    const departmentId = body.departmentId;
    if (!departmentId) {
      return NextResponse.json(
        { error: 'departmentId is required when creating a new project' },
        { status: 400 }
      );
    }
    const projectName = body.name ?? lead.name ?? `Project van ${lead.contact?.name ?? 'lead'}`;
    const projectPrefix = (body.prefix ?? deriveDefaultPrefix(projectName)).toUpperCase();

    // Ensure prefix uniqueness
    const existing = await prisma.project.findUnique({
      where: { prefix: projectPrefix },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Project prefix "${projectPrefix}" is already in use` },
        { status: 409 }
      );
    }

    const project = await prisma.project.create({
      data: {
        name: projectName,
        prefix: projectPrefix,
        departmentId,
        ownerId: session.user.id,
        managerId: body.managerId ?? session.user.id,
        contactId: lead.contactId,
        crmLeadId: lead.id,
        description: lead.description ?? null,
      },
    });

    // Auto-create default kanban board with 5 columns (matches /api/projects POST)
    const board = await prisma.kanbanBoard.create({
      data: {
        name: 'Hoofdbord',
        projectId: project.id,
      },
    });
    const defaultColumns = [
      { name: 'Backlog', order: 0, color: '#9CA3AF' },
      { name: 'Te doen', order: 1, color: '#3B82F6' },
      { name: 'Bezig', order: 2, color: '#F59E0B' },
      { name: 'Review', order: 3, color: '#A855F7' },
      { name: 'Klaar', order: 4, color: '#10B981' },
    ];
    await prisma.kanbanColumn.createMany({
      data: defaultColumns.map((c) => ({ ...c, boardId: board.id })),
    });

    // Mark lead as won by jumping to a "Won" stage if it exists
    const wonStage = await prisma.crmStage
      .findFirst({ where: { name: { contains: 'Won' } } })
      .catch(() => null);
    if (wonStage) {
      await prisma.crmLead
        .update({
          where: { id: leadId },
          data: { stageId: wonStage.id, active: false },
        })
        .catch(() => null);
    }

    return NextResponse.json(
      { ok: true, project, mode: 'created' },
      { status: 201 }
    );
  } catch (err) {
    console.error('[crm/promote-to-project]', err);
    return NextResponse.json(
      { error: 'Failed to promote lead' },
      { status: 500 }
    );
  }
}

function deriveDefaultPrefix(name: string): string {
  const tokens = name
    .split(/\s+/)
    .map((t) => t.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);
  if (tokens.length === 0) return 'PRJ';
  if (tokens.length === 1) return tokens[0].slice(0, 4).toUpperCase();
  return tokens
    .slice(0, 4)
    .map((t) => t[0])
    .join('')
    .toUpperCase();
}
