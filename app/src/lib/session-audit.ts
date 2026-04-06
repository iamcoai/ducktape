import { prisma } from '@/lib/prisma';

/**
 * Log an audit entry. Call this after significant actions.
 */
export async function logAudit(params: {
  userId: string;
  sessionId?: string;
  agentId?: string;
  action: string;
  entityType?: string;
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await prisma.sessionAuditEntry.create({
      data: {
        userId: params.userId,
        sessionId: params.sessionId || null,
        agentId: params.agentId || null,
        action: params.action,
        entityType: params.entityType || null,
        entityId: params.entityId || null,
        summary: params.summary,
        metadata: params.metadata ? JSON.stringify(params.metadata) : '{}',
      },
    });
  } catch (error) {
    // Audit logging should never break the caller
    console.error('[session-audit] logAudit failed:', error instanceof Error ? error.message : error);
  }
}

/**
 * Get audit trail for a user.
 */
export async function getAuditTrail(
  userId: string,
  options?: {
    limit?: number;
    offset?: number;
    action?: string;
    since?: Date;
  }
): Promise<Array<{
  id: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  summary: string;
  agentId: string | null;
  createdAt: Date;
}>> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: Record<string, any> = { userId };
  if (options?.action) where.action = options.action;
  if (options?.since) where.createdAt = { gte: options.since };

  const entries = await prisma.sessionAuditEntry.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: options?.limit || 50,
    skip: options?.offset || 0,
    select: {
      id: true,
      action: true,
      entityType: true,
      entityId: true,
      summary: true,
      agentId: true,
      createdAt: true,
    },
  });

  return entries;
}

/**
 * Get audit count (for pagination).
 */
export async function getAuditCount(
  userId: string,
  options?: { action?: string; since?: Date }
): Promise<number> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: Record<string, any> = { userId };
  if (options?.action) where.action = options.action;
  if (options?.since) where.createdAt = { gte: options.since };

  return prisma.sessionAuditEntry.count({ where });
}
