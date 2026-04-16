import { prisma } from '@/lib/prisma';

export type NativePaperclipAgent = {
  id: string;
  companyId: string | null;
  name: string;
  role: string;
  title: string | null;
  icon: string | null;
  status: string;
  reportsTo: string | null;
  capabilities: string | null;
  adapterType: string;
  budgetMonthlyCents: number;
  spentMonthlyCents: number;
  heartbeatEnabled: boolean;
  heartbeatIntervalSec: number;
  lastHeartbeatAt: string | null;
  pauseReason: string | null;
  pausedAt: string | null;
  createdAt: string;
  updatedAt: string;
  workspaceAgent: {
    id: string;
    userId: string;
    user: {
      id: string;
      email: string;
      name: string | null;
      avatar: string | null;
      role: string;
    };
  } | null;
};

function toIso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

export async function resolveNativePaperclipCompany() {
  const envCompanyId = process.env.PAPERCLIP_COMPANY_ID?.trim() ?? '';
  if (envCompanyId) {
    const existing = await prisma.company.findUnique({
      where: { id: envCompanyId },
    });
    if (existing) return existing;
  }

  const first = await prisma.company.findFirst({
    orderBy: { createdAt: 'asc' },
  });
  if (first) return first;

  return prisma.company.create({
    data: {
      name: 'COCREATORS',
      description: 'Native orchestration company',
      issuePrefix: 'SOL',
    },
  });
}

