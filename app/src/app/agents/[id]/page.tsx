'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { agentsApi } from '@/lib/api/agents';
import { heartbeatsApi } from '@/lib/api/heartbeats';
import { issuesApi } from '@/lib/api/issues';
import { useCompany } from '@/context/CompanyContext';
import { useBreadcrumbs } from '@/context/BreadcrumbContext';
import { queryKeys } from '@/lib/queryKeys';
import { PageSkeleton } from '@/components/PageSkeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { ChartCard, RunActivityChart, PriorityChart, IssueStatusChart, SuccessRateChart } from '@/components/ActivityCharts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, ArrowLeft, Play } from 'lucide-react';
import type { HeartbeatRun, Issue } from '@/lib/paperclip-shared';

type AgentDetail = {
  id: string;
  name: string;
  status: string;
  role?: string | null;
  title?: string | null;
  adapterType?: string | null;
  budgetMonthlyCents?: number | null;
  spentMonthlyCents?: number | null;
  heartbeatEnabled?: boolean | null;
  heartbeatIntervalSec?: number | null;
};

export default function AgentDetailPage() {
  const params = useParams<{ id: string }>();
  const agentId = params.id;
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (agentId) {
      setBreadcrumbs([{ label: 'Agents', href: '/agents' }, { label: agentId.slice(0, 8) }]);
    }
  }, [agentId, setBreadcrumbs]);

  const { data: agent, isLoading } = useQuery<AgentDetail>({
    queryKey: queryKeys.agents.detail(agentId),
    queryFn: async () => {
      const res = await fetch(`/api/agents/${agentId}`);
      if (!res.ok) throw new Error('Agent not found');
      return res.json();
    },
    enabled: !!agentId,
  });

  const { data: runs } = useQuery<HeartbeatRun[]>({
    queryKey: queryKeys.heartbeats(selectedCompanyId ?? '', agentId),
    queryFn: async () => {
      const all = await heartbeatsApi.list(selectedCompanyId ?? '', undefined, 200);
      return all.filter((run) => run.agentId === agentId);
    },
    enabled: !!selectedCompanyId && !!agentId,
  });

  const { data: tasks } = useQuery<Issue[]>({
    queryKey: queryKeys.issues.list(selectedCompanyId ?? ''),
    queryFn: () => issuesApi.list(selectedCompanyId ?? '', { assigneeAgentId: agentId }),
    enabled: !!selectedCompanyId && !!agentId,
  });

  const wakeupMutation = useMutation({
    mutationFn: () => agentsApi.wakeup(agentId, { source: 'on_demand', triggerDetail: 'manual' }, selectedCompanyId ?? undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.heartbeats(selectedCompanyId ?? '') });
    },
  });

  if (isLoading) return <PageSkeleton variant="detail" />;
  if (!agent) {
    return <div className="text-sm text-muted-foreground">Agent not found.</div>;
  }

  const agentRuns = runs ?? [];
  const agentTasks = tasks ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Button asChild variant="outline" size="sm" className="mb-3">
            <Link href="/agents"><ArrowLeft className="h-3 w-3 mr-2" />Back to agents</Link>
          </Button>
          <h1 className="text-2xl font-semibold">{agent.name}</h1>
          <p className="text-sm text-muted-foreground">
            {agent.title ?? agent.role ?? 'Agent'} · {agent.adapterType ?? 'process'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={agent.status ?? 'idle'} />
          <Button onClick={() => wakeupMutation.mutate()} disabled={wakeupMutation.isPending}>
            {wakeupMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <ChartCard title="Run Activity" subtitle="Last 14 days">
          <RunActivityChart runs={agentRuns} />
        </ChartCard>
        <ChartCard title="Tasks by Priority" subtitle="Last 14 days">
          <PriorityChart issues={agentTasks} />
        </ChartCard>
        <ChartCard title="Tasks by Status" subtitle="Last 14 days">
          <IssueStatusChart issues={agentTasks} />
        </ChartCard>
        <ChartCard title="Success Rate" subtitle="Last 14 days">
          <SuccessRateChart runs={agentRuns} />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Recent Runs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {agentRuns.slice(0, 5).map((run) => (
              <Link key={run.id} href={`/agents/${run.agentId}/runs/${run.id}`} className="block rounded border px-3 py-2 text-sm hover:bg-accent/50 transition-colors">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs">{run.id.slice(0, 8)}</span>
                  <StatusBadge status={run.status} />
                </div>
              </Link>
            ))}
            {agentRuns.length === 0 && (
              <p className="text-sm text-muted-foreground">No runs yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Recent Tasks</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {agentTasks.slice(0, 5).map((task) => (
              <Link key={task.id} href={`/tasks/${task.id}`} className="block rounded border px-3 py-2 text-sm hover:bg-accent/50 transition-colors">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">{task.title}</span>
                  <StatusBadge status={task.status} />
                </div>
              </Link>
            ))}
            {agentTasks.length === 0 && (
              <p className="text-sm text-muted-foreground">No tasks yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
