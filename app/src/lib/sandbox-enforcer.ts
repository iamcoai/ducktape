/**
 * SOLARIF Sandbox Enforcer
 *
 * Odoo-inspired per-client sandbox enforcement.
 * Every resource-creating API call checks the client's ClientSandboxConfig limits
 * before allowing the operation to proceed.
 *
 * Lazy-init: if no config exists for a user, one is created with defaults.
 */

import { prisma } from '@/lib/prisma';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SandboxCheck {
  allowed: boolean;
  reason?: string;
}

interface SandboxConfig {
  maxAgents: number;
  maxKnowledgeDocs: number;
  maxProjectCount: number;
  allowedTools: string[];
  blockedTools: string[];
  permissionLevel: number;
  customBaseUrl: string | null;
  maxTokenBudgetDaily: number;
}

// ---------------------------------------------------------------------------
// Defaults (match Prisma schema @default values)
// ---------------------------------------------------------------------------

const DEFAULTS = {
  maxAgents: 10,
  maxKnowledgeDocs: 500,
  maxProjectCount: 20,
  allowedTools: '[]',
  blockedTools: '[]',
  permissionLevel: 1,
  customBaseUrl: null,
  maxTokenBudgetDaily: 0,
} as const;

// ---------------------------------------------------------------------------
// Core: get or create sandbox config
// ---------------------------------------------------------------------------

/** Get or create sandbox config for a user (lazy init with defaults). */
export async function getSandboxConfig(userId: string): Promise<SandboxConfig> {
  let config = await prisma.clientSandboxConfig.findUnique({
    where: { userId },
  });

  if (!config) {
    config = await prisma.clientSandboxConfig.create({
      data: {
        userId,
        maxAgents: DEFAULTS.maxAgents,
        maxKnowledgeDocs: DEFAULTS.maxKnowledgeDocs,
        maxProjectCount: DEFAULTS.maxProjectCount,
        allowedTools: DEFAULTS.allowedTools,
        blockedTools: DEFAULTS.blockedTools,
        permissionLevel: DEFAULTS.permissionLevel,
        customBaseUrl: DEFAULTS.customBaseUrl,
        maxTokenBudgetDaily: DEFAULTS.maxTokenBudgetDaily,
      },
    });
  }

  return {
    maxAgents: config.maxAgents,
    maxKnowledgeDocs: config.maxKnowledgeDocs,
    maxProjectCount: config.maxProjectCount,
    allowedTools: parseJsonArray(config.allowedTools),
    blockedTools: parseJsonArray(config.blockedTools),
    permissionLevel: config.permissionLevel,
    customBaseUrl: config.customBaseUrl,
    maxTokenBudgetDaily: config.maxTokenBudgetDaily,
  };
}

// ---------------------------------------------------------------------------
// Resource limit checks
// ---------------------------------------------------------------------------

/** Check if user can create an agent. */
export async function canCreateAgent(userId: string): Promise<SandboxCheck> {
  const config = await getSandboxConfig(userId);
  const count = await prisma.agent.count({ where: { userId } });

  if (count >= config.maxAgents) {
    return {
      allowed: false,
      reason: `Agent limiet bereikt (${count}/${config.maxAgents}). Upgrade je plan om meer agents aan te maken.`,
    };
  }

  return { allowed: true };
}

/** Check if user can create a knowledge document. */
export async function canCreateKnowledgeDoc(userId: string): Promise<SandboxCheck> {
  const config = await getSandboxConfig(userId);
  const count = await prisma.knowledgeFile.count({ where: { type: 'FILE' } });

  if (count >= config.maxKnowledgeDocs) {
    return {
      allowed: false,
      reason: `Kennisbank limiet bereikt (${count}/${config.maxKnowledgeDocs}). Upgrade je plan om meer documenten toe te voegen.`,
    };
  }

  return { allowed: true };
}

