/**
 * Task Sweeper — cleans up stale agent tasks and reconciles agent status.
 *
 * Runs periodically (every 60s) via instrumentation.ts timer.
 * Handles cases where:
 *   - Agent process hangs or crashes mid-execution
 *   - Heartbeat service fails to report task completion/failure
 *   - Server restart leaves tasks in a non-terminal state
 *
 * Ported from proven open-source runtime sweeper pattern.
 */
import { prisma } from '@/lib/prisma';

// Tasks stuck in RUNNING for longer than this are force-failed (2 hours)
const RUNNING_TIMEOUT_MS = 2 * 60 * 60 * 1000;

// Tasks stuck in QUEUED with a checkout lock for longer than this (30 min)
const QUEUED_STALE_MS = 30 * 60 * 1000;

/**
 * Main sweep function — called by the cron timer in instrumentation.ts.
 */
export async function sweepStaleTasks(): Promise<void> {
  try {
    const now = new Date();

    // 1. Fail tasks stuck in RUNNING beyond timeout
    const runningCutoff = new Date(now.getTime() - RUNNING_TIMEOUT_MS);
    const stuckRunning = await prisma.agentTask.findMany({
      where: {
        status: 'RUNNING',
        startedAt: { lt: runningCutoff },
      },
      select: { id: true, agentId: true },
    });

    if (stuckRunning.length > 0) {
      await prisma.agentTask.updateMany({
        where: { id: { in: stuckRunning.map(t => t.id) } },
        data: {
          status: 'FAILED',
          completedAt: now,
          error: 'Task timeout exceeded (2h) — force-failed by sweeper',
        },
      });
      console.log(`[sweeper] Failed ${stuckRunning.length} stuck RUNNING task(s)`);
    }

    // 2. Fail tasks stuck in QUEUED with a checkout lock beyond threshold
    const queuedCutoff = new Date(now.getTime() - QUEUED_STALE_MS);
    const staleQueued = await prisma.agentTask.findMany({
      where: {
        status: 'QUEUED',
        checkoutRunId: { not: null },
        createdAt: { lt: queuedCutoff },
      },
      select: { id: true, agentId: true },
    });

    if (staleQueued.length > 0) {
      await prisma.agentTask.updateMany({
        where: { id: { in: staleQueued.map(t => t.id) } },
        data: {
          status: 'FAILED',
          completedAt: now,
          error: 'Stale queued task — force-failed by sweeper',
        },
      });
      console.log(`[sweeper] Failed ${staleQueued.length} stale QUEUED task(s)`);
    }

    // 3. Reconcile agent status — agents marked RUNNING but with no active tasks → IDLE
    const allFailed = [...stuckRunning, ...staleQueued];
    const affectedAgentIds = [...new Set(allFailed.map(t => t.agentId))];

    for (const agentId of affectedAgentIds) {
      await reconcileAgentStatus(agentId);
    }

    // Also sweep any agents in RUNNING status that have no running tasks at all
    // (catches orphaned status from previous crashes)
    const orphanedAgents = await prisma.agent.findMany({
      where: {
        status: 'RUNNING',
        id: { notIn: affectedAgentIds },
      },
      select: { id: true },
    });
    for (const agent of orphanedAgents) {
      const runningCount = await prisma.agentTask.count({
        where: { agentId: agent.id, status: 'RUNNING' },
      });
      if (runningCount === 0) {
        await prisma.agent.update({
          where: { id: agent.id },
          data: { status: 'IDLE' },
        });
        console.log(`[sweeper] Reconciled orphaned agent ${agent.id} RUNNING → IDLE`);
      }
    }
  } catch (err) {
    console.error('[sweeper] Error during sweep:', err);
  }
}

/**
 * Reconcile a single agent's status based on active task count.
 */
async function reconcileAgentStatus(agentId: string): Promise<void> {
  try {
    const runningCount = await prisma.agentTask.count({
      where: { agentId, status: 'RUNNING' },
    });
    const newStatus = runningCount > 0 ? 'RUNNING' : 'IDLE';
    await prisma.agent.update({
      where: { id: agentId },
      data: { status: newStatus },
    });
  } catch {
    // Agent may have been deleted — not fatal
  }
}
