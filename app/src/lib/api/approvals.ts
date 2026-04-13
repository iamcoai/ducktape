import type { Approval, ApprovalComment, Issue } from '@/lib/paperclip-shared';
import { api } from './client';

type ApprovalLinksResponse = {
  linkedTasks: Array<{
    id: string;
    task: string;
    label: string | null;
    status: string;
    createdAt: string;
    updatedAt: string;
    checkoutRunId: string | null;
  }>;
};

const STATUS_MAP: Record<string, string> = {
  queued: 'todo',
  running: 'in_progress',
  succeeded: 'done',
  failed: 'blocked',
  cancelled: 'cancelled',
};

function issueStatusFromTask(status: string) {
  const normalized = status.toLowerCase();
  return STATUS_MAP[normalized] ?? normalized;
}

function mapTaskToIssue(task: ApprovalLinksResponse['linkedTasks'][number]): Issue {
  return {
    id: task.id,
    title: task.label || task.task,
    status: issueStatusFromTask(task.status),
    updatedAt: task.updatedAt,
    createdAt: task.createdAt,
    identifier: task.id.slice(0, 8),
    isUnreadForMe: false,
    lastExternalCommentAt: null,
  };
}

export const approvalsApi = {
  list: (_companyId: string, status?: string) =>
    api.get<Approval[]>(
      `/paperclip/approvals${status ? `?status=${encodeURIComponent(status)}` : ''}`,
    ),
  create: (_companyId: string, data: Record<string, unknown>) =>
    api.post<Approval>(`/paperclip/approvals`, data),
  get: (id: string) => api.get<Approval>(`/paperclip/approvals/${id}`),
  approve: (id: string, decisionNote?: string) =>
    api.post<Approval>(`/paperclip/approvals/${id}/approve`, { decisionNote }),
  reject: (id: string, decisionNote?: string) =>
    api.post<Approval>(`/paperclip/approvals/${id}/reject`, { decisionNote }),
  requestRevision: (id: string, decisionNote?: string) =>
    api.post<Approval>(`/paperclip/approvals/${id}/revision`, { decisionNote }),
  resubmit: (id: string, payload?: Record<string, unknown>) =>
    api.post<Approval>(`/paperclip/approvals/${id}/resubmit`, { payload }),
  listComments: (id: string) => api.get<ApprovalComment[]>(`/paperclip/approvals/${id}/comments`),
  addComment: (id: string, body: string) =>
    api.post<ApprovalComment>(`/paperclip/approvals/${id}/comments`, { body }),
  listIssues: async (id: string) => {
    const links = await api.get<ApprovalLinksResponse>(`/paperclip/approvals/${id}/links`);
    return (links.linkedTasks ?? []).map((task) => mapTaskToIssue(task));
  },
};
