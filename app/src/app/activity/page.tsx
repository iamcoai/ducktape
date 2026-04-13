'use client';

import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { activityApi } from '@/lib/api/activity';
import { agentsApi } from '@/lib/api/agents';
import { issuesApi } from '@/lib/api/issues';
import { projectsApi } from '@/lib/api/projects';
import { useCompany } from '@/context/CompanyContext';
import { useBreadcrumbs } from '@/context/BreadcrumbContext';
import { PageSkeleton } from '@/components/PageSkeleton';
import { EmptyState } from '@/components/EmptyState';
import { ActivityRow } from '@/components/ActivityRow';
import type { Agent } from '@/lib/paperclip-shared';
import { Activity } from 'lucide-react';

export default function ActivityPage() {
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();

  useEffect(() => {
    setBreadcrumbs([{ label: 'Activity' }]);
  }, [setBreadcrumbs]);

  const { data, isLoading } = useQuery({
    queryKey: ['activity', selectedCompanyId],
    queryFn: () => activityApi.list(selectedCompanyId ?? ''),
    enabled: !!selectedCompanyId,
  });

  const { data: agents } = useQuery({
    queryKey: ['agents', selectedCompanyId],
    queryFn: () => agentsApi.list(selectedCompanyId ?? ''),
    enabled: !!selectedCompanyId,
  });

  const { data: issues } = useQuery({
    queryKey: ['activity-issues', selectedCompanyId],
    queryFn: () => issuesApi.list(selectedCompanyId ?? ''),
    enabled: !!selectedCompanyId,
  });

  const { data: projects } = useQuery({
    queryKey: ['activity-projects', selectedCompanyId],
    queryFn: () => projectsApi.list(selectedCompanyId ?? ''),
    enabled: !!selectedCompanyId,
  });

  const agentMap = useMemo(() => {
    const map = new Map<string, Agent>();
    for (const agent of agents ?? []) {
      map.set(agent.id, { id: agent.id, name: agent.name });
    }
    return map;
  }, [agents]);

  const entityNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const issue of issues ?? []) map.set(`issue:${issue.id}`, issue.identifier ?? issue.id.slice(0, 8));
    for (const agent of agents ?? []) map.set(`agent:${agent.id}`, agent.name);
    for (const project of projects ?? []) map.set(`project:${project.id}`, project.name);
    return map;
  }, [issues, agents, projects]);

  const entityTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const issue of issues ?? []) map.set(`issue:${issue.id}`, issue.title);
    return map;
  }, [issues]);

  if (!selectedCompanyId) {
    return <EmptyState icon={Activity} message="Select a company to view activity." />;
  }

  if (isLoading) {
    return <PageSkeleton variant="list" />;
  }

  if (!data || data.length === 0) {
    return <EmptyState icon={Activity} message="No activity yet." />;
  }

  return (
    <div className="border border-border divide-y divide-border">
      {data.map((event) => (
        <ActivityRow
          key={event.id}
          event={event}
          agentMap={agentMap}
          entityNameMap={entityNameMap}
          entityTitleMap={entityTitleMap}
        />
      ))}
    </div>
  );
}
