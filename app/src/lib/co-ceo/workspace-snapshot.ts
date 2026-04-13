import { prisma } from '@/lib/prisma';

export interface WorkspaceSnapshot {
  agents: { total: number; running: number; idle: number; paused: number };
  tasks: { inProgress: number; open: number; completedToday: number };
  approvals: number;
  projects: { active: number; onHold: number; total: number };
  crm: { leads: number; pipelineValue: number };
  notifications: { unread: number };
  recentActivity: string[];
}

export async function buildWorkspaceSnapshot(userId: string): Promise<WorkspaceSnapshot> {
  const [agents, tasks, projects, leads, notifCount, activity] = await Promise.all([
    prisma.agent.groupBy({
      by: ['status'],
      _count: { id: true },
      where: { userId },
    }),
    prisma.agentTask.groupBy({
      by: ['status'],
      _count: { id: true },
      where: { requesterId: userId },
    }),
    prisma.project.groupBy({
      by: ['status'],
      _count: { id: true },
    }),
    prisma.crmLead.findMany({
      select: { expectedRevenue: true },
    }),
    prisma.notification.count({
      where: { userId, read: false },
    }),
    prisma.agentActivityLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { action: true, details: true, createdAt: true },
    }),
  ]);

  const agentCounts = { total: 0, running: 0, idle: 0, paused: 0 };
  for (const g of agents) {
    agentCounts.total += g._count.id;
    const s = (g.status || '').toLowerCase();
    if (s === 'running') agentCounts.running = g._count.id;
    else if (s === 'paused') agentCounts.paused = g._count.id;
    else agentCounts.idle += g._count.id;
  }

  const taskCounts = { inProgress: 0, open: 0, completedToday: 0 };
  for (const g of tasks) {
    const s = (g.status || '').toLowerCase();
    if (s === 'running') taskCounts.inProgress = g._count.id;
    else if (s === 'queued') taskCounts.open = g._count.id;
    else if (s === 'succeeded') taskCounts.completedToday = g._count.id;
  }

  const projectCounts = { active: 0, onHold: 0, total: 0 };
  for (const g of projects) {
    projectCounts.total += g._count.id;
    const s = (g.status || '').toUpperCase();
    if (s === 'ACTIVE') projectCounts.active = g._count.id;
    else if (s === 'ON_HOLD') projectCounts.onHold = g._count.id;
  }

  const pipelineValue = leads.reduce((sum, l) => sum + (l.expectedRevenue ?? 0), 0);

  const recentActivity = activity.map((a) => {
    const details = a.details ? String(a.details).slice(0, 80) : '';
    return `${a.action}: ${details}`;
  });

  return {
    agents: agentCounts,
    tasks: taskCounts,
    approvals: 0,
    projects: projectCounts,
    crm: { leads: leads.length, pipelineValue },
    notifications: { unread: notifCount },
    recentActivity,
  };
}

export function serializeSnapshot(s: WorkspaceSnapshot): string {
  return [
    '== Workspace Status ==',
    `Agents: ${s.agents.total} totaal (${s.agents.running} actief, ${s.agents.idle} idle, ${s.agents.paused} gepauzeerd)`,
    `Taken: ${s.tasks.inProgress} in uitvoering, ${s.tasks.open} open`,
    `Projecten: ${s.projects.active} actief, ${s.projects.onHold} on hold (${s.projects.total} totaal)`,
    `CRM: ${s.crm.leads} leads, EUR ${s.crm.pipelineValue.toLocaleString('nl-NL')} pipeline`,
    `Notificaties: ${s.notifications.unread} ongelezen`,
    s.recentActivity.length > 0
      ? `\nRecente activiteit:\n${s.recentActivity.map((a) => `- ${a}`).join('\n')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}
