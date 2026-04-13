import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, AgentUpdateSchema } from '@/lib/validate';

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

    const agent = await prisma.agent.findFirst({
      where: { id, userId: session.user.id },
      include: { children: true, parent: true },
    });

    if (!agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    return NextResponse.json(agent);
  } catch (error) {
    console.error('[AGENT_GET]', error);
    return NextResponse.json(
      { error: 'Failed to fetch agent' },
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

    /* Verify ownership */
    const existing = await prisma.agent.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    const parsed = parseBody(AgentUpdateSchema, await req.json());
    if (!parsed.success) return parsed.response;
    const {
      name,
      description,
      systemPrompt,
      model,
      temperature,
      maxTokens,
      tools,
      status,
      role,
      title,
      icon,
      capabilities,
      reportsTo,
      adapterType,
      adapterConfig,
      heartbeatEnabled,
      pauseReason,
    } = parsed.data;

    if (reportsTo) {
      const manager = await prisma.agent.findFirst({
        where: { id: reportsTo, userId: session.user.id },
      });
      if (!manager) {
        return NextResponse.json({ error: 'Rapporterende assistent niet gevonden' }, { status: 404 });
      }
    }

    const agent = await prisma.agent.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(systemPrompt !== undefined && { systemPrompt }),
        ...(model !== undefined && { model }),
        ...(temperature !== undefined && { temperature }),
        ...(maxTokens !== undefined && { maxTokens }),
        ...(tools !== undefined && { tools }),
        ...(status !== undefined && { status }),
        ...(role !== undefined && { role: role || 'general' }),
        ...(title !== undefined && { title }),
        ...(icon !== undefined && { icon }),
        ...(capabilities !== undefined && { capabilities }),
        ...(reportsTo !== undefined && {
          reportsToAgent: reportsTo ? { connect: { id: reportsTo } } : { disconnect: true },
        }),
        ...(adapterType !== undefined && { adapterType: adapterType || 'process' }),
        ...(adapterConfig !== undefined && { adapterConfig: adapterConfig ? JSON.stringify(adapterConfig) : null }),
        ...(heartbeatEnabled !== undefined && { heartbeatEnabled, pausedAt: heartbeatEnabled ? null : new Date() }),
        ...(pauseReason !== undefined && { pauseReason }),
      },
      include: { children: true, parent: true },
    });

    return NextResponse.json(agent);
  } catch (error) {
    console.error('[AGENT_PATCH]', error);
    return NextResponse.json(
      { error: 'Failed to update agent' },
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

    /* Verify ownership */
    const existing = await prisma.agent.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    /* Re-parent children to this agent's parent before deleting */
    await prisma.agent.updateMany({
      where: { parentId: id },
      data: { parentId: existing.parentId },
    });

    await prisma.agent.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[AGENT_DELETE]', error);
    return NextResponse.json(
      { error: 'Failed to delete agent' },
      { status: 500 }
    );
  }
}
