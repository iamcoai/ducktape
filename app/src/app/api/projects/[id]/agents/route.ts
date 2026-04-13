/**
 * Project ↔ Agents permanent assignment
 *
 *   GET    /api/projects/[id]/agents              — list agents on this project
 *   POST   /api/projects/[id]/agents              — assign an agent { agentId, role? }
 *   DELETE /api/projects/[id]/agents?agentId=     — unassign
 *
 * Distinct from one-off AgentTask.projectId — this is the *permanent* roster
 * of agents that "live" inside a project. Used by the project detail Agents
 * tab and surfaced to the agent system prompt during execution.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const VALID_ROLES = new Set(['lead', 'executor', 'reviewer', 'observer']);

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
    const links = await prisma.projectAgent.findMany({
      where: { projectId: id },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      include: {
        agent: {
          select: {
            id: true,
            name: true,
            role: true,
            title: true,
            icon: true,
            status: true,
            model: true,
          },
        },
        addedBy: { select: { id: true, name: true, email: true } },
      },
    });
    return NextResponse.json(links);
  } catch (err) {
    console.error('[projects/agents GET]', err);
    return NextResponse.json(
      { error: 'Failed to load project agents' },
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
    const body = (await req.json()) as { agentId: string; role?: string };
    if (!body.agentId) {
      return NextResponse.json(
        { error: 'agentId is required' },
        { status: 400 }
      );
    }
    const role = body.role ?? 'executor';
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
    const agent = await prisma.agent.findUnique({
      where: { id: body.agentId },
    });
    if (!agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }
    const link = await prisma.projectAgent.upsert({
      where: {
        projectId_agentId: { projectId: id, agentId: body.agentId },
      },
      create: {
        projectId: id,
        agentId: body.agentId,
        role,
        addedById: session.user.id,
      },
      update: { role },
      include: {
        agent: {
          select: { id: true, name: true, role: true, title: true, icon: true, status: true },
        },
      },
    });
    return NextResponse.json(link, { status: 201 });
  } catch (err) {
    console.error('[projects/agents POST]', err);
    return NextResponse.json(
      { error: 'Failed to assign agent' },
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
    const { id } = await params;
    const agentId = req.nextUrl.searchParams.get('agentId');
    if (!agentId) {
      return NextResponse.json(
        { error: 'agentId query parameter is required' },
        { status: 400 }
      );
    }
    await prisma.projectAgent
      .delete({
        where: { projectId_agentId: { projectId: id, agentId } },
      })
      .catch(() => null);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[projects/agents DELETE]', err);
    return NextResponse.json(
      { error: 'Failed to unassign agent' },
      { status: 500 }
    );
  }
}
