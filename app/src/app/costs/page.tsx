'use client';

import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi } from '@/lib/api/dashboard';
import { agentsApi } from '@/lib/api/agents';
import { useCompany } from '@/context/CompanyContext';
import { useBreadcrumbs } from '@/context/BreadcrumbContext';
import { PageSkeleton } from '@/components/PageSkeleton';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCents } from '@/lib/utils';
import { Coins, AlertTriangle } from 'lucide-react';

type BudgetIncident = {
  id: string;
  scopeType: string;
  scopeName: string;
  amountLimit: number;
  amountObserved: number;
  status: string;
  approvalStatus: string | null;
  createdAt: string;
};

export default function CostsPage() {
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();

  useEffect(() => {
    setBreadcrumbs([{ label: 'Costs' }]);
  }, [setBreadcrumbs]);

  const { data: dashboard, isLoading: dashboardLoading } = useQuery({
    queryKey: ['dashboard', selectedCompanyId],
    queryFn: () => dashboardApi.summary(selectedCompanyId ?? ''),
    enabled: !!selectedCompanyId,
  });

  const { data: agents } = useQuery({
    queryKey: ['agents', selectedCompanyId],
    queryFn: () => agentsApi.list(selectedCompanyId ?? ''),
    enabled: !!selectedCompanyId,
  });

  const { data: incidents, isLoading: incidentsLoading } = useQuery({
    queryKey: ['budget-incidents', selectedCompanyId],
    queryFn: async () => {
      const res = await fetch('/api/paperclip/budget-incidents');
      if (!res.ok) throw new Error('Budget incidenten laden mislukt');
      return res.json() as Promise<BudgetIncident[]>;
    },
    enabled: !!selectedCompanyId,
    refetchInterval: 30_000,
  });

  const budgetAgents = useMemo(() => {
    return (agents ?? []).filter((agent) => (agent.budgetMonthlyCents ?? 0) > 0);
  }, [agents]);

  if (!selectedCompanyId) {
    return <EmptyState icon={Coins} message="Select a company to view costs." />;
  }

  if (dashboardLoading || incidentsLoading) {
    return <PageSkeleton variant="costs" />;
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Monthly spend</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {formatCents(dashboard?.costs.monthSpendCents ?? 0)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Monthly budget</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {formatCents(dashboard?.costs.monthBudgetCents ?? 0)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Utilization</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {dashboard?.costs.monthUtilizationPercent ?? 0}%
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Budget incidents</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {incidents && incidents.length > 0 ? (
            incidents.map((incident) => (
              <div key={incident.id} className="flex items-center justify-between border border-border p-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  <div>
                    <div className="text-sm font-medium">{incident.scopeName}</div>
                    <div className="text-xs text-muted-foreground">
                      {incident.scopeType} · {formatCents(incident.amountObserved)} / {formatCents(incident.amountLimit)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={incident.status} />
                  {incident.approvalStatus && <StatusBadge status={incident.approvalStatus} />}
                </div>
              </div>
            ))
          ) : (
            <div className="text-sm text-muted-foreground">No incidents.</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Agent budgets</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {budgetAgents.length === 0 ? (
            <div className="text-sm text-muted-foreground">No agent budgets set.</div>
          ) : (
            budgetAgents.map((agent) => (
              <div key={agent.id} className="flex items-center justify-between border border-border p-2">
                <div className="text-sm font-medium">{agent.name}</div>
                <div className="text-xs text-muted-foreground">
                  {formatCents(agent.spentMonthlyCents ?? 0)} / {formatCents(agent.budgetMonthlyCents ?? 0)}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
