import type { HeartbeatRun } from '@/lib/paperclip-shared';
import { api } from './client';

export interface AgentSummary {
  id: string;
  name: string;
  status?: string;
  icon?: string | null;
  reportsTo?: string | null;
  role?: string | null;
  adapterType?: string | null;
  budgetMonthlyCents?: number | null;
  spentMonthlyCents?: number | null;
}

export const agentsApi = {
  list: (_companyId: string) => api.get<AgentSummary[]>(`/paperclip/agents`),
  wakeup: async (
    id: string,
    _data: {
      source?: 'timer' | 'assignment' | 'on_demand' | 'automation';
      triggerDetail?: 'manual' | 'ping' | 'callback' | 'system';
      reason?: string | null;
      payload?: Record<string, unknown> | null;
      idempotencyKey?: string | null;
    },
    _companyId?: string,
  ): Promise<HeartbeatRun | { status: 'skipped' }> => {
    const result = await api.post<{ runId?: string; status?: string; reason?: string }>(
      `/paperclip/heartbeat`,
      { agentId: id },
    );

    if (!result.runId || result.status !== 'ran') {
      return { status: 'skipped' };
    }

    return {
      id: result.runId,
      agentId: id,
      status: 'queued',
      createdAt: new Date().toISOString(),
      error: null,
      stderrExcerpt: null,
      contextSnapshot: null,
    };
  },
  remove: async (id: string) => {
    await api.delete(`/agents/${id}`);
    return { id };
  },
};
