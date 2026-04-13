import { prisma } from '@/lib/prisma';
import { workspaceUserSelect } from '@/lib/workspace-actor';

type PaperclipApprovalLike = {
  id: string;
  requestedByAgentId?: string | null;
  requestedByUserId?: string | null;
};

type PaperclipAgentLike = {
  id: string;
};

type PaperclipApprovalCommentLike = {
  id: string;
  authorAgentId?: string | null;
  authorUserId?: string | null;
};

export async function enrichPaperclipApprovals<T extends PaperclipApprovalLike>(approvals: T[]) {
  const userIds = approvals
    .map((approval) => approval.requestedByUserId)
    .filter((value): value is string => Boolean(value));

  const agentIds = approvals
    .map((approval) => approval.requestedByAgentId)
    .filter((value): value is string => Boolean(value));

  const [users, agents] = await Promise.all([
    userIds.length > 0
      ? prisma.user.findMany({
          where: { id: { in: userIds } },
          select: workspaceUserSelect,
        })
      : Promise.resolve([]),
    agentIds.length > 0
      ? prisma.agent.findMany({
          where: { id: { in: agentIds } },
          include: {
            user: {
              select: workspaceUserSelect,
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const userMap = new Map(users.map((user) => [user.id, user]));
  const agentMap = new Map(agents.map((agent) => [agent.id, agent]));

  return approvals.map((approval) => ({
    ...approval,
    requestedByUser: approval.requestedByUserId ? userMap.get(approval.requestedByUserId) ?? null : null,
    requestedByAgent: approval.requestedByAgentId ? agentMap.get(approval.requestedByAgentId) ?? null : null,
  }));
}

export async function enrichPaperclipAgents<T extends PaperclipAgentLike>(agents: T[]) {
  const ids = agents.map((agent) => agent.id);

  const localAgents =
    ids.length > 0
      ? await prisma.agent.findMany({
          where: { id: { in: ids } },
          include: {
            user: {
              select: workspaceUserSelect,
            },
          },
        })
      : [];

  const localAgentMap = new Map(localAgents.map((agent) => [agent.id, agent]));

  return agents.map((agent) => ({
    ...agent,
    workspaceAgent: localAgentMap.get(agent.id) ?? null,
  }));
}

export async function enrichPaperclipApprovalComments<T extends PaperclipApprovalCommentLike>(comments: T[]) {
  const userIds = comments
    .map((comment) => comment.authorUserId)
    .filter((value): value is string => Boolean(value));

  const agentIds = comments
    .map((comment) => comment.authorAgentId)
    .filter((value): value is string => Boolean(value));

  const [users, agents] = await Promise.all([
    userIds.length > 0
      ? prisma.user.findMany({
          where: { id: { in: userIds } },
          select: workspaceUserSelect,
        })
      : Promise.resolve([]),
    agentIds.length > 0
      ? prisma.agent.findMany({
          where: { id: { in: agentIds } },
          include: {
            user: {
              select: workspaceUserSelect,
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const userMap = new Map(users.map((user) => [user.id, user]));
  const agentMap = new Map(agents.map((agent) => [agent.id, agent]));

  return comments.map((comment) => ({
    ...comment,
    authorUser: comment.authorUserId ? userMap.get(comment.authorUserId) ?? null : null,
    authorAgent: comment.authorAgentId ? agentMap.get(comment.authorAgentId) ?? null : null,
  }));
}
