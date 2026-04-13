'use client';

import { api } from './client';

export type ExecutionWorkspaceSummary = {
  id: string;
  companyId?: string | null;
  projectId?: string | null;
  sourceTaskId?: string | null;
  mode: string;
  strategyType: string;
  name: string;
  status: string;
  cwd?: string | null;
  repoUrl?: string | null;
  baseRef?: string | null;
  branchName?: string | null;
  providerType?: string | null;
  providerRef?: string | null;
  lastUsedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export const executionWorkspacesApi = {
  list: async (
    _companyId: string,
    filters?: {
      projectId?: string;
      projectWorkspaceId?: string;
      reuseEligible?: boolean;
    },
  ): Promise<ExecutionWorkspaceSummary[]> => {
    const all = await api.get<ExecutionWorkspaceSummary[]>(`/paperclip/execution-workspaces`);
    let filtered = all;
    if (filters?.projectId) {
      filtered = filtered.filter((workspace) => workspace.projectId === filters.projectId);
    }
    if (filters?.reuseEligible) {
      filtered = filtered.filter((workspace) => workspace.status === 'active');
    }
    return filtered;
  },
};
