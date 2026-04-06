import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, AgentCreateSchema } from '@/lib/validate';
import { canCreateAgent, logSandboxViolation } from '@/lib/sandbox-enforcer';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const agents = await prisma.agent.findMany({
      where: { userId: session.user.id },
      include: { children: true },
      orderBy: { createdAt: 'asc' },
    });

    return NextResponse.json(agents);
  } catch (error) {
    console.error('[AGENTS_GET]', error);
    return NextResponse.json(
      { error: 'Failed to fetch agents' },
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

    // Sandbox check: agent limit
    const sandboxCheck = await canCreateAgent(session.user.id);
    if (!sandboxCheck.allowed) {
      await logSandboxViolation(session.user.id, 'AGENT_CREATE', sandboxCheck.reason!);
      return NextResponse.json({ error: sandboxCheck.reason }, { status: 403 });
    }

    const parsed = parseBody(AgentCreateSchema, await req.json());
    if (!parsed.success) return parsed.response;
    const { name, description, systemPrompt, model, parentId, temperature, maxTokens } = parsed.data;

    /* Validate parent belongs to same user if specified */
    if (parentId) {
      const parent = await prisma.agent.findFirst({
        where: { id: parentId, userId: session.user.id },
      });
      if (!parent) {
        return NextResponse.json(
          { error: 'Parent agent not found' },
          { status: 404 }
        );
      }
    }

    const agent = await prisma.agent.create({
      data: {
        name,
        description: description ?? null,
        systemPrompt,
        model: model ?? 'openai/gpt-4o',
        parentId: parentId ?? null,
        temperature: temperature ?? 0.7,
        maxTokens: maxTokens ?? 4096,
        userId: session.user.id,
      },
      include: { children: true },
    });

    return NextResponse.json(agent, { status: 201 });
  } catch (error) {
    console.error('[AGENTS_POST]', error);
    return NextResponse.json(
      { error: 'Failed to create agent' },
      { status: 500 }
    );
  }
}
