import { prisma } from '@/lib/prisma';

/**
 * Agent-to-Kanban sync layer.
 *
 * When Paperclip agents (or internal agent tasks) execute, their work is
 * automatically mirrored as KanbanTask records so users can see live progress
 * on the AI Agenten board.
 *
 * Board: "AI Agenten" (projectId=null, standalone board)
 * Columns: Te doen → Bezig → Klaar | Mislukt
 */

const AGENT_BOARD_NAME = 'AI Agenten';

const AGENT_BOARD_COLUMNS = [
  { name: 'Te doen', order: 0 },
  { name: 'Bezig', order: 1 },
  { name: 'Klaar', order: 2 },
  { name: 'Mislukt', order: 3 },
] as const;

export type AgentKanbanColumn = (typeof AGENT_BOARD_COLUMNS)[number]['name'];

/**
 * Find or create the dedicated "AI Agenten" board with standard columns.
 * Idempotent — safe to call multiple times.
 */
async function getOrCreateAgentBoard() {
  let board = await prisma.kanbanBoard.findFirst({
    where: { name: AGENT_BOARD_NAME },
    include: { columns: { orderBy: { order: 'asc' } } },
  });

  if (!board) {
    board = await prisma.kanbanBoard.create({
      data: {
        name: AGENT_BOARD_NAME,
        columns: { create: AGENT_BOARD_COLUMNS.map(c => ({ ...c })) },
      },
      include: { columns: { orderBy: { order: 'asc' } } },
    });
  }

  // Ensure all expected columns exist (board may have been created without them)
  for (const col of AGENT_BOARD_COLUMNS) {
    const exists = board.columns.find(c => c.name === col.name);
    if (!exists) {
      await prisma.kanbanColumn.create({
        data: { name: col.name, order: col.order, boardId: board.id },
      });
    }
  }

  // Re-fetch to include any newly created columns
  return prisma.kanbanBoard.findFirst({
    where: { name: AGENT_BOARD_NAME },
    include: { columns: { orderBy: { order: 'asc' } } },
  }) as Promise<NonNullable<Awaited<ReturnType<typeof prisma.kanbanBoard.findFirst<{ include: { columns: { orderBy: { order: 'asc' } } } }>>>>>;
}

/**
 * Get the column ID for a named column on the agent board.
 */
async function getAgentColumnId(columnName: AgentKanbanColumn): Promise<string> {
  const board = await getOrCreateAgentBoard();
  const col = board.columns.find(c => c.name === columnName);
  if (!col) throw new Error(`Column "${columnName}" not found on agent board`);
  return col.id;
}

/**
 * Create a KanbanTask on the "AI Agenten" board in the "Te doen" column.
 * Returns the new kanbanTaskId.
 *
 * Called automatically by task-tracker.ts when an AgentTask is created.
 */
export async function createAgentKanbanTask(params: {
  title: string;
  agentId: string;
  description?: string;
}): Promise<string> {
  const columnId = await getAgentColumnId('Te doen');

  const maxOrder = await prisma.kanbanTask.aggregate({
    where: { columnId },
    _max: { order: true },
  });

  const task = await prisma.kanbanTask.create({
    data: {
      title: params.title.slice(0, 200),
      description: params.description?.slice(0, 1000) ?? null,
      columnId,
      agentId: params.agentId,
      priority: 'MEDIUM',
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });

  return task.id;
}

/**
 * Move a KanbanTask to a different column on the agent board.
 *
 * Called by task-tracker.ts on startTask (→ Bezig), completeTask (→ Klaar),
 * and failTask (→ Mislukt).
 */
export async function moveAgentKanbanTask(
  kanbanTaskId: string,
  targetColumn: AgentKanbanColumn
): Promise<void> {
  const columnId = await getAgentColumnId(targetColumn);

  const maxOrder = await prisma.kanbanTask.aggregate({
    where: { columnId },
    _max: { order: true },
  });

  await prisma.kanbanTask.update({
    where: { id: kanbanTaskId },
    data: {
      columnId,
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });
}
