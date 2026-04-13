'use client';

import type { HeartbeatRun } from '@/lib/paperclip-shared';
import { api } from './client';

export type LiveRunForIssue = {
  id: string;
  issueId: string;
  status: string;
  invocationSource?: string | null;
  triggerDetail?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  createdAt: string;
  agentId: string;
  agentName: string;
  adapterType?: string | null;
};

export type RunEvent = {
  id: number | string;
  runId: string;
  agentId: string;
  eventType: string;
  stream?: string | null;
  level?: string | null;
  message?: string | null;
  payload?: string | null;
  createdAt: string;
};

export const heartbeatsApi = {
  list: (_companyId: string, _agentId?: string, limit?: number) => {
    const searchParams = new URLSearchParams();
    if (limit) searchParams.set('limit', String(limit));
    const qs = searchParams.toString();
    return api.get<HeartbeatRun[]>(`/paperclip/heartbeat-runs${qs ? `?${qs}` : ''}`);
  },
  liveRunsForIssue: (issueId: string) =>
    api.get<LiveRunForIssue[]>(`/issues/${issueId}/live-runs`),
  activeRunForIssue: (issueId: string) =>
    api.get<HeartbeatRun | null>(`/issues/${issueId}/active-run`),
  cancel: (runId: string) =>
    api.post<{ ok: true }>(`/heartbeat-runs/${runId}/cancel`, {}),
  events: (runId: string) =>
    api.get<RunEvent[]>(`/paperclip/heartbeat-runs/${runId}/events`),
};
