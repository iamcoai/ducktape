'use client';

import { api } from './client';

export type ProjectSummary = {
  id: string;
  name: string;
  color?: string | null;
  status?: string | null;
  archivedAt?: string | null;
  urlKey?: string | null;
  executionWorkspacePolicy?: {
    enabled?: boolean;
    defaultMode?: string | null;
    defaultProjectWorkspaceId?: string | null;
  } | null;
  workspaces?: Array<{ id: string; isPrimary: boolean }>;
};

export const projectsApi = {
  list: async (_companyId: string): Promise<ProjectSummary[]> => {
    const projects = await api.get<ProjectSummary[]>(`/projects`);
    return projects.map((project) => ({
      id: project.id,
      name: project.name,
      color: project.color ?? null,
      status: project.status ?? null,
      archivedAt: project.status === 'ARCHIVED' ? new Date().toISOString() : null,
      urlKey: project.urlKey ?? null,
      executionWorkspacePolicy: project.executionWorkspacePolicy ?? null,
      workspaces: project.workspaces ?? [],
    }));
  },
};
