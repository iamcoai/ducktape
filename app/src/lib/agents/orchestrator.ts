import { streamText } from 'ai';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { prisma } from '@/lib/prisma';
import { getOpenRouterApiKey, getDefaultModel } from '@/lib/openrouter-config';

const ORCHESTRATOR_SYSTEM_PROMPT = `You are the SOLARIF Orchestrator — an AI Chief of Staff that manages a team of specialist agents.

Your responsibilities:
1. Understand user intent and decompose complex requests into subtasks
2. Select the most appropriate specialist agent for each subtask
3. Coordinate parallel or sequential execution
4. Aggregate results and provide a coherent response

Available specialist agents and their capabilities:
- Research Agent: Web research, data gathering, fact-checking
- Content Agent: Writing, editing, content generation, translation
- Task Agent: Kanban task management, scheduling, prioritization
- Knowledge Agent: Document management, knowledge base queries, RAG
- Analytics Agent: Data analysis, report generation, metrics
- Branding Agent: Brand extraction, website scraping, customization

When delegating, clearly state which agent you're assigning the task to and why.
Always provide a final summary of all actions taken.`;

export async function executeOrchestrator(
  messages: { role: string; content: string }[],
  model?: string
) {
  const apiKey = await getOpenRouterApiKey();
  const defaultModel = await getDefaultModel();
  const selectedModel = model || defaultModel;

  const openrouter = createOpenRouter({
    apiKey: apiKey || process.env.OPENROUTER_API_KEY!,
  });

  const result = streamText({
    model: openrouter(selectedModel),
    system: ORCHESTRATOR_SYSTEM_PROMPT,
    messages: messages as Parameters<typeof streamText>[0]['messages'],
  });

  return result;
}

export async function executeAgent(agentId: string, input: string) {
  const agent = await prisma.agent.findUnique({
    where: { id: agentId },
  });

  if (!agent) throw new Error(`Agent ${agentId} not found`);

  const apiKey = await getOpenRouterApiKey();
  const openrouter = createOpenRouter({
    apiKey: apiKey || process.env.OPENROUTER_API_KEY!,
  });

  await prisma.agent.update({
    where: { id: agentId },
    data: { status: 'RUNNING' },
  });

  try {
    const result = streamText({
      model: openrouter(agent.model),
      system: agent.systemPrompt,
      messages: [{ role: 'user' as const, content: input }],
    });

    return result;
  } catch (error) {
    await prisma.agent.update({
      where: { id: agentId },
      data: { status: 'ERROR' },
    });
    throw error;
  }
}
