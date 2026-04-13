'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '@/components/ui/card';

import {
  DollarSign,
  Coins,
  Users,
  Bot,
  Loader2,
} from 'lucide-react';

interface AnalyticsData {
  totalTokens: number;
  totalCost: number;
  promptTokens: number;
  completionTokens: number;
  byModel: Array<{
    model: string;
    _sum: { tokens: number; cost: number };
    _count: { id: number };
  }>;
  byAgent: Array<{
    agentId: string;
    _sum: { tokens: number; cost: number };
    _count: { id: number };
    _avg: { latencyMs: number };
  }>;
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [agents, setAgents] = useState<Array<{ id: string; name: string }>>([]);
  const [userCount, setUserCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [analyticsRes, agentsRes] = await Promise.all([
        fetch('/api/analytics').then(r => r.ok ? r.json() : null),
        fetch('/api/agents').then(r => r.ok ? r.json() : []),
      ]);

      if (analyticsRes && !analyticsRes.error) {
        setData({
          totalTokens: analyticsRes.summary?.totalTokens || 0,
          totalCost: analyticsRes.summary?.totalCost || 0,
          promptTokens: 0,
          completionTokens: 0,
          byModel: (analyticsRes.costByModel || []).map((m: Record<string, unknown>) => ({
            model: m.model,
            _sum: { tokens: m.tokens || 0, cost: m.cost || 0 },
            _count: { id: m.requests || 0 },
          })),
          byAgent: (analyticsRes.agentPerformance || []).map((a: Record<string, unknown>) => ({
            agentId: a.agentId,
            _sum: { tokens: a.tokensUsed || 0, cost: a.cost || 0 },
            _count: { id: a.executions || 0 },
            _avg: { latencyMs: 0 },
          })),
        });
        setUserCount(analyticsRes.summary?.activeUsers || 0);
      }

      // Flatten agent tree
      const flat: Array<{ id: string; name: string }> = [];
      const flatten = (list: Array<Record<string, unknown>>) => {
        for (const a of list) {
          flat.push({ id: a.id as string, name: a.name as string });
          if (Array.isArray(a.children)) flatten(a.children as Array<Record<string, unknown>>);
        }
      };
      flatten(agentsRes);
      setAgents(flat);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[20rem]">
        <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
      </div>
    );
  }

  const totalTokens = data?.totalTokens || 0;
  const totalCost = data?.totalCost || 0;
  const byModel = data?.byModel || [];
  const byAgent = data?.byAgent || [];

  // Find most active agent
  const topAgent = byAgent.length > 0
    ? byAgent.reduce((a, b) => (a._count.id > b._count.id ? a : b))
    : null;
  const topAgentName = topAgent
    ? agents.find(a => a.id === topAgent.agentId)?.name || topAgent.agentId
    : 'Geen data';

  return (
    <div className="flex flex-col gap-[1.5rem] p-[1.5rem] md:p-[2rem]">
      {/* Header */}
      <div>
        <h1 className="text-[1.75rem] font-bold tracking-tight">Gebruik & Statistieken</h1>
        <p className="text-[0.875rem] text-muted-foreground">
          Monitor verbruik, kosten en assistent prestaties.
        </p>
      </div>

      {/* Overview Cards */}
      <div className="grid gap-[1rem] sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-[0.5rem]">
            <CardTitle className="text-[0.875rem] font-medium text-muted-foreground">Totale Kosten</CardTitle>
            <DollarSign className="h-[1rem] w-[1rem] text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-[1.75rem] font-bold">${totalCost.toFixed(2)}</div>
            <p className="text-[0.75rem] text-muted-foreground">Alle AI calls</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-[0.5rem]">
            <CardTitle className="text-[0.875rem] font-medium text-muted-foreground">Totaal Verbruik</CardTitle>
            <Coins className="h-[1rem] w-[1rem] text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-[1.75rem] font-bold">{formatTokens(totalTokens)}</div>
            <p className="text-[0.75rem] text-muted-foreground">Alle modellen en assistenten</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-[0.5rem]">
            <CardTitle className="text-[0.875rem] font-medium text-muted-foreground">Actieve Gebruikers</CardTitle>
            <Users className="h-[1rem] w-[1rem] text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-[1.75rem] font-bold">{userCount}</div>
            <p className="text-[0.75rem] text-muted-foreground">Met AI usage</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-[0.5rem]">
            <CardTitle className="text-[0.875rem] font-medium text-muted-foreground">Meest Actieve Assistent</CardTitle>
            <Bot className="h-[1rem] w-[1rem] text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-[1.75rem] font-bold truncate">{topAgentName}</div>
            <p className="text-[0.75rem] text-muted-foreground">
              {topAgent ? `${topAgent._count.id} uitvoeringen` : 'Nog geen data'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Usage by Model */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[1.125rem]">Gebruik per Model</CardTitle>
        </CardHeader>
        <CardContent>
          {byModel.length === 0 ? (
            <p className="text-[0.875rem] text-muted-foreground py-[2rem] text-center">
              Nog geen gebruiksdata. Start een chat of voer een assistent uit om data te genereren.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[0.875rem]">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-[0.75rem] font-medium">Model</th>
                    <th className="pb-[0.75rem] font-medium text-right">Aanroepen</th>
                    <th className="pb-[0.75rem] font-medium text-right">Tokens</th>
                    <th className="pb-[0.75rem] font-medium text-right">Kosten</th>
                  </tr>
                </thead>
                <tbody>
                  {byModel.map((row) => (
                    <tr key={row.model} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="py-[0.75rem] font-medium">{row.model}</td>
                      <td className="py-[0.75rem] text-right tabular-nums">{row._count.id}</td>
                      <td className="py-[0.75rem] text-right tabular-nums">{formatTokens(row._sum.tokens)}</td>
                      <td className="py-[0.75rem] text-right tabular-nums">${row._sum.cost.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Agent Performance */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[1.125rem]">Assistent Prestaties</CardTitle>
        </CardHeader>
        <CardContent>
          {byAgent.length === 0 ? (
            <p className="text-[0.875rem] text-muted-foreground py-[2rem] text-center">
              Nog geen assistent uitvoeringen. Voer een assistent uit om prestatiedata te zien.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[0.875rem]">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-[0.75rem] font-medium">Assistent</th>
                    <th className="pb-[0.75rem] font-medium text-right">Uitvoeringen</th>
                    <th className="pb-[0.75rem] font-medium text-right">Gem. Latentie</th>
                    <th className="pb-[0.75rem] font-medium text-right">Tokens</th>
                    <th className="pb-[0.75rem] font-medium text-right">Kosten</th>
                  </tr>
                </thead>
                <tbody>
                  {byAgent.filter(a => a.agentId).map((row) => {
                    const agentName = agents.find(a => a.id === row.agentId)?.name || row.agentId;
                    return (
                      <tr key={row.agentId} className="border-b last:border-0 hover:bg-muted/50">
                        <td className="py-[0.75rem] font-medium">{agentName}</td>
                        <td className="py-[0.75rem] text-right tabular-nums">{row._count.id}</td>
                        <td className="py-[0.75rem] text-right tabular-nums">
                          {row._avg.latencyMs ? `${(row._avg.latencyMs / 1000).toFixed(1)}s` : '—'}
                        </td>
                        <td className="py-[0.75rem] text-right tabular-nums">{formatTokens(row._sum.tokens)}</td>
                        <td className="py-[0.75rem] text-right tabular-nums">${row._sum.cost.toFixed(4)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
