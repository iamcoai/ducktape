import { prisma } from '@/lib/prisma';
import { generateText } from 'ai';
import { queryKnowledgeForAgent } from '@/lib/knowledge-query';
import { getModelForUser } from '@/lib/provider-routing';
import { nextCronTickFromExpression } from '@/lib/cron';

/**
 * Build the WHY chain for a task's goalId.
 * Reference: Paperclip heartbeat.ts — agents see full goal ancestry context.
 * Traverses parentId chain from task goal up to root, returns markdown string.
 */
async function buildGoalAncestryContext(goalId: string): Promise<string> {
  const ancestors: { title: string; level: string; description: string | null }[] = [];
  let currentId: string | null = goalId;

  while (currentId) {
    const found: { id: string; title: string; level: string; description: string | null; parentId: string | null } | null =
      await prisma.goal.findUnique({
        where: { id: currentId },
        select: { id: true, title: true, level: true, description: true, parentId: true },
      });
    if (!found) break;
    ancestors.unshift({ title: found.title, level: found.level, description: found.description });
    currentId = found.parentId;
  }

  if (ancestors.length === 0) return '';

  const chain = ancestors
    .map((g) => `- **[${g.level.toUpperCase()}]** ${g.title}${g.description ? `: ${g.description}` : ''}`)
    .join('\n');
  return `\n\n## Waarom doe je dit? (Doelhiërarchie)\n${chain}`;
}

/**
 * Heartbeat service for autonomous agent execution.
 * Reference: paperclip-reference/server/src/services/heartbeat.ts
 *
 * Key patterns taken from reference:
 * - tickTimers(): loop agents, check (now - baseline) >= intervalSec
 * - Atomic task checkout via transaction (prevents double-execution)
 * - Budget enforcement: pause agent when spentMonthlyCents >= budgetMonthlyCents
 * - CostEvent logging after each execution
 */

const COST_RATES: Record<string, number> = {
  'openai/gpt-4o': 0.000005,
  'openai/gpt-4o-mini': 0.00000015,
  'anthropic/claude-sonnet-4': 0.000003,
  'anthropic/claude-3.5-haiku': 0.0000008,
  'google/gemini-2.0-flash-001': 0.0000001,
  'meta-llama/llama-3.1-70b-instruct': 0.0000009,
};

function estimateCostCents(model: string, inputTokens: number, outputTokens: number): number {
  const rate = COST_RATES[model] ?? 0.000003;
  return Math.round((inputTokens + outputTokens) * rate * 100);
}

/**
 * checkAndTriggerHeartbeats() — Scans all heartbeat-enabled agents and triggers
 * those that are due. Called every 60s by the instrumentation.ts cron.
 *
 * Reference: heartbeat.ts :: tickTimers()
 */
export async function checkAndTriggerHeartbeats(): Promise<{
  checked: number;
  enqueued: number;
  skipped: number;
}> {
  const now = new Date();
  let checked = 0;
  let enqueued = 0;
  let skipped = 0;

  const allAgents = await prisma.agent.findMany({
    where: { heartbeatEnabled: true },
  });

  for (const agent of allAgents) {
    // Reference: if (agent.status === "paused" || ...) continue;
    if (agent.status === 'PAUSED') { skipped++; continue; }

    // Budget check — reference: budgets.getInvocationBlock()
    if (agent.budgetMonthlyCents > 0 && agent.spentMonthlyCents >= agent.budgetMonthlyCents) {
      skipped++;
      continue;
    }

    checked++;

    // Reference: const baseline = new Date(agent.lastHeartbeatAt ?? agent.createdAt).getTime();
    const baseline = new Date(agent.lastHeartbeatAt ?? agent.createdAt).getTime();
    const elapsedMs = now.getTime() - baseline;

    if (elapsedMs < agent.heartbeatIntervalSec * 1000) { skipped++; continue; }

    try {
      await _enqueueHeartbeatRun(agent.id, 'routine');
      enqueued++;
    } catch (err) {
      console.error(`[HEARTBEAT] Failed to enqueue agent ${agent.id}:`, err);
      skipped++;
    }
  }

  return { checked, enqueued, skipped };
}