/** Check if user can create a project. */
export async function canCreateProject(userId: string): Promise<SandboxCheck> {
  const config = await getSandboxConfig(userId);
  const count = await prisma.project.count({ where: { ownerId: userId } });

  if (count >= config.maxProjectCount) {
    return {
      allowed: false,
      reason: `Project limiet bereikt (${count}/${config.maxProjectCount}). Upgrade je plan om meer projecten aan te maken.`,
    };
  }

  return { allowed: true };
}

// ---------------------------------------------------------------------------
// Tool access check
// ---------------------------------------------------------------------------

/**
 * Check if a specific tool is allowed for this user.
 *
 * Logic:
 * - If allowedTools is non-empty, only those tools are permitted (whitelist).
 * - If allowedTools is empty, everything is allowed EXCEPT blockedTools (blacklist).
 */
export async function canUseTool(userId: string, toolName: string): Promise<SandboxCheck> {
  const config = await getSandboxConfig(userId);

  // Whitelist mode: only explicitly allowed tools
  if (config.allowedTools.length > 0) {
    if (!config.allowedTools.includes(toolName)) {
      return {
        allowed: false,
        reason: `Tool '${toolName}' is niet beschikbaar in je huidige plan.`,
      };
    }
    return { allowed: true };
  }

  // Blacklist mode: everything except blocked tools
  if (config.blockedTools.includes(toolName)) {
    return {
      allowed: false,
      reason: `Tool '${toolName}' is geblokkeerd voor je account.`,
    };
  }

  return { allowed: true };
}

// ---------------------------------------------------------------------------
// Token budget check
// ---------------------------------------------------------------------------

/** Check daily token budget (0 = unlimited). */
export async function checkTokenBudget(userId: string): Promise<SandboxCheck> {
  const config = await getSandboxConfig(userId);

  // 0 means unlimited
  if (config.maxTokenBudgetDaily === 0) {
    return { allowed: true };
  }

  // Sum today's token usage from CostEvent for agents owned by this user
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const userAgents = await prisma.agent.findMany({
    where: { userId },
    select: { id: true },
  });

  if (userAgents.length === 0) {
    return { allowed: true };
  }

  const agentIds = userAgents.map((a) => a.id);

  const result = await prisma.costEvent.aggregate({
    where: {
      agentId: { in: agentIds },
      occurredAt: { gte: startOfDay },
    },
    _sum: {
      inputTokens: true,
      outputTokens: true,
    },
  });

  const totalTokens = (result._sum.inputTokens ?? 0) + (result._sum.outputTokens ?? 0);

  if (totalTokens >= config.maxTokenBudgetDaily) {
    return {
      allowed: false,
      reason: `Dagelijks token budget bereikt (${totalTokens.toLocaleString('nl-NL')}/${config.maxTokenBudgetDaily.toLocaleString('nl-NL')} tokens). Probeer het morgen opnieuw of upgrade je plan.`,
    };
  }

  return { allowed: true };
}

// ---------------------------------------------------------------------------
// Enforcement helpers
// ---------------------------------------------------------------------------

/** Enforce sandbox check — throws if not allowed. Use in route handlers with try/catch. */
export function enforceSandbox(check: SandboxCheck): void {
  if (!check.allowed) {
    const error = new Error(check.reason ?? 'Sandbox limiet bereikt');
    (error as Error & { statusCode: number }).statusCode = 403;
    throw error;
  }
}

/** Log a sandbox violation to the audit trail. */
export async function logSandboxViolation(
  userId: string,
  action: string,
  reason: string
): Promise<void> {
  await prisma.sessionAuditEntry.create({
    data: {
      userId,
      action: 'SANDBOX_VIOLATION',
      summary: `Sandbox violation: ${action} — ${reason}`,
      metadata: JSON.stringify({ attemptedAction: action, reason }),
    },
  });
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function parseJsonArray(json: string): string[] {
  try {
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed)) return parsed;
    return [];
  } catch {
    return [];
  }
}
