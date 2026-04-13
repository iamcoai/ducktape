'use client';

import type { ActivityEvent } from '@/lib/paperclip-shared';
import { api } from './client';

export type IssueRunSummary = {
  runId: string;
  agentId: string;
  status: string;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  usageJson?: Record<string, unknown> | null;
  resultJson?: Record<string, unknown> | null;
};

export const activityApi = {
  list: async (_companyId: string): Promise<ActivityEvent[]> => {
    return api.get<ActivityEvent[]>(`/activity`);
  },
  forIssue: (issueId: string) =>
    api.get<ActivityEvent[]>(`/issues/${issueId}/activity`),
  runsForIssue: (issueId: string) =>
    api.get<IssueRunSummary[]>(`/issues/${issueId}/runs`),
};
