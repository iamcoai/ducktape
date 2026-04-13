/**
 * Co-CEO Proactive Alerts — detect changes that Alex should mention.
 *
 * Polls workspace state and compares with previous snapshot to detect:
 * - New completed tasks
 * - Pending approvals
 * - Budget threshold reached
 * - New notifications
 */

import type { WorkspaceSnapshot } from './workspace-snapshot';

export interface CoCeoAlert {
  id: string;
  type: 'task_complete' | 'approval_needed' | 'budget_warning' | 'new_notifications';
  message: string;
  severity: 'info' | 'warning';
  timestamp: number;
}

export function detectAlerts(
  prev: WorkspaceSnapshot | null,
  current: WorkspaceSnapshot
): CoCeoAlert[] {
  if (!prev) return [];

  const alerts: CoCeoAlert[] = [];
  const now = Date.now();

  // New completed tasks
  if (current.tasks.completedToday > prev.tasks.completedToday) {
    const diff = current.tasks.completedToday - prev.tasks.completedToday;
    alerts.push({
      id: `task-complete-${now}`,
      type: 'task_complete',
      message: `${diff} ${diff === 1 ? 'taak' : 'taken'} afgerond sinds je laatste check.`,
      severity: 'info',
      timestamp: now,
    });
  }

  // New pending approvals
  if (current.approvals > prev.approvals) {
    const diff = current.approvals - prev.approvals;
    alerts.push({
      id: `approval-${now}`,
      type: 'approval_needed',
      message: `${diff} nieuwe ${diff === 1 ? 'goedkeuring wacht' : 'goedkeuringen wachten'} op je.`,
      severity: 'warning',
      timestamp: now,
    });
  }

  // New unread notifications
  if (current.notifications.unread > prev.notifications.unread) {
    const diff = current.notifications.unread - prev.notifications.unread;
    alerts.push({
      id: `notif-${now}`,
      type: 'new_notifications',
      message: `${diff} nieuwe ${diff === 1 ? 'notificatie' : 'notificaties'}.`,
      severity: 'info',
      timestamp: now,
    });
  }

  return alerts;
}

/**
 * Formats alerts into a message Alex can say proactively.
 */
export function formatAlertsMessage(alerts: CoCeoAlert[], founderName: string): string | null {
  if (alerts.length === 0) return null;

  const lines = alerts.map((a) => `• ${a.message}`);
  const prefix = alerts.some((a) => a.severity === 'warning')
    ? `Even je aandacht — `
    : `Update: `;

  return `${prefix}\n${lines.join('\n')}`;
}
