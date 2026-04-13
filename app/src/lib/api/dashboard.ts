import type { DashboardSummary } from '@/lib/paperclip-shared';
import { api } from './client';
import type { AgentSummary } from './agents';

type BudgetIncident = {
  status: string;
  scopeType?: string | null;
  approvalStatus?: string | null;
};

type PaperclipStats = {
  available?: boolean;
  runningAgents?: number;
  pendingApprovals?: number;
  totalAgents?: number;
  companyId?: string;
};

type TaskRow = {
  status?: string;
};

function normalizeStatus(value: string | null | undefined): string {
  return String(value || '').toLowerCase();
}

export const dashboardApi = {
  summary: async (_companyId: string): Promise<DashboardSummary> => {
    const [stats, incidents, agents, tasks] = await Promise.all([
      api.get<PaperclipStats>(`/paperclip/stats`).catch(() => ({} as PaperclipStats)),
      api.get<BudgetIncident[]>(`/paperclip/budget-incidents`).catch(() => []),
      api.get<AgentSummary[]>(`/paperclip/agents`).catch(() => []),
      api.get<TaskRow[]>(`/tasks?limit=200`).catch(() => []),
    ]);

    const normalizedAgents = agents.map((agent) => normalizeStatus(agent.status));
    const running = normalizedAgents.filter((status) => status === 'running').length;
    const paused = normalizedAgents.filter((status) => status === 'paused').length;
    const error = normalizedAgents.filter((status) => status === 'error').length;
    const active = Math.max(0, agents.length - paused - error);

    const normalizedTasks = tasks.map((task) => normalizeStatus(task.status));
    const open = normalizedTasks.filter((status) => status === 'queued').length;
    const inProgress = normalizedTasks.filter((status) => status === 'running').length;
    const blocked = normalizedTasks.filter((status) => status === 'failed').length;
    const done = normalizedTasks.filter((status) => status === 'succeeded').length;

    const monthBudgetCents = agents.reduce((sum, agent) => sum + (agent.budgetMonthlyCents ?? 0), 0);
    const monthSpendCents = agents.reduce((sum, agent) => sum + (agent.spentMonthlyCents ?? 0), 0);
    const monthUtilizationPercent =
      monthBudgetCents > 0 ? Math.min(100, Math.round((monthSpendCents / monthBudgetCents) * 100)) : 0;

    const activeIncidents = incidents.filter((incident) => normalizeStatus(incident.status) === 'open');
    const pendingApprovals = activeIncidents.filter((incident) => normalizeStatus(incident.approvalStatus) === 'pending');
    const pausedAgents = activeIncidents.filter((incident) => normalizeStatus(incident.scopeType) === 'agent').length;
    const pausedProjects = activeIncidents.filter((incident) => normalizeStatus(incident.scopeType) === 'project').length;

    return {
      companyId: stats.companyId ?? '',
      agents: {
        active,
        running,
        paused,
        error,
      },
      tasks: {
        open,
        inProgress,
        blocked,
        done,
      },
      costs: {
        monthSpendCents,
        monthBudgetCents,
        monthUtilizationPercent,
      },
      pendingApprovals: stats.pendingApprovals ?? 0,
      budgets: {
        activeIncidents: activeIncidents.length,
        pendingApprovals: pendingApprovals.length,
        pausedAgents,
        pausedProjects,
      },
    };
  },
};