export async function listNativePaperclipAgents(): Promise<NativePaperclipAgent[]> {
  const company = await resolveNativePaperclipCompany();
  const agents = await prisma.agent.findMany({
    where: {
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          avatar: true,
          role: true,
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  return agents.map((agent) => ({
    id: agent.id,
    companyId: agent.companyId,
    name: agent.name,
    role: agent.role,
    title: agent.title,
    icon: agent.icon,
    status: agent.status.toLowerCase(),
    reportsTo: agent.reportsTo,
    capabilities: agent.capabilities,
    adapterType: agent.adapterType,
    budgetMonthlyCents: agent.budgetMonthlyCents,
    spentMonthlyCents: agent.spentMonthlyCents,
    heartbeatEnabled: agent.heartbeatEnabled,
    heartbeatIntervalSec: agent.heartbeatIntervalSec,
    lastHeartbeatAt: toIso(agent.lastHeartbeatAt),
    pauseReason: agent.pauseReason,
    pausedAt: toIso(agent.pausedAt),
    createdAt: agent.createdAt.toISOString(),
    updatedAt: agent.updatedAt.toISOString(),
    workspaceAgent: agent.user ? {
      id: agent.id,
      userId: agent.userId,
      user: {
        id: agent.user.id,
        email: agent.user.email,
        name: agent.user.name,
        avatar: agent.user.avatar,
        role: agent.user.role,
      },
    } : null,
  }));
}

function normalizeGoalLevel(value: string | null | undefined): 'company' | 'team' | 'agent' | 'task' {
  const lower = (value ?? '').toLowerCase();
  if (lower === 'company') return 'company';
  if (lower === 'team' || lower === 'department') return 'team';
  if (lower === 'agent') return 'agent';
  return 'task';
}

function normalizeGoalStatus(value: string | null | undefined): 'planned' | 'active' | 'achieved' | 'cancelled' {
  const lower = (value ?? '').toLowerCase();
  if (lower === 'active') return 'active';
  if (lower === 'completed' || lower === 'achieved') return 'achieved';
  if (lower === 'cancelled') return 'cancelled';
  return 'planned';
}

function goalStatusToDb(value: string | null | undefined): string {
  const normalized = normalizeGoalStatus(value);
  if (normalized === 'achieved') return 'completed';
  return normalized;
}

function parseJsonObject(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

function normalizeApprovalStatus(value: string | null | undefined): 'pending' | 'revision_requested' | 'approved' | 'rejected' | 'cancelled' {
  const lower = (value ?? '').toLowerCase();
  if (lower === 'approved') return 'approved';
  if (lower === 'rejected') return 'rejected';
  if (lower === 'revision_requested') return 'revision_requested';
  if (lower === 'cancelled') return 'cancelled';
  return 'pending';
}

type NativeGoal = {
  id: string;
  title: string;
  description: string | null;
  level: 'company' | 'team' | 'agent' | 'task';
  status: 'planned' | 'active' | 'achieved' | 'cancelled';
  parentId: string | null;
  ownerAgentId: string | null;
  createdAt: string;
  updatedAt: string;
};

type NativeApproval = {
  id: string;
  type: 'hire_agent' | 'approve_ceo_strategy' | 'budget_override_required';
  requestedByAgentId: string | null;
  requestedByUserId: string | null;
  status: 'pending' | 'revision_requested' | 'approved' | 'rejected' | 'cancelled';
  payload: Record<string, unknown> | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type NativeApprovalComment = {
  id: string;
  approvalId: string;
  authorAgentId: string | null;
  authorUserId: string | null;
  body: string;
  createdAt: string;
  updatedAt: string;
};

type NativeBudgetIncident = {
  id: string;
  policyId: string;
  scopeType: string;
  scopeId: string;
  scopeName: string;
  metric: string;
  windowKind: string;
  windowStart: string;
  windowEnd: string;
  thresholdType: string;
  amountLimit: number;
  amountObserved: number;
  status: string;
  approvalId: string | null;
  approvalStatus: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

function normalizeApprovalType(value: string | null | undefined): NativeApproval['type'] {
  const lower = (value ?? '').toLowerCase();
  if (lower === 'hire_agent') return 'hire_agent';
  if (lower === 'budget_override_required') return 'budget_override_required';
  return 'approve_ceo_strategy';
}

function currentUtcMonthWindow(now = new Date()) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const start = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month + 1, 1, 0, 0, 0, 0));
  return { start, end };
}

async function resolveBudgetIncidentScopeName(scopeType: string, scopeId: string) {
  if (scopeType === 'agent') {
    const agent = await prisma.agent.findUnique({
      where: { id: scopeId },
      select: { name: true },
    });
    return agent?.name ?? scopeId;
  }

  if (scopeType === 'project') {
    const project = await prisma.project.findUnique({
      where: { id: scopeId },
      select: { name: true },
    });
    return project?.name ?? scopeId;
  }

  const company = await prisma.company.findUnique({
    where: { id: scopeId },
    select: { name: true },
  });
  return company?.name ?? scopeId;
}

export async function getNativePaperclipStats() {
  const company = await resolveNativePaperclipCompany();
  const [agents, approvals] = await Promise.all([
    prisma.agent.findMany({
      where: {
        OR: [
          { companyId: company.id },
          { companyId: null },
        ],
      },
      select: { status: true },
    }),
    prisma.approval.findMany({
      where: {
        OR: [
          { companyId: company.id },
          { companyId: null },
        ],
        status: { in: ['PENDING', 'pending', 'revision_requested', 'REVISION_REQUESTED'] },
      },
      select: { id: true },
    }),
  ]);

  return {
    available: true,
    runningAgents: agents.filter((agent) => agent.status.toLowerCase() === 'running').length,
    pendingApprovals: approvals.length,
    totalAgents: agents.length,
    companyId: company.id,
  };
}

export async function listNativeGoals(): Promise<NativeGoal[]> {
  const company = await resolveNativePaperclipCompany();
  const goals = await prisma.goal.findMany({
    where: {
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
    orderBy: { createdAt: 'asc' },
  });

  return goals.map((goal) => ({
    id: goal.id,
    title: goal.title,
    description: goal.description,
    level: normalizeGoalLevel(goal.level),
    status: normalizeGoalStatus(goal.status),
    parentId: goal.parentId,
    ownerAgentId: goal.ownerAgentId,
    createdAt: goal.createdAt.toISOString(),
    updatedAt: goal.updatedAt.toISOString(),
  }));
}

export async function getNativeGoal(id: string) {
  const company = await resolveNativePaperclipCompany();
  const goal = await prisma.goal.findFirst({
    where: {
      id,
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
  });
  if (!goal) return null;

  const allGoals = await listNativeGoals();
  const goalMap = new Map(allGoals.map((entry) => [entry.id, entry]));
  const ancestors: NativeGoal[] = [];
  let cursor = goal.parentId ? goalMap.get(goal.parentId) : undefined;
  while (cursor) {
    ancestors.unshift(cursor);
    cursor = cursor.parentId ? goalMap.get(cursor.parentId) : undefined;
  }

  return {
    id: goal.id,
    title: goal.title,
    description: goal.description,
    level: normalizeGoalLevel(goal.level),
    status: normalizeGoalStatus(goal.status),
    parentId: goal.parentId,
    ownerAgentId: goal.ownerAgentId,
    createdAt: goal.createdAt.toISOString(),
    updatedAt: goal.updatedAt.toISOString(),
    ancestors,
  };
}

export async function createNativeGoal(input: {
  title: string;
  description?: string | null;
  level?: string | null;
  status?: string | null;
  parentId?: string | null;
  ownerAgentId?: string | null;
}) {
  const company = await resolveNativePaperclipCompany();
  const goal = await prisma.goal.create({
    data: {
      companyId: company.id,
      title: input.title,
      description: input.description ?? null,
      level: normalizeGoalLevel(input.level),
      status: goalStatusToDb(input.status),
      parentId: input.parentId ?? null,
      ownerAgentId: input.ownerAgentId ?? null,
    },
  });
  return getNativeGoal(goal.id);
}

export async function updateNativeGoal(id: string, input: {
  title?: string | null;
  description?: string | null;
  level?: string | null;
  status?: string | null;
  parentId?: string | null;
  ownerAgentId?: string | null;
}) {
  const company = await resolveNativePaperclipCompany();
  const existing = await prisma.goal.findFirst({
    where: {
      id,
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
  });
  if (!existing) return null;

  await prisma.goal.update({
    where: { id },
    data: {
      ...(input.title !== undefined && { title: input.title || existing.title }),
      ...(input.description !== undefined && { description: input.description }),
      ...(input.level !== undefined && { level: normalizeGoalLevel(input.level) }),
      ...(input.status !== undefined && { status: goalStatusToDb(input.status) }),
      ...(input.parentId !== undefined && { parentId: input.parentId }),
      ...(input.ownerAgentId !== undefined && { ownerAgentId: input.ownerAgentId }),
    },
  });

  return getNativeGoal(id);
}

export async function deleteNativeGoal(id: string) {
  const company = await resolveNativePaperclipCompany();
  const goals = await prisma.goal.findMany({
    where: {
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
    select: { id: true, parentId: true },
  });
  const childrenByParent = new Map<string, string[]>();
  for (const goal of goals) {
    if (!goal.parentId) continue;
    const list = childrenByParent.get(goal.parentId) ?? [];
    list.push(goal.id);
    childrenByParent.set(goal.parentId, list);
  }

  const toDelete = new Set<string>();
  const stack = [id];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (toDelete.has(current)) continue;
    toDelete.add(current);
    for (const childId of childrenByParent.get(current) ?? []) stack.push(childId);
  }

  await prisma.goal.deleteMany({
    where: { id: { in: Array.from(toDelete) } },
  });
}

export async function listNativeApprovals(status?: string | null): Promise<NativeApproval[]> {
  const company = await resolveNativePaperclipCompany();
  const approvals = await prisma.approval.findMany({
    where: {
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
    orderBy: { createdAt: 'desc' },
  });

  const normalizedStatus = status ? status.toLowerCase() : null;

  return approvals
    .map((approval) => ({
    id: approval.id,
    type: normalizeApprovalType(approval.type),
    requestedByAgentId: approval.requestedByAgentId,
    requestedByUserId: null,
    status: normalizeApprovalStatus(approval.status),
    payload: parseJsonObject(approval.payload),
    decisionNote: approval.decisionNote,
    decidedAt: toIso(approval.decidedAt),
    createdAt: approval.createdAt.toISOString(),
    updatedAt: approval.updatedAt.toISOString(),
    }))
    .filter((approval) => !normalizedStatus || approval.status === normalizedStatus);
}

export async function getNativeApproval(id: string) {
  const approvals = await listNativeApprovals();
  return approvals.find((approval) => approval.id === id) ?? null;
}

export async function createNativeApproval(input: {
  type: string;
  requestedByAgentId?: string | null;
  payload?: Record<string, unknown> | null;
}) {
  const company = await resolveNativePaperclipCompany();
  const approval = await prisma.approval.create({
    data: {
      companyId: company.id,
      type: input.type,
      requestedByAgentId: input.requestedByAgentId ?? null,
      status: 'PENDING',
      payload: JSON.stringify(input.payload ?? {}),
    },
  });
  return getNativeApproval(approval.id);
}

export async function approveNativeApproval(id: string, input: {
  decisionNote?: string | null;
  decidedByUserId?: string | null;
}) {
  const company = await resolveNativePaperclipCompany();
  const existing = await prisma.approval.findFirst({
    where: {
      id,
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
  });
  if (!existing) return null;

  const payload = parseJsonObject(existing.payload);

  await prisma.approval.update({
    where: { id },
    data: {
      status: 'APPROVED',
      decisionNote: input.decisionNote ?? null,
      decidedByUserId: input.decidedByUserId ?? null,
      decidedAt: new Date(),
    },
  });

  await prisma.budgetIncident.updateMany({
    where: {
      approvalId: id,
      status: 'open',
    },
    data: {
      status: 'resolved',
      resolvedAt: new Date(),
    },
  });

  // ── Execute approved Co-CEO / team chat actions ──
  const rawType = (existing.type ?? '').toLowerCase();

  if (rawType === 'create_task') {
    try {
      const board = await prisma.kanbanBoard.findFirst({ orderBy: { createdAt: 'asc' } });
      if (board) {
        const firstColumn = await prisma.kanbanColumn.findFirst({ where: { boardId: board.id }, orderBy: { order: 'asc' } });
        if (firstColumn) {
          await prisma.kanbanTask.create({
            data: {
              title: typeof payload?.title === 'string' ? payload.title : 'Nieuwe taak',
              description: typeof payload?.description === 'string' ? payload.description : '',
              columnId: firstColumn.id,
              order: 0,
              priority: typeof payload?.priority === 'string' ? payload.priority : 'MEDIUM',
            },
          });
          console.log(`[approval] Executed create_task: "${payload?.title}"`);
        }
      }
    } catch (e) {
      console.error('[approval] Failed to execute create_task:', e);
    }
  }

  if (rawType === 'agent_dispatch') {
    const agentTaskId = typeof payload?.agentTaskId === 'string' ? payload.agentTaskId : null;
    if (agentTaskId) {
      try {
        await prisma.agentTask.update({
          where: { id: agentTaskId },
          data: { status: 'RUNNING', startedAt: new Date() },
        });
        console.log(`[approval] Executed agent_dispatch: task ${agentTaskId} → RUNNING`);
      } catch (e) {
        console.error('[approval] Failed to execute agent_dispatch:', e);
      }
    }
  }

  if (rawType === 'create_project') {
    try {
      // Find default department or first available
      const dept = await prisma.department.findFirst({ orderBy: { createdAt: 'asc' } });
      if (dept && input.decidedByUserId) {
        const projName = typeof payload?.name === 'string' ? payload.name : 'Nieuw project';
        const prefix = projName.replace(/[^A-Z]/gi, '').slice(0, 4).toUpperCase() || 'PROJ';
        // Ensure unique prefix
        const existingPrefix = await prisma.project.findUnique({ where: { prefix } });
        const finalPrefix = existingPrefix ? `${prefix}${Date.now() % 1000}` : prefix;
        const project = await prisma.project.create({
          data: {
            name: projName,
            description: typeof payload?.description === 'string' ? payload.description : '',
            status: 'ACTIVE',
            prefix: finalPrefix,
            departmentId: dept.id,
            ownerId: input.decidedByUserId,
          },
        });
        // Create a default kanban board for the project
        await prisma.kanbanBoard.create({
          data: {
            name: 'Board',
            projectId: project.id,
            columns: {
              create: [
                { name: 'Te doen', order: 0 },
                { name: 'Bezig', order: 1 },
                { name: 'Klaar', order: 2 },
              ],
            },
          },
        });
        console.log(`[approval] Executed create_project: "${projName}" → ${project.id}`);
      }
    } catch (e) {
      console.error('[approval] Failed to execute create_project:', e);
    }
  }

  if (rawType === 'create_lead') {
    try {
      // Find default stage
      const stage = await prisma.crmStage.findFirst({ orderBy: { sequence: 'asc' } });
      if (stage && input.decidedByUserId) {
        await prisma.crmLead.create({
          data: {
            name: typeof payload?.name === 'string' ? payload.name : 'Nieuwe lead',
            partnerName: typeof payload?.contactName === 'string' ? payload.contactName : '',
            expectedRevenue: typeof payload?.expectedRevenue === 'number' ? payload.expectedRevenue : 0,
            stageId: stage.id,
            userId: input.decidedByUserId,
          },
        });
        console.log(`[approval] Executed create_lead: "${payload?.name}"`);
      }
    } catch (e) {
      console.error('[approval] Failed to execute create_lead:', e);
    }
  }

  // ── Existing approval type handlers ──

  if (normalizeApprovalType(existing.type) === 'budget_override_required') {
    const agentId = typeof payload?.agentId === 'string' ? payload.agentId : existing.requestedByAgentId;
    if (agentId) {
      const agent = await prisma.agent.findUnique({
        where: { id: agentId },
        select: { budgetMonthlyCents: true, spentMonthlyCents: true },
      });
      if (agent) {
        await prisma.agent.update({
          where: { id: agentId },
          data: {
            status: 'IDLE',
            pauseReason: null,
            pausedAt: null,
            budgetMonthlyCents: Math.max(agent.budgetMonthlyCents, agent.spentMonthlyCents),
          },
        });
      }
    }
  }

  if (normalizeApprovalType(existing.type) === 'hire_agent') {
    const agentId = typeof payload?.agentId === 'string' ? payload.agentId : existing.requestedByAgentId;
    if (agentId) {
      await prisma.agent.update({
        where: { id: agentId },
        data: {
          status: 'IDLE',
          pauseReason: null,
          pausedAt: null,
          heartbeatEnabled: true,
        },
      }).catch(() => {});
    }
  }

  return getNativeApproval(id);
}

export async function rejectNativeApproval(id: string, input: {
  decisionNote?: string | null;
  decidedByUserId?: string | null;
}) {
  const company = await resolveNativePaperclipCompany();
  const existing = await prisma.approval.findFirst({
    where: {
      id,
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
  });
  if (!existing) return null;

  const payload = parseJsonObject(existing.payload);

  await prisma.approval.update({
    where: { id },
    data: {
      status: 'REJECTED',
      decisionNote: input.decisionNote ?? null,
      decidedByUserId: input.decidedByUserId ?? null,
      decidedAt: new Date(),
    },
  });

  await prisma.budgetIncident.updateMany({
    where: {
      approvalId: id,
      status: 'open',
    },
    data: {
      status: 'resolved',
      resolvedAt: new Date(),
    },
  });

  if (normalizeApprovalType(existing.type) === 'hire_agent') {
    const agentId = typeof payload?.agentId === 'string' ? payload.agentId : existing.requestedByAgentId;
    if (agentId) {
      await prisma.agent.update({
        where: { id: agentId },
        data: {
          status: 'PAUSED',
          heartbeatEnabled: false,
          pauseReason: input.decisionNote ?? 'Aanvraag afgewezen',
          pausedAt: new Date(),
        },
      }).catch(() => {});
    }
  }

  return getNativeApproval(id);
}

export async function requestNativeApprovalRevision(id: string, input: {
  decisionNote?: string | null;
  decidedByUserId?: string | null;
}) {
  const company = await resolveNativePaperclipCompany();
  const existing = await prisma.approval.findFirst({
    where: {
      id,
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
  });
  if (!existing) return null;
  if (normalizeApprovalStatus(existing.status) !== 'pending') {
    throw new Error('Only pending approvals can request revision');
  }

  await prisma.approval.update({
    where: { id },
    data: {
      status: 'REVISION_REQUESTED',
      decisionNote: input.decisionNote ?? null,
      decidedByUserId: input.decidedByUserId ?? null,
      decidedAt: new Date(),
    },
  });

  return getNativeApproval(id);
}

export async function resubmitNativeApproval(id: string, input: {
  payload?: Record<string, unknown> | null;
}) {
  const company = await resolveNativePaperclipCompany();
  const existing = await prisma.approval.findFirst({
    where: {
      id,
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
  });
  if (!existing) return null;
  if (normalizeApprovalStatus(existing.status) !== 'revision_requested') {
    throw new Error('Only revision requested approvals can be resubmitted');
  }

  await prisma.approval.update({
    where: { id },
    data: {
      status: 'PENDING',
      payload: JSON.stringify(input.payload ?? parseJsonObject(existing.payload) ?? {}),
      decisionNote: null,
      decidedByUserId: null,
      decidedAt: null,
    },
  });

  return getNativeApproval(id);
}

export async function listNativeApprovalComments(approvalId: string): Promise<NativeApprovalComment[]> {
  const company = await resolveNativePaperclipCompany();
  const approval = await prisma.approval.findFirst({
    where: {
      id: approvalId,
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
    select: { id: true },
  });
  if (!approval) return [];

  const comments = await prisma.approvalComment.findMany({
    where: {
      approvalId,
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
    orderBy: { createdAt: 'asc' },
  });

  return comments.map((comment) => ({
    id: comment.id,
    approvalId: comment.approvalId,
    authorAgentId: comment.authorAgentId,
    authorUserId: comment.authorUserId,
    body: comment.body,
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
  }));
}

export async function addNativeApprovalComment(approvalId: string, input: {
  body: string;
  authorAgentId?: string | null;
  authorUserId?: string | null;
}) {
  const company = await resolveNativePaperclipCompany();
  const approval = await prisma.approval.findFirst({
    where: {
      id: approvalId,
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
  });
  if (!approval) return null;

  const comment = await prisma.approvalComment.create({
    data: {
      companyId: approval.companyId ?? company.id,
      approvalId,
      authorAgentId: input.authorAgentId ?? null,
      authorUserId: input.authorUserId ?? null,
      body: input.body.trim(),
    },
  });

  return {
    id: comment.id,
    approvalId: comment.approvalId,
    authorAgentId: comment.authorAgentId,
    authorUserId: comment.authorUserId,
    body: comment.body,
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
  };
}

export async function ensureNativeBudgetPolicyForAgent(input: {
  companyId: string;
  agentId: string;
  amountCents: number;
}) {
  const existing = await prisma.budgetPolicy.findUnique({
    where: {
      agentId_windowKind: {
        agentId: input.agentId,
        windowKind: 'monthly',
      },
    },
  });

  if (existing) {
    return prisma.budgetPolicy.update({
      where: { id: existing.id },
      data: {
        companyId: existing.companyId ?? input.companyId,
        amountCents: Math.max(existing.amountCents, input.amountCents),
        isActive: true,
      },
    });
  }

  return prisma.budgetPolicy.create({
    data: {
      companyId: input.companyId,
      agentId: input.agentId,
      windowKind: 'monthly',
      amountCents: input.amountCents,
      warnPercent: 80,
      hardStop: true,
      notifyEnabled: true,
      isActive: true,
    },
  });
}

export async function ensureNativeBudgetOverageArtifacts(input: {
  companyId: string;
  agentId: string;
  agentName: string;
  budgetMonthlyCents: number;
  spentMonthlyCents: number;
}) {
  const { start, end } = currentUtcMonthWindow();
  const policy = await ensureNativeBudgetPolicyForAgent({
    companyId: input.companyId,
    agentId: input.agentId,
    amountCents: input.budgetMonthlyCents,
  });

  let approval = await prisma.approval.findFirst({
    where: {
      companyId: input.companyId,
      requestedByAgentId: input.agentId,
      type: 'budget_override_required',
      status: { in: ['PENDING', 'REVISION_REQUESTED'] },
    },
  });

  if (!approval) {
    approval = await prisma.approval.create({
      data: {
        companyId: input.companyId,
        type: 'budget_override_required',
        requestedByAgentId: input.agentId,
        status: 'PENDING',
        payload: JSON.stringify({
          agentId: input.agentId,
          agentName: input.agentName,
          budgetMonthlyCents: input.budgetMonthlyCents,
          spentMonthlyCents: input.spentMonthlyCents,
          scopeType: 'agent',
          scopeId: input.agentId,
        }),
      },
    });
  } else {
    approval = await prisma.approval.update({
      where: { id: approval.id },
      data: {
        payload: JSON.stringify({
          agentId: input.agentId,
          agentName: input.agentName,
          budgetMonthlyCents: input.budgetMonthlyCents,
          spentMonthlyCents: input.spentMonthlyCents,
          scopeType: 'agent',
          scopeId: input.agentId,
        }),
      },
    });
  }

  await prisma.budgetIncident.upsert({
    where: {
      policyId_windowStart_thresholdType: {
        policyId: policy.id,
        windowStart: start,
        thresholdType: 'hard',
      },
    },
    create: {
      companyId: input.companyId,
      policyId: policy.id,
      scopeType: 'agent',
      scopeId: input.agentId,
      metric: 'billed_cents',
      windowKind: 'monthly',
      windowStart: start,
      windowEnd: end,
      thresholdType: 'hard',
      amountLimit: input.budgetMonthlyCents,
      amountObserved: input.spentMonthlyCents,
      status: 'open',
      approvalId: approval.id,
    },
    update: {
      amountLimit: input.budgetMonthlyCents,
      amountObserved: input.spentMonthlyCents,
      approvalId: approval.id,
      status: 'open',
      resolvedAt: null,
    },
  });

  return approval;
}

export async function listNativeBudgetIncidents(status?: string | null): Promise<NativeBudgetIncident[]> {
  const company = await resolveNativePaperclipCompany();
  const incidents = await prisma.budgetIncident.findMany({
    where: {
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
      ...(status ? { status } : {}),
    },
    include: {
      approval: {
        select: {
          status: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const scopeNames = new Map<string, string>();
  for (const incident of incidents) {
    const key = `${incident.scopeType}:${incident.scopeId}`;
    if (!scopeNames.has(key)) {
      scopeNames.set(key, await resolveBudgetIncidentScopeName(incident.scopeType, incident.scopeId));
    }
  }

  return incidents.map((incident) => ({
    id: incident.id,
    policyId: incident.policyId,
    scopeType: incident.scopeType,
    scopeId: incident.scopeId,
    scopeName: scopeNames.get(`${incident.scopeType}:${incident.scopeId}`) ?? incident.scopeId,
    metric: incident.metric,
    windowKind: incident.windowKind,
    windowStart: incident.windowStart.toISOString(),
    windowEnd: incident.windowEnd.toISOString(),
    thresholdType: incident.thresholdType,
    amountLimit: incident.amountLimit,
    amountObserved: incident.amountObserved,
    status: incident.status,
    approvalId: incident.approvalId,
    approvalStatus: incident.approval?.status?.toLowerCase() ?? null,
    resolvedAt: toIso(incident.resolvedAt),
    createdAt: incident.createdAt.toISOString(),
    updatedAt: incident.updatedAt.toISOString(),
  }));
}

export async function listNativeHeartbeatRuns(limit = 50) {
  const company = await resolveNativePaperclipCompany();
  return prisma.heartbeatRun.findMany({
    where: {
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
    include: {
      agent: {
        select: {
          id: true,
          name: true,
          role: true,
          icon: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
}

export async function getNativeHeartbeatRun(runId: string) {
  const company = await resolveNativePaperclipCompany();
  const run = await prisma.heartbeatRun.findFirst({
    where: {
      id: runId,
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
    include: {
      agent: {
        select: {
          id: true,
          name: true,
          role: true,
          icon: true,
          status: true,
        },
      },
      checkedOutTasks: {
        select: {
          id: true,
          task: true,
          label: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { createdAt: 'desc' },
      },
      retryOfRun: {
        select: {
          id: true,
          status: true,
          createdAt: true,
        },
      },
    },
  });
  if (!run) return null;

  const recentApprovals = await prisma.approval.findMany({
    where: {
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
      requestedByAgentId: run.agentId,
      createdAt: {
        gte: new Date(run.createdAt.getTime() - 1000 * 60 * 60 * 24),
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  return {
    ...run,
    recentApprovals: recentApprovals.map((approval) => ({
      id: approval.id,
      type: normalizeApprovalType(approval.type),
      status: normalizeApprovalStatus(approval.status),
      payload: parseJsonObject(approval.payload),
      createdAt: approval.createdAt.toISOString(),
      updatedAt: approval.updatedAt.toISOString(),
      decisionNote: approval.decisionNote,
    })),
  };
}

export async function getNativeHeartbeatRunEvents(runId: string) {
  const company = await resolveNativePaperclipCompany();
  return prisma.heartbeatRunEvent.findMany({
    where: {
      runId,
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
    orderBy: { seq: 'asc' },
  });
}

export async function listNativeCompanySkills() {
  const company = await resolveNativePaperclipCompany();
  return prisma.companySkill.findMany({
    where: { companyId: company.id },
    orderBy: { name: 'asc' },
  });
}

export async function createNativeCompanySkill(input: {
  key: string;
  slug: string;
  name: string;
  description?: string | null;
  markdown: string;
  sourceType?: string;
  sourceLocator?: string | null;
  sourceRef?: string | null;
  trustLevel?: string;
  compatibility?: string;
  fileInventory?: string;
  metadata?: string | null;
}) {
  const company = await resolveNativePaperclipCompany();
  return prisma.companySkill.create({
    data: {
      companyId: company.id,
      key: input.key,
      slug: input.slug,
      name: input.name,
      description: input.description ?? null,
      markdown: input.markdown,
      sourceType: input.sourceType ?? 'local_path',
      sourceLocator: input.sourceLocator ?? null,
      sourceRef: input.sourceRef ?? null,
      trustLevel: input.trustLevel ?? 'markdown_only',
      compatibility: input.compatibility ?? 'compatible',
      fileInventory: input.fileInventory ?? '[]',
      metadata: input.metadata ?? null,
    },
  });
}

export async function listNativeExecutionWorkspaces() {
  const company = await resolveNativePaperclipCompany();
  return prisma.executionWorkspace.findMany({
    where: {
      OR: [
        { companyId: company.id },
        { companyId: null },
      ],
    },
    include: {
      project: {
        select: {
          id: true,
          name: true,
          prefix: true,
        },
      },
      sourceTask: {
        select: {
          id: true,
          task: true,
          status: true,
        },
      },
    },
    orderBy: { lastUsedAt: 'desc' },
  });
}

export async function createNativeExecutionWorkspace(input: {
  name: string;
  mode?: string | null;
  strategyType?: string | null;
  projectId?: string | null;
  sourceTaskId?: string | null;
  cwd?: string | null;
  repoUrl?: string | null;
  baseRef?: string | null;
  branchName?: string | null;
  providerType?: string | null;
  providerRef?: string | null;
  metadata?: string | null;
}) {
  const company = await resolveNativePaperclipCompany();
  return prisma.executionWorkspace.create({
    data: {
      companyId: company.id,
      name: input.name,
      mode: input.mode ?? 'shared_workspace',
      strategyType: input.strategyType ?? 'project_primary',
      projectId: input.projectId ?? null,
      sourceTaskId: input.sourceTaskId ?? null,
      cwd: input.cwd ?? null,
      repoUrl: input.repoUrl ?? null,
      baseRef: input.baseRef ?? null,
      branchName: input.branchName ?? null,
      providerType: input.providerType ?? 'local_fs',
      providerRef: input.providerRef ?? null,
      metadata: input.metadata ?? null,
    },
    include: {
      project: {
        select: {
          id: true,
          name: true,
          prefix: true,
        },
      },
      sourceTask: {
        select: {
          id: true,
          task: true,
          status: true,
        },
      },
    },
  });
}