/**
 * executeHeartbeat(agentId) — Manual trigger for a single agent heartbeat.
 * Validates agent state, creates a HeartbeatRun, and starts execution.
 */
export async function executeHeartbeat(agentId: string): Promise<{
  runId: string;
  status: 'ran' | 'skipped' | 'failed';
  reason?: string;
}> {
  const agent = await prisma.agent.findUnique({ where: { id: agentId } });
  if (!agent) return { runId: '', status: 'failed', reason: 'Agent not found' };
  if (agent.status === 'PAUSED') return { runId: '', status: 'skipped', reason: 'Agent is paused' };
  if (agent.budgetMonthlyCents > 0 && agent.spentMonthlyCents >= agent.budgetMonthlyCents) {
    return { runId: '', status: 'skipped', reason: 'Budget limit reached' };
  }

  const runId = await _enqueueHeartbeatRun(agentId, 'on_demand');
  return { runId, status: 'ran' };
}

/**
 * getHeartbeatStatus(agentId) — Returns current heartbeat state and next scheduled run.
 */
export async function getHeartbeatStatus(agentId: string) {
  const [agent, latestRun] = await Promise.all([
    prisma.agent.findUnique({
      where: { id: agentId },
      select: {
        id: true,
        name: true,
        status: true,
        heartbeatEnabled: true,
        heartbeatIntervalSec: true,
        lastHeartbeatAt: true,
        budgetMonthlyCents: true,
        spentMonthlyCents: true,
        pauseReason: true,
      },
    }),
    prisma.heartbeatRun.findFirst({
      where: { agentId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        status: true,
        invocationSource: true,
        startedAt: true,
        finishedAt: true,
        costCents: true,
        error: true,
      },
    }),
  ]);

  if (!agent) return null;

  const now = new Date();
  const baseline = new Date(agent.lastHeartbeatAt ?? now).getTime();
  const nextHeartbeatAt = new Date(baseline + agent.heartbeatIntervalSec * 1000);

  return {
    agent,
    latestRun,
    nextHeartbeatAt,
    isDue: now >= nextHeartbeatAt,
    budgetUsedPercent:
      agent.budgetMonthlyCents > 0
        ? Math.round((agent.spentMonthlyCents / agent.budgetMonthlyCents) * 100)
        : 0,
  };
}

/**
 * checkAndTickRoutines() — Scans RoutineTriggers that are due (nextRunAt <= now),
 * creates an AgentTask for each, advances nextRunAt, and wakes the agent heartbeat.
 *
 * Reference: paperclip-reference/server/src/services/routines.ts :: tickCronTriggers()
 *
 * Concurrency policies:
 *   coalesce_if_active — skip if agent already has a RUNNING/QUEUED task from this routine
 *   skip_missed        — create one task regardless of how many ticks were missed
 */
