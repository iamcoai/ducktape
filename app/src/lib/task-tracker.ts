import { prisma } from '@/lib/prisma';
import { createNotification } from '@/lib/notifications';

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
  label?: string;
  input?: string;
}): Promise<string> {
  const record = await prisma.agentTask.create({
    data: {
      task: params.task,
      label: params.label || null,
      agentId: params.agentId,
      requesterId: params.requesterId,
      chatSessionId: params.chatSessionId || null,
      kanbanTaskId: params.kanbanTaskId || null,
      input: params.input || null,
      status: 'QUEUED',
      progress: 0,
    },
  });
  return record.id;
}

export async function startTask(taskId: string): Promise<void> {
  await prisma.agentTask.update({
    where: { id: taskId },
    data: { status: 'RUNNING', startedAt: new Date(), progress: 0 },
  });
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

export async function completeTask(
  taskId: string,
  output: string
): Promise<void> {
  const task = await prisma.agentTask.update({
    where: { id: taskId },
    data: {
      status: 'SUCCEEDED',
      output,
      progress: 100,
      completedAt: new Date(),
    },
    include: { agent: { select: { name: true } } },
  });

  const link = await resolveNotificationLink(task.kanbanTaskId);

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

  const link = await resolveNotificationLink(task.kanbanTaskId);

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

export async function getTask(taskId: string) {
  return prisma.agentTask.findUnique({
    where: { id: taskId },
    include: { agent: { select: { name: true } } },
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
