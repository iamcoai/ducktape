import { prisma } from '@/lib/prisma';
import { createNotification } from '@/lib/notifications';
import { createAgentKanbanTask, moveAgentKanbanTask } from '@/lib/agent-kanban-sync';

/**
 * Task lifecycle tracker for agent executions.
 * Inspired by OpenClaw task-registry.ts + OpenViking task_tracker.py.
 *
 * Status flow: QUEUED → RUNNING → SUCCEEDED | FAILED | CANCELLED
 */

/**
 * Resolve the best notification link for a completed/failed task.
 * For kanban tasks: links to the project board. Fallback: /agents.
 */
async function resolveNotificationLink(kanbanTaskId: string | null): Promise<string> {
  if (!kanbanTaskId) return '/agents';
  try {
    const kanbanTask = await prisma.kanbanTask.findUnique({
      where: { id: kanbanTaskId },
      include: { column: { include: { board: { select: { projectId: true } } } } },
    });
    const projectId = kanbanTask?.column?.board?.projectId;
    if (projectId) return `/projects/${projectId}/board`;
  } catch {
    // fallback
  }
  return '/agents';
}

export async function createTask(params: {
  task: string;
  agentId: string;
  requesterId: string;
  chatSessionId?: string;
  kanbanTaskId?: string;
  goalId?: string;
  label?: string;
  input?: string;
}): Promise<string> {
  // R2: Task queue coalescing — prevent duplicate pending tasks for same (agent, kanbanTask)
  // Pattern: Multica server/pkg/db/queries/agent.sql HasPendingTaskForIssue
  if (params.kanbanTaskId) {
    const existing = await prisma.agentTask.findFirst({
      where: {
        agentId: params.agentId,
        kanbanTaskId: params.kanbanTaskId,
        status: { in: ['QUEUED', 'RUNNING'] },
      },
      select: { id: true },
    });
    if (existing) {
      console.log(`[task-tracker] Coalesced: pending task already exists for agent=${params.agentId} kanban=${params.kanbanTaskId}`);
      return existing.id;
    }
  }

  // Auto-create a KanbanTask on the AI Agenten board so the user can see
  // agent work appear on the Kanban board in real-time.
  let kanbanTaskId = params.kanbanTaskId || null;
  if (!kanbanTaskId) {
    try {
      kanbanTaskId = await createAgentKanbanTask({
        title: params.label || params.task.slice(0, 100),
        agentId: params.agentId,
        description: params.input?.slice(0, 500),
      });
    } catch {
      // Non-critical — don't block task creation if kanban sync fails
    }
  }

  const record = await prisma.agentTask.create({
    data: {
      task: params.task,
      label: params.label || null,
      description: params.input?.slice(0, 2000) || null,
      issueStatus: 'todo',
      assigneeAgentId: params.agentId,
      agentId: params.agentId,
      requesterId: params.requesterId,
      chatSessionId: params.chatSessionId || null,
      kanbanTaskId,
      goalId: params.goalId || null,
      input: params.input || null,
      status: 'QUEUED',
      progress: 0,
    },
  });
  return record.id;
}

export async function startTask(taskId: string): Promise<void> {
  const task = await prisma.agentTask.update({
    where: { id: taskId },
    data: { status: 'RUNNING', startedAt: new Date(), progress: 0 },
  });

  if (task.kanbanTaskId) {
    await moveAgentKanbanTask(task.kanbanTaskId, 'Bezig').catch(() => {});
  }

  await prisma.agentActivityLog.create({
    data: { agentId: task.agentId, agentTaskId: taskId, action: 'task_start' },
  }).catch(() => {});
}

export async function updateProgress(
  taskId: string,
  progress: number,
  summary?: string
): Promise<void> {
  await prisma.agentTask.update({
    where: { id: taskId },
    data: {
      progress: Math.min(100, Math.max(0, progress)),
      ...(summary ? { label: summary } : {}),
    },
  });
}

