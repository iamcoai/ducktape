import { prisma } from '@/lib/prisma';
import { streamText } from 'ai';
import { getModelForUser } from '@/lib/provider-routing';
import { queryKnowledgeForAgent } from '@/lib/knowledge-query';
import { createTask, startTask, completeTask, failTask } from '@/lib/task-tracker';

/**
 * Agent dispatch system for chat → agent delegation.
 * Inspired by OpenClaw resolve-route.ts + agent-command.ts + subagent-spawn.ts.
 *
 * The orchestrator uses [DELEGATE:agent-id] tags in its response to trigger
 * specialist agent execution.
 */

const DELEGATE_PATTERN = /\[DELEGATE:([a-z0-9]+)\]\s*([\s\S]*?)(?=\[DELEGATE:|$)/gi;

export interface DelegationMatch {
  agentId: string;
  instruction: string;
}

/**
 * Parse orchestrator response for delegation commands.
 * Format: [DELEGATE:agent-id] instruction text
 */
export function parseDelegations(response: string): DelegationMatch[] {
  const matches: DelegationMatch[] = [];
  let match;

  while ((match = DELEGATE_PATTERN.exec(response)) !== null) {
    matches.push({
      agentId: match[1].trim(),
      instruction: match[2].trim(),
    });
  }

  // Reset regex lastIndex
  DELEGATE_PATTERN.lastIndex = 0;
  return matches;
}

/**
 * Build the orchestrator system prompt with available specialist agents.
 * This tells the orchestrator which agents it can delegate to.
 */
export async function buildOrchestratorContext(
  userId: string
): Promise<string> {
  // Find all agents owned by this user that have a parent (specialists)
  const agents = await prisma.agent.findMany({
    where: { userId },
    select: { id: true, name: true, description: true, parentId: true },
  });

  // Only include agents that are children (specialists)
  const specialists = agents.filter(a => a.parentId);
  if (specialists.length === 0) return '';

  const agentList = specialists
    .map(a => `- **${a.name}** (id: ${a.id}): ${a.description || 'Geen beschrijving'}`)
    .join('\n');

  return `
## Beschikbare Specialist Agents
Je kunt taken delegeren aan specialist agents. Gebruik het format:
[DELEGATE:agent-id] gevolgd door de instructie voor de agent.

De specialist voert de taak uit en het resultaat wordt automatisch aan het gesprek toegevoegd.

${agentList}
`;
}

/**
 * Execute a delegated agent task and return the result.
 * Creates a tracked AgentTask record.
 */
export async function executeDelegatedAgent(params: {
  agentId: string;
  instruction: string;
  userId: string;
  chatSessionId: string;
}): Promise<string> {
  const agent = await prisma.agent.findFirst({
    where: { id: params.agentId, userId: params.userId },
  });

  if (!agent) {
    return `[Agent ${params.agentId} niet gevonden]`;
  }

  // Create task record
  const taskId = await createTask({
    task: params.instruction,
    agentId: agent.id,
    requesterId: params.userId,
    chatSessionId: params.chatSessionId,
    label: `Delegatie: ${agent.name}`,
    input: params.instruction,
  });

  await startTask(taskId);

  try {
    // Build system prompt with knowledge context
    const agentTools = agent.tools ? JSON.parse(agent.tools) : {};
    const hasKnowledge =
      agentTools.knowledgeIds?.length > 0 ||
      agentTools.knowledgeCategories?.length > 0 ||
      agentTools.knowledgeMode === 'auto';

    let systemPrompt = agent.systemPrompt;
    if (hasKnowledge) {
      const results = await queryKnowledgeForAgent(agent.id, params.instruction, {
        limit: 5,
        userId: params.userId,
      });
      if (results.length > 0) {
        const context = results
          .map(r => `--- ${r.source} [${r.category}] ---\n${r.abstract}\n\n${r.content}\n--- End ---`)
          .join('\n\n');
        systemPrompt = `${agent.systemPrompt}\n\n## Bedrijfskennis\n${context}`;
      }
    }

    // Execute agent
    const { model: aiModel } = await getModelForUser(params.userId, agent.model);

    const result = await streamText({
      model: aiModel,
      system: systemPrompt,
      prompt: params.instruction,
      temperature: agent.temperature,
      maxTokens: agent.maxTokens,
    });

    // Collect full response
    let output = '';
    for await (const chunk of result.textStream) {
      output += chunk;
    }

    await completeTask(taskId, output);

    // Update agent status
    await prisma.agent.update({
      where: { id: agent.id },
      data: { status: 'IDLE' },
    });

    return output;
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown error';
    await failTask(taskId, errorMsg);

    await prisma.agent.update({
      where: { id: agent.id },
      data: { status: 'ERROR' },
    });

    return `[Agent ${agent.name} fout: ${errorMsg}]`;
  }
}