export async function checkAndTickRoutines(): Promise<{
  checked: number;
  enqueued: number;
  skipped: number;
}> {
  const now = new Date();
  let checked = 0;
  let enqueued = 0;
  let skipped = 0;

  // Find all enabled cron triggers that are due
  const dueTriggers = await prisma.routineTrigger.findMany({
    where: {
      kind: 'cron',
      enabled: true,
      nextRunAt: { lte: now },
      cronExpression: { not: null },
    },
    include: {
      routine: true,
    },
  });

  for (const trigger of dueTriggers) {
    const routine = trigger.routine;
    if (!routine || routine.status !== 'active') { skipped++; continue; }

    checked++;

    // Check concurrencyPolicy — reference: skip or coalesce if an active task exists
    if (routine.concurrencyPolicy === 'coalesce_if_active' || routine.concurrencyPolicy === 'skip_if_active') {
      const activeTask = await prisma.agentTask.findFirst({
        where: {
          agentId: routine.assigneeAgentId,
          originKind: 'routine',
          status: { in: ['QUEUED', 'RUNNING'] },
          label: `routine:${routine.id}`,
        },
      });
      if (activeTask) { skipped++; continue; }
    }

    // Budget check — reference: routines.ts checks agent budget before creating task
    const agent = await prisma.agent.findUnique({
      where: { id: routine.assigneeAgentId },
      select: { id: true, status: true, budgetMonthlyCents: true, spentMonthlyCents: true, userId: true },
    });
    if (!agent || agent.status === 'PAUSED') { skipped++; continue; }
    if (agent.budgetMonthlyCents > 0 && agent.spentMonthlyCents >= agent.budgetMonthlyCents) {
      skipped++;
      continue;
    }

    try {
      // Calculate next run time BEFORE creating the task (avoid re-triggering same slot)
      const nextRun = trigger.cronExpression
        ? nextCronTickFromExpression(trigger.cronExpression, now)
        : null;

      // Create AgentTask atomically alongside trigger/routine timestamp updates
      await prisma.$transaction([
        prisma.agentTask.create({
          data: {
            agentId: routine.assigneeAgentId,
            requesterId: agent.userId,
            task: routine.title,
            label: `routine:${routine.id}`,
            status: 'QUEUED',
            input: routine.description ?? routine.title,
            originKind: 'routine',
            goalId: routine.goalId ?? undefined,
          },
        }),
        prisma.routineTrigger.update({
          where: { id: trigger.id },
          data: {
            lastFiredAt: now,
            nextRunAt: nextRun,
            lastResult: 'success',
          },
        }),
        prisma.routine.update({
          where: { id: routine.id },
          data: {
            lastTriggeredAt: now,
            lastEnqueuedAt: now,
          },
        }),
      ]);

      // Wake the agent's heartbeat so it picks up the new task
      await _enqueueHeartbeatRun(routine.assigneeAgentId, 'routine');

      enqueued++;
    } catch (err) {
      console.error(`[ROUTINES] Failed to tick routine ${routine.id}:`, err);
      skipped++;
    }
  }

  return { checked, enqueued, skipped };
}

// ---------------------------------------------------------------------------
// Internal
// ---------------------------------------------------------------------------

async function _enqueueHeartbeatRun(
  agentId: string,
  source: 'routine' | 'on_demand' | 'assignment'
): Promise<string> {
  const run = await prisma.heartbeatRun.create({
    data: { agentId, invocationSource: source, triggerDetail: 'system', status: 'queued' },
  });

  // Fire-and-forget: don't block the caller
  _executeHeartbeatRun(agentId, run.id).catch((err) =>
    console.error(`[HEARTBEAT] Run ${run.id} unhandled error:`, err)
  );

  return run.id;
}

/**
 * Core execution — reference: heartbeat.ts claimQueuedRun() + main execution path.
 *
 * Steps:
 * 1. Mark run as running
 * 2. Atomic task checkout (transaction prevents race conditions)
 * 3. Execute with generateText + knowledge context
 * 4. Log CostEvent, update lastHeartbeatAt, update spentMonthlyCents
 * 5. Budget enforcement: pause agent if over limit
 */
