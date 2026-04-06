import { prisma } from '@/lib/prisma';

// Gemma4 sweet spot: <20K tokens total context, so max 3000 chars per doc
const MAX_CONTENT_PER_DOC = 3000;

/**
 * Create a checkpoint before an agent modifies an entity.
 * Call this BEFORE the modification happens.
 * Based on Paperclip's agent_config_revisions pattern.
 */
export async function createCheckpoint(params: {
  agentTaskId?: string;
  agentId: string;
  userId: string;
  sessionId?: string;
  action: string;
  entityType: string;
  entityId: string;
  beforeState: unknown;
  afterState: unknown;
}): Promise<string> {
  try {
    const checkpoint = await prisma.agentCheckpoint.create({
      data: {
        agentTaskId: params.agentTaskId || null,
        agentId: params.agentId,
        userId: params.userId,
        sessionId: params.sessionId || '',
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        beforeState: JSON.stringify(params.beforeState),
        afterState: JSON.stringify(params.afterState),
      },
    });
    return checkpoint.id;
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Failed to create checkpoint: ${msg}`);
  }
}

/**
 * Rollback a checkpoint — restore the entity to its before state.
 */
export async function rollbackCheckpoint(
  checkpointId: string,
  userId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const checkpoint = await prisma.agentCheckpoint.findUnique({
      where: { id: checkpointId },
    });

    if (!checkpoint) {
      return { success: false, error: 'Checkpoint niet gevonden' };
    }

    if (checkpoint.rolledBack) {
      return { success: false, error: 'Checkpoint is al teruggedraaid' };
    }

    const beforeState = JSON.parse(checkpoint.beforeState);

    switch (checkpoint.entityType) {
      case 'KnowledgeFile': {
        await prisma.knowledgeFile.update({
          where: { id: checkpoint.entityId },
          data: {
            content: beforeState.content ?? undefined,
            name: beforeState.name ?? undefined,
            tags: beforeState.tags ?? undefined,
          },
        });
        break;
      }
      case 'Agent': {
        await prisma.agent.update({
          where: { id: checkpoint.entityId },
          data: {
            systemPrompt: beforeState.systemPrompt ?? undefined,
            model: beforeState.model ?? undefined,
            tools: beforeState.tools ?? undefined,
            temperature: beforeState.temperature ?? undefined,
          },
        });
        break;
      }
      case 'KanbanTask': {
        await prisma.kanbanTask.update({
          where: { id: checkpoint.entityId },
          data: {
            title: beforeState.title ?? undefined,
            description: beforeState.description ?? undefined,
            columnId: beforeState.columnId ?? undefined,
          },
        });
        break;
      }
      case 'Project': {
        await prisma.project.update({
          where: { id: checkpoint.entityId },
          data: {
            name: beforeState.name ?? undefined,
            description: beforeState.description ?? undefined,
          },
        });
        break;
      }
      default:
        return { success: false, error: `Onbekend entityType: ${checkpoint.entityType}` };
    }

    await prisma.agentCheckpoint.update({
      where: { id: checkpointId },
      data: {
        rolledBack: true,
        rolledBackAt: new Date(),
        rolledBackByUserId: userId,
      },
    });

    return { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: `Rollback mislukt: ${msg}` };
  }
}

/**
 * List checkpoints for a user, newest first.
 */
export async function listCheckpoints(
  userId: string,
  options?: { limit?: number; entityType?: string }
): Promise<Array<{
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  rolledBack: boolean;
  createdAt: Date;
}>> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: Record<string, any> = { userId };
  if (options?.entityType) where.entityType = options.entityType;

  const checkpoints = await prisma.agentCheckpoint.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: options?.limit || 50,
    include: { agent: { select: { name: true } } },
  });

  return checkpoints.map((cp) => ({
    id: cp.id,
    action: cp.action,
    entityType: cp.entityType,
    entityId: cp.entityId,
    summary: `${cp.agent.name}: ${cp.action} op ${cp.entityType} (${cp.entityId.slice(0, 8)})`,
    rolledBack: cp.rolledBack,
    createdAt: cp.createdAt,
  }));
}

/**
 * Truncate document content for Gemma4-friendly context injection.
 * Sweet spot is <20K tokens total, so max 3000 chars per doc.
 */
export function truncateForContext(content: string, maxChars: number = MAX_CONTENT_PER_DOC): string {
  if (content.length <= maxChars) return content;
  return content.slice(0, maxChars) + '\n\n[... document afgekort, ' + (content.length - maxChars) + ' tekens weggelaten]';
}
