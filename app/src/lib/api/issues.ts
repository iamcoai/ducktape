'use client';

import type {
  Approval,
  DocumentRevision,
  Issue,
  IssueAttachment,
  IssueComment,
  IssueDocument,
  IssueLabel,
} from '@/lib/paperclip-shared';
import {
  loadDismissedInboxItems,
  saveDismissedInboxItems,
  loadReadInboxItems,
  saveReadInboxItems,
} from '@/lib/inbox';
import { api } from './client';

export type IssueUpdateResponse = Issue & {
  comment?: IssueComment | null;
};

type TaskApiRow = {
  id: string;
  task: string;
  label: string | null;
  status: string;
  issueStatus?: string | null;
  priority?: string | null;
  createdAt: string;
  updatedAt: string;
  agentId: string;
  assigneeAgentId?: string | null;
  agent?: { name: string } | null;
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

function mapTaskToIssue(task: TaskApiRow, readItems: Set<string>): Issue {
  const status = task.issueStatus ?? issueStatusFromTask(task.status);
  const readKey = `issue:${task.id}`;
  const isUnreadForMe =
    !readItems.has(readKey) && ['todo', 'in_progress', 'blocked'].includes(status);

  return {
    id: task.id,
    title: task.label || task.task,
    status,
    priority: task.priority ?? 'medium',
    updatedAt: task.updatedAt,
    createdAt: task.createdAt,
    identifier: task.id.slice(0, 8),
    agentId: task.agentId,
    assigneeAgentId: task.assigneeAgentId ?? task.agentId,
    isUnreadForMe,
    lastExternalCommentAt: null,
  };
}

export const issuesApi = {
  list: async (
    _companyId: string,
    filters?: {
      status?: string;
      projectId?: string;
      assigneeAgentId?: string;
      participantAgentId?: string;
      assigneeUserId?: string;
      touchedByUserId?: string;
      inboxArchivedByUserId?: string;
      unreadForUserId?: string;
      labelId?: string;
      executionWorkspaceId?: string;
      originKind?: string;
      originId?: string;
      includeRoutineExecutions?: boolean;
      q?: string;
    },
  ) => {
    const params = new URLSearchParams();
    params.set('limit', '200');
    if (filters?.assigneeAgentId) params.set('agentId', filters.assigneeAgentId);
    const tasks = await api.get<TaskApiRow[]>(`/tasks?${params.toString()}`);
    const readItems = loadReadInboxItems();
    const dismissed = loadDismissedInboxItems();
    const archivedIds = new Set<string>();

    for (const entry of dismissed) {
      if (entry.startsWith('issue:')) archivedIds.add(entry.slice('issue:'.length));
    }

    let issues = tasks.map((task) => mapTaskToIssue(task, readItems));

    if (filters?.status) {
      const allowed = new Set(filters.status.split(',').map((value) => value.trim()).filter(Boolean));
      issues = issues.filter((issue) => allowed.has(issue.status));
    }

    if (filters?.inboxArchivedByUserId) {
      issues = issues.filter((issue) => !archivedIds.has(issue.id));
    }

    if (filters?.unreadForUserId) {
      issues = issues.filter((issue) => issue.isUnreadForMe);
    }

    return issues;
  },
  get: (id: string) => api.get<Issue>(`/issues/${id}`),
  update: (id: string, data: Record<string, unknown>) =>
    api.patch<IssueUpdateResponse>(`/issues/${id}`, data),
  markRead: async (id: string) => {
    const readItems = loadReadInboxItems();
    readItems.add(`issue:${id}`);
    saveReadInboxItems(readItems);
    return { id, lastReadAt: new Date() };
  },
  markUnread: async (id: string) => {
    const readItems = loadReadInboxItems();
    readItems.delete(`issue:${id}`);
    saveReadInboxItems(readItems);
    return { id, removed: true };
  },
  archiveFromInbox: async (id: string) => {
    const dismissed = loadDismissedInboxItems();
    dismissed.add(`issue:${id}`);
    saveDismissedInboxItems(dismissed);
    return { id, archivedAt: new Date() };
  },
  unarchiveFromInbox: async (id: string) => {
    const dismissed = loadDismissedInboxItems();
    dismissed.delete(`issue:${id}`);
    saveDismissedInboxItems(dismissed);
    return { ok: true };
  },
  listComments: (id: string) => api.get<IssueComment[]>(`/issues/${id}/comments`),
  addComment: (id: string, body: string, reopen?: boolean, interrupt?: boolean) =>
    api.post<IssueComment>(`/issues/${id}/comments`, {
      body,
      ...(reopen === undefined ? {} : { reopen }),
      ...(interrupt === undefined ? {} : { interrupt }),
    }),
  listDocuments: (id: string) => api.get<IssueDocument[]>(`/issues/${id}/documents`),
  getDocument: (id: string, key: string) =>
    api.get<IssueDocument>(`/issues/${id}/documents/${encodeURIComponent(key)}`),
  upsertDocument: (id: string, key: string, data: Record<string, unknown>) =>
    api.put<IssueDocument>(`/issues/${id}/documents/${encodeURIComponent(key)}`, data),
  listDocumentRevisions: (id: string, key: string) =>
    api.get<DocumentRevision[]>(`/issues/${id}/documents/${encodeURIComponent(key)}/revisions`),
  restoreDocumentRevision: (id: string, key: string, revisionId: string) =>
    api.post<IssueDocument>(
      `/issues/${id}/documents/${encodeURIComponent(key)}/revisions/${revisionId}/restore`,
      {},
    ),
  deleteDocument: (id: string, key: string) =>
    api.delete<{ ok: true }>(`/issues/${id}/documents/${encodeURIComponent(key)}`),
  listAttachments: (id: string) => api.get<IssueAttachment[]>(`/issues/${id}/attachments`),
  uploadAttachment: (
    companyId: string,
    issueId: string,
    file: File,
    issueCommentId?: string | null,
  ) => {
    const form = new FormData();
    form.append('file', file);
    if (issueCommentId) {
      form.append('issueCommentId', issueCommentId);
    }
    return api.postForm<IssueAttachment>(`/companies/${companyId}/issues/${issueId}/attachments`, form);
  },
  deleteAttachment: (id: string) => api.delete<{ ok: true }>(`/attachments/${id}`),
  listApprovals: (id: string) => api.get<Approval[]>(`/issues/${id}/approvals`),
  listLabels: (companyId: string) => api.get<IssueLabel[]>(`/companies/${companyId}/labels`),
  createLabel: (companyId: string, data: { name: string; color: string }) =>
    api.post<IssueLabel>(`/companies/${companyId}/labels`, data),
  deleteLabel: (id: string) => api.delete<IssueLabel>(`/labels/${id}`),
};