// R4: Max output length — prevent unbounded growth
const MAX_TASK_OUTPUT = 8192;

export async function completeTask(
  taskId: string,
  output: string
): Promise<void> {
  const task = await prisma.agentTask.update({
    where: { id: taskId },
    data: {
      status: 'SUCCEEDED',
      output: output.slice(0, MAX_TASK_OUTPUT),
      progress: 100,
      completedAt: new Date(),
    },
    include: { agent: { select: { name: true } } },
  });

  if (task.kanbanTaskId) {
    await moveAgentKanbanTask(task.kanbanTaskId, 'Klaar').catch(() => {});
  }

  const link = await resolveNotificationLink(task.kanbanTaskId);

  await prisma.agentActivityLog.create({
    data: { agentId: task.agentId, agentTaskId: taskId, action: 'task_complete' },
  }).catch(() => {});

  await createNotification({
    type: 'TASK_COMPLETED',
    userId: task.requesterId,
    title: `${task.agent.name} heeft de taak afgerond`,
    body: task.label || task.task.slice(0, 100),
    link,
  }).catch(() => {});
}

export async function failTask(
  taskId: string,
  error: string
): Promise<void> {
  const task = await prisma.agentTask.update({
    where: { id: taskId },
    data: {
      status: 'FAILED',
      error,
      completedAt: new Date(),
    },
    include: { agent: { select: { name: true } } },
  });

  if (task.kanbanTaskId) {
    await moveAgentKanbanTask(task.kanbanTaskId, 'Mislukt').catch(() => {});
  }

  const link = await resolveNotificationLink(task.kanbanTaskId);

  await prisma.agentActivityLog.create({
    data: { agentId: task.agentId, agentTaskId: taskId, action: 'task_fail', details: JSON.stringify({ error: error.slice(0, 200) }) },
  }).catch(() => {});

  await createNotification({
    type: 'TASK_FAILED',
    userId: task.requesterId,
    title: `${task.agent.name} kon de taak niet voltooien`,
    body: error.slice(0, 200),
    link,
  }).catch(() => {});
}

export async function cancelTask(taskId: string): Promise<void> {
  await prisma.agentTask.update({
    where: { id: taskId },
    data: {
      status: 'CANCELLED',
      completedAt: new Date(),
    },
  });
}

/**
 * Log that an agent queried knowledge docs for a task.
 * Called by knowledge-query.ts after a successful query.
 */
export async function logKnowledgeQuery(params: {
  agentId: string;
  agentTaskId?: string;
  fileIds: string[];
  query: string;
}): Promise<void> {
  if (params.fileIds.length === 0) return;
  await prisma.agentActivityLog.create({
    data: {
      agentId: params.agentId,
      agentTaskId: params.agentTaskId || null,
      action: 'knowledge_query',
      entityType: 'knowledge_file',
      details: JSON.stringify({ fileIds: params.fileIds, query: params.query.slice(0, 200), count: params.fileIds.length }),
    },
  }).catch(() => {});
}

export async function getTask(taskId: string) {
  return prisma.agentTask.findUnique({
    where: { id: taskId },
    include: {
      agent: { select: { id: true, name: true } },
      goal: { select: { id: true, title: true, status: true, level: true } },
      checkoutRun: {
        select: {
          id: true,
          status: true,
          createdAt: true,
          startedAt: true,
          finishedAt: true,
        },
      },
    },
  });
}

export async function listTasks(filters: {
  agentId?: string;
  requesterId?: string;
  status?: string;
  kanbanTaskId?: string;
  limit?: number;
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: Record<string, any> = {};
  if (filters.agentId) where.agentId = filters.agentId;
  if (filters.requesterId) where.requesterId = filters.requesterId;
  if (filters.status) where.status = filters.status;
  if (filters.kanbanTaskId) where.kanbanTaskId = filters.kanbanTaskId;

  return prisma.agentTask.findMany({
    where,
    include: { agent: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
    take: filters.limit || 50,
  });
}
