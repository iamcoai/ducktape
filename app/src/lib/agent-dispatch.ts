import { prisma } from '@/lib/prisma';
import { getModelForUser } from '@/lib/provider-routing';
import { queryKnowledgeForAgent } from '@/lib/knowledge-query';
import { createTask, startTask, completeTask, failTask } from '@/lib/task-tracker';
import { snapshotMemory } from '@/lib/agent-memory';
import { logAudit } from '@/lib/session-audit';
import { parseAgentToolsMetaJson } from '@/lib/agent-tools-meta';
import { runAutonomousTask } from '@/lib/chat/tool-loop';
import { getAllowedTools } from '@/lib/tools/policy';

/**
 * Agent dispatch system for chat → agent delegation.
 * Inspired by OpenClaw resolve-route.ts + agent-command.ts + subagent-spawn.ts.
 *
 * The orchestrator uses [DELEGATE:agent-id] tags in its response to trigger
 * specialist agent execution.
 */

const DELEGATE_PATTERN = /\[DELEGATE:([a-z0-9]+)\]\s*([\s\S]*?)(?=\[DELEGATE:|$)/gi;

/** Max simultaneous RUNNING agent tasks per user. Based on Paperclip maxConcurrentRuns pattern. */
const MAX_CONCURRENT_AGENTS = 3;

/** Abort agent execution after this many ms to prevent hanging tasks. */
const AGENT_TIMEOUT_MS = 60_000;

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
}): Promise<{ output: string; taskId: string | null; agentId: string | null }> {
  const agent = await prisma.agent.findFirst({
    where: { id: params.agentId, userId: params.userId },
  });

  if (!agent) {
    return { output: `[Agent ${params.agentId} niet gevonden]`, taskId: null, agentId: null };
  }

  // Concurrent execution limit — Paperclip pattern: availableSlots = max(0, maxConcurrentRuns - runningCount)
  const runningCount = await prisma.agentTask.count({
    where: { requesterId: params.userId, status: 'RUNNING' },
  });
  if (runningCount >= MAX_CONCURRENT_AGENTS) {
    return {
      output: `[${agent.name}: te veel taken tegelijk (max ${MAX_CONCURRENT_AGENTS}). Probeer later opnieuw.]`,
      taskId: null,
      agentId: agent.id,
    };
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
    const agentTools = parseAgentToolsMetaJson(agent.tools);
    const hasKnowledge =
      agentTools.knowledgeIds?.length > 0 ||
      agentTools.knowledgeMode === 'auto';

    let systemPrompt = agent.systemPrompt;

    // Inject persistent memory — claw-code memdir pattern (autoMemoryEnabled).
    // snapshotMemory() returns '' when agent has no memories.
    const memoryBlock = await snapshotMemory(agent.id);
    if (memoryBlock) {
      systemPrompt = `${systemPrompt}\n\n${memoryBlock}`;
    }

    if (hasKnowledge) {
      const results = await queryKnowledgeForAgent(agent.id, params.instruction, {
        limit: 5,
        userId: params.userId,
      });
      if (results.length > 0) {
        const context = results
          .map(r => {
            const truncated = r.content.length > 3000
              ? r.content.slice(0, 3000) + '\n[... afgekort]'
              : r.content;
            return `--- ${r.source} [${r.category}] ---\n${r.abstract}\n\n${truncated}\n--- End ---`;
          })
          .join('\n\n');
        systemPrompt = `${systemPrompt}\n\n## Bedrijfskennis\n${context}`;
      }
    }

    // Execute agent with unified tool engine
    const { model: aiModel } = await getModelForUser(params.userId, agent.model);
    const allowedTools = getAllowedTools(agent.tools, 'full');

    const result = await runAutonomousTask({
      model: aiModel,
      system: systemPrompt,
      task: params.instruction,
      allowedTools,
      agentTaskId: taskId,
    });

    const output = result.text;

    await completeTask(taskId, output);

    // Log audit entry for agent execution
    await logAudit({
      userId: params.userId,
      sessionId: params.chatSessionId,
      agentId: agent.id,
      action: 'AGENT_EXECUTE',
      entityType: 'AgentTask',
      entityId: taskId,
      summary: `Agent "${agent.name}" voerde taak uit: ${params.instruction.slice(0, 100)}`,
      metadata: {
        agentName: agent.name,
        model: agent.model,
        outputLength: output.length,
      },
    });

    // Update agent status
    await prisma.agent.update({
      where: { id: agent.id },
      data: { status: 'IDLE' },
    });

    return { output, taskId, agentId: agent.id };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    const errorMsg = isTimeout
      ? `Taak verlopen: agent reageerde niet binnen ${AGENT_TIMEOUT_MS / 1000} seconden`
      : err instanceof Error ? err.message : 'Unknown error';
    await failTask(taskId, errorMsg);

    await prisma.agent.update({
      where: { id: agent.id },
      data: { status: 'ERROR' },
    });

    return { output: `[Agent ${agent.name} fout: ${errorMsg}]`, taskId, agentId: agent.id };
  }
}
