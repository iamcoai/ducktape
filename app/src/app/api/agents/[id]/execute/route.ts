import { NextRequest } from 'next/server';
import { streamText } from 'ai';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { checkGuardrails } from '@/lib/openrouter-config';
import { getModelForUser } from '@/lib/provider-routing';
import { queryKnowledgeForAgent } from '@/lib/knowledge-query';
import { hasAccess } from '@/lib/access-control';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { id } = await params;

    const agent = await prisma.agent.findUnique({ where: { id } });

    if (!agent) {
      return new Response('Agent not found', { status: 404 });
    }

    // Allow owner or any user with explicit execute grant (admins always allowed)
    const isOwner = agent.userId === session.user.id;
    if (!isOwner) {
      const allowed = await hasAccess(session.user.id, session.user.role!, 'agent', id, 'execute');
      if (!allowed) {
        return new Response('Forbidden', { status: 403 });
      }
    }

    const body = await req.json();
    const { prompt } = body;

    if (!prompt) {
      return new Response('Prompt is required', { status: 400 });
    }

    // Check guardrails before executing
    const guardrailCheck = await checkGuardrails(session.user.id, agent.model);
    if (!guardrailCheck.allowed) {
      return new Response(JSON.stringify({ error: guardrailCheck.reason }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    /* Mark agent as running */
    await prisma.agent.update({
      where: { id },
      data: { status: 'RUNNING' },
    });

    const { model: aiModel } = await getModelForUser(session.user.id, agent.model);

    // Inject knowledge context into agent system prompt
    const agentTools = agent.tools ? JSON.parse(agent.tools) : {};
    const hasKnowledge =
      agentTools.knowledgeIds?.length > 0 ||
      agentTools.knowledgeCategories?.length > 0 ||
      agentTools.knowledgeMode === 'auto';

    let systemPrompt = agent.systemPrompt;
    if (hasKnowledge) {
      const knowledgeResults = await queryKnowledgeForAgent(agent.id, prompt, {
        limit: 5,
        userId: session.user.id,
      });
      if (knowledgeResults.length > 0) {
        const knowledgeContext = knowledgeResults
          .map(
            r =>
              `--- ${r.source} [${r.category}] ---\n${r.abstract}\n\n${r.content}\n--- End ---`
          )
          .join('\n\n');
        systemPrompt = `${agent.systemPrompt}\n\n## Bedrijfskennis\nGebruik onderstaande documenten als context:\n\n${knowledgeContext}`;
      }
    }

    const startTime = Date.now();
    const result = streamText({
      model: aiModel,
      system: systemPrompt,
      prompt,
      temperature: agent.temperature,
      maxTokens: agent.maxTokens,
      onFinish: async ({ usage }) => {
        const latencyMs = Date.now() - startTime;
        /* Mark agent as idle and log usage */
        await prisma.$transaction([
          prisma.agent.update({
            where: { id },
            data: { status: 'IDLE' },
          }),
          prisma.usageLog.create({
            data: {
              userId: session.user!.id!,
              model: agent.model,
              tokens: (usage?.totalTokens) ?? 0,
              promptTokens: usage?.promptTokens ?? 0,
              completionTokens: usage?.completionTokens ?? 0,
              cost: estimateAgentCost(agent.model, usage?.totalTokens ?? 0),
              endpoint: `/api/agents/${id}/execute`,
              agentId: id,
              latencyMs,
            },
          }),
        ]);
      },
    });

    return result.toTextStreamResponse();
  } catch (error) {
    console.error('[AGENT_EXECUTE]', error);

    /* Attempt to reset agent status on failure */
    try {
      const { id } = await params;
      await prisma.agent.update({
        where: { id },
        data: { status: 'ERROR' },
      });
    } catch {
      /* swallow cleanup error */
    }

    return new Response('Execution failed', { status: 500 });
  }
}

function estimateAgentCost(model: string, tokens: number): number {
  const rates: Record<string, number> = {
    'openai/gpt-4o': 0.000005,
    'openai/gpt-4o-mini': 0.00000015,
    'anthropic/claude-sonnet-4': 0.000003,
    'anthropic/claude-3.5-haiku': 0.0000008,
    'google/gemini-2.0-flash-001': 0.0000001,
    'meta-llama/llama-3.1-70b-instruct': 0.0000009,
  };
  const rate = rates[model] ?? 0.000003;
  return parseFloat((tokens * rate).toFixed(6));
}