async function _executeHeartbeatRun(agentId: string, runId: string): Promise<void> {
  await prisma.heartbeatRun.update({
    where: { id: runId },
    data: { status: 'running', startedAt: new Date() },
  });

  try {
    const agent = await prisma.agent.findUnique({ where: { id: agentId } });
    if (!agent) throw new Error('Agent not found');

    // Reference: atomic checkout inside a DB transaction — prevents double execution
    const task = await prisma.$transaction(async (tx) => {
      const queued = await tx.agentTask.findFirst({
        where: { agentId, status: 'QUEUED', checkoutRunId: null },
        orderBy: { createdAt: 'asc' },
      });
      if (!queued) return null;

      return tx.agentTask.update({
        where: { id: queued.id },
        data: {
          status: 'RUNNING',
          startedAt: new Date(),
          checkoutRunId: runId,
          executionLockedAt: new Date(),
          executionAgentKey: agent.name.toLowerCase().replace(/\s+/g, '_'),
          originKind: 'heartbeat',
        },
      });
    });

    // No tasks queued — mark last heartbeat and close run
    if (!task) {
      await prisma.$transaction([
        prisma.agent.update({ where: { id: agentId }, data: { lastHeartbeatAt: new Date() } }),
        prisma.heartbeatRun.update({ where: { id: runId }, data: { status: 'done', finishedAt: new Date() } }),
      ]);
      return;
    }

    // Build system prompt with knowledge context (same pattern as execute route)
    const agentTools = agent.tools ? JSON.parse(agent.tools) : {};
    const hasKnowledge =
      agentTools.knowledgeIds?.length > 0 ||
      agentTools.knowledgeCategories?.length > 0 ||
      agentTools.knowledgeMode === 'auto';

    let systemPrompt = agent.systemPrompt;
    if (hasKnowledge) {
      const docs = await queryKnowledgeForAgent(agent.id, task.task, { limit: 5, userId: agent.userId });
      if (docs.length > 0) {
        const ctx = docs
          .map(r => `--- ${r.source} [${r.category}] ---\n${r.abstract}\n\n${r.content}\n--- End ---`)
          .join('\n\n');
        systemPrompt = `${agent.systemPrompt}\n\n## Bedrijfskennis\nGebruik onderstaande documenten als context:\n\n${ctx}`;
      }
    }

    // Reference: Paperclip heartbeat.ts — inject goal ancestry so agent knows WHY it's running
    if (task.goalId) {
      const goalContext = await buildGoalAncestryContext(task.goalId);
      if (goalContext) systemPrompt += goalContext;
    }

    const { model: aiModel } = await getModelForUser(agent.userId, agent.model);

    const aiResult = await generateText({
      model: aiModel,
      system: systemPrompt,
      prompt: task.input || task.task,
      temperature: agent.temperature,
      maxTokens: agent.maxTokens,
    });

    const inputTokens = aiResult.usage?.promptTokens ?? 0;
    const outputTokens = aiResult.usage?.completionTokens ?? 0;
    const costCents = estimateCostCents(agent.model, inputTokens, outputTokens);

    // Persist results atomically
    await prisma.$transaction([
      prisma.agentTask.update({
        where: { id: task.id },
        data: { status: 'SUCCEEDED', output: aiResult.text, progress: 100, completedAt: new Date() },
      }),
      prisma.agent.update({
        where: { id: agentId },
        data: { lastHeartbeatAt: new Date(), spentMonthlyCents: { increment: costCents } },
      }),
      prisma.costEvent.create({
        data: {
          agentId,
          agentTaskId: task.id,
          provider: agent.model.split('/')[0] || 'unknown',
          model: agent.model,
          inputTokens,
          outputTokens,
          costCents,
        },
      }),
      prisma.heartbeatRun.update({
        where: { id: runId },
        data: { status: 'done', finishedAt: new Date(), promptTokens: inputTokens, completionTokens: outputTokens, costCents },
      }),
    ]);

    // Reference: Paperclip budgets.ts — pause agent + create approval request when over budget
    const updated = await prisma.agent.findUnique({
      where: { id: agentId },
      select: { budgetMonthlyCents: true, spentMonthlyCents: true, name: true },
    });
    if (updated && updated.budgetMonthlyCents > 0 && updated.spentMonthlyCents >= updated.budgetMonthlyCents) {
      await prisma.agent.update({
        where: { id: agentId },
        data: { status: 'PAUSED', pauseReason: 'Budget limit reached', pausedAt: new Date() },
      });

      // Auto-create an approval request so admin can review the budget overage.
      // Reference: paperclip-reference/server/src/services/budgets.ts — type: "budget_override_required"
      const existingPending = await prisma.approval.findFirst({
        where: { requestedByAgentId: agentId, type: 'budget_override_required', status: 'PENDING' },
      });
      if (!existingPending) {
        await prisma.approval.create({
          data: {
            type: 'budget_override_required',
            requestedByAgentId: agentId,
            status: 'PENDING',
            payload: JSON.stringify({
              agentId,
              agentName: updated.name,
              budgetMonthlyCents: updated.budgetMonthlyCents,
              spentMonthlyCents: updated.spentMonthlyCents,
            }),
          },
        });
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[HEARTBEAT] Run ${runId} failed:`, msg);

    await Promise.allSettled([
      prisma.heartbeatRun.update({
        where: { id: runId },
        data: { status: 'failed', finishedAt: new Date(), error: msg.slice(0, 1000) },
      }),
      prisma.agent.update({ where: { id: agentId }, data: { lastHeartbeatAt: new Date() } }),
      prisma.agentTask.updateMany({
        where: { checkoutRunId: runId, status: 'RUNNING' },
        data: { status: 'FAILED', error: msg.slice(0, 500), completedAt: new Date() },
      }),
    ]);

    throw err;
  }
}
