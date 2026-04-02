'use client';

import { useEffect, useState, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bot, CheckSquare, MessageSquare, Coins, Plus, ArrowRight, Loader2, ShieldCheck, Zap } from 'lucide-react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface AgentData {
  id: string;
  name: string;
  status: 'IDLE' | 'RUNNING' | 'ERROR';
  model: string;
}

interface TaskData {
  id: string;
  task: string;
  status: string;
  label?: string;
  agent: { name: string };
  createdAt: string;
}

const statusColors = {
  IDLE: 'bg-emerald-500',
  RUNNING: 'bg-blue-500 animate-pulse',
  ERROR: 'bg-red-500',
};

/* ---------- Paperclip Stats Banner ---------- */

interface PaperclipStats {
  available: boolean;
  runningAgents: number;
  pendingApprovals: number;
  totalAgents: number;
}

function PaperclipStatsBanner() {
  const { data } = useQuery<PaperclipStats>({
    queryKey: ['paperclip-stats-dashboard'],
    queryFn: async () => {
      const res = await fetch('/api/paperclip/stats');
      if (!res.ok) return { available: false, runningAgents: 0, pendingApprovals: 0, totalAgents: 0 };
      return res.json();
    },
    refetchInterval: 30_000,
    staleTime: 15_000,
  });

  if (!data?.available) return null;

  return (
    <div className="flex flex-wrap gap-[0.75rem]">
      {/* Running agents */}
      <Link
        href="/agents"
        className="flex items-center gap-[0.625rem] rounded-[var(--radius)] border bg-card px-[0.875rem] py-[0.625rem] hover:bg-accent/50 transition-colors"
      >
        <Zap className={`h-[1rem] w-[1rem] ${data.runningAgents > 0 ? 'text-blue-500' : 'text-muted-foreground'}`} />
        <div>
          <p className="text-[0.8125rem] font-semibold">{data.runningAgents}</p>
          <p className="text-[0.6875rem] text-muted-foreground">agent{data.runningAgents !== 1 ? 's' : ''} bezig</p>
        </div>
        {data.runningAgents > 0 && (
          <span className="h-[0.5rem] w-[0.5rem] rounded-full bg-blue-500 animate-pulse ml-[0.125rem]" />
        )}
      </Link>

      {/* Pending approvals */}
      <Link
        href="/approvals"
        className="flex items-center gap-[0.625rem] rounded-[var(--radius)] border bg-card px-[0.875rem] py-[0.625rem] hover:bg-accent/50 transition-colors"
      >
        <ShieldCheck className={`h-[1rem] w-[1rem] ${data.pendingApprovals > 0 ? 'text-amber-500' : 'text-muted-foreground'}`} />
        <div>
          <p className="text-[0.8125rem] font-semibold">{data.pendingApprovals}</p>
          <p className="text-[0.6875rem] text-muted-foreground">
            {data.pendingApprovals === 1 ? 'goedkeuring wacht' : 'goedkeuringen wachten'}
          </p>
        </div>
        {data.pendingApprovals > 0 && (
          <Badge variant="destructive" className="text-[0.5625rem] h-[1.125rem] px-[0.375rem]">
            {data.pendingApprovals}
          </Badge>
        )}
      </Link>

      {/* Total orchestration agents */}
      <Link
        href="/agents"
        className="flex items-center gap-[0.625rem] rounded-[var(--radius)] border bg-card px-[0.875rem] py-[0.625rem] hover:bg-accent/50 transition-colors"
      >
        <Bot className="h-[1rem] w-[1rem] text-muted-foreground" />
        <div>
          <p className="text-[0.8125rem] font-semibold">{data.totalAgents}</p>
          <p className="text-[0.6875rem] text-muted-foreground">orchestratie agents</p>
        </div>
      </Link>
    </div>
  );
}

/* ---------- Main Dashboard ---------- */

export function DashboardContent() {
  const [agents, setAgents] = useState<AgentData[]>([]);
  const [tasks, setTasks] = useState<TaskData[]>([]);
  const [chatCount, setChatCount] = useState(0);
  const [tokenUsage, setTokenUsage] = useState({ total: 0, cost: 0 });
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [agentsRes, tasksRes, chatsRes, analyticsRes] = await Promise.all([
        fetch('/api/agents').then(r => r.ok ? r.json() : []),
        fetch('/api/tasks?limit=10').then(r => r.ok ? r.json() : []),
        fetch('/api/chat').then(r => r.ok ? r.json() : []),
        fetch('/api/analytics').then(r => r.ok ? r.json() : null),
      ]);

      // Flatten agent tree
      const flatAgents: AgentData[] = [];
      const flatten = (list: AgentData[]) => {
        for (const a of list) {
          flatAgents.push(a);
          if ((a as unknown as { children?: AgentData[] }).children) {
            flatten((a as unknown as { children: AgentData[] }).children);
          }
        }
      };
      flatten(agentsRes);
      setAgents(flatAgents);
      setTasks(tasksRes);
      setChatCount(chatsRes?.sessions?.length ?? (Array.isArray(chatsRes) ? chatsRes.length : 0));
      setTokenUsage({
        total: analyticsRes?.summary?.totalTokens || 0,
        cost: analyticsRes?.summary?.totalCost || 0,
      });
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, [fetchData]);

  const runningAgents = agents.filter(a => a.status === 'RUNNING').length;
  const openTasks = tasks.filter(t => t.status === 'QUEUED' || t.status === 'RUNNING').length;
  const formatTokens = (n: number) => n >= 1000000 ? `${(n / 1000000).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(0)}K` : String(n);

  const metrics = [
    { label: 'Actieve Agents', value: String(agents.length), change: `${runningAgents} bezig`, icon: Bot, color: 'text-blue-500' },
    { label: 'Agent Taken', value: String(tasks.length), change: `${openTasks} open`, icon: CheckSquare, color: 'text-orange-500' },
    { label: 'Chat Sessies', value: String(chatCount), change: 'totaal', icon: MessageSquare, color: 'text-green-500' },
    { label: 'Token Gebruik', value: formatTokens(tokenUsage.total), change: `$${tokenUsage.cost.toFixed(2)} totaal`, icon: Coins, color: 'text-purple-500' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[20rem]">
        <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[1.5rem]">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-[0.75rem]">
        <div>
          <h1 className="text-[1.75rem] font-bold tracking-tight">Dashboard</h1>
          <p className="text-[0.875rem] text-muted-foreground">
            Welkom terug. Hier is je workspace overzicht.
          </p>
        </div>
        <div className="flex gap-[0.5rem] shrink-0">
          <Button asChild size="sm">
            <Link href="/chat">
              <Plus className="h-[1rem] w-[1rem] mr-[0.25rem]" /> Nieuwe Chat
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/projects">
              <Plus className="h-[1rem] w-[1rem] mr-[0.25rem]" /> Nieuwe Taak
            </Link>
          </Button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[1rem]">
        {metrics.map((metric) => (
          <Card key={metric.label}>
            <CardHeader className="flex flex-row items-center justify-between pb-[0.5rem]">
              <CardTitle className="text-[0.875rem] font-medium text-muted-foreground">
                {metric.label}
              </CardTitle>
              <metric.icon className={`h-[1.25rem] w-[1.25rem] ${metric.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-[1.75rem] font-bold">{metric.value}</div>
              <p className="text-[0.75rem] text-muted-foreground">{metric.change}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Paperclip Orchestration Banner */}
      <PaperclipStatsBanner />

      {/* Agent Status + Recent Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-[1.5rem]">
        {/* Agent Status */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-[1rem]">Agent Status</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/agents">
                Alle agents <ArrowRight className="h-[0.875rem] w-[0.875rem] ml-[0.25rem]" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-[0.75rem]">
              {agents.length === 0 && (
                <p className="text-[0.875rem] text-muted-foreground">Geen agents aangemaakt</p>
              )}
              {agents.slice(0, 5).map((agent) => (
                <div
                  key={agent.id}
                  className="flex items-center justify-between rounded-[var(--radius)] border p-[0.75rem]"
                >
                  <div className="flex items-center gap-[0.75rem]">
                    <div className={`h-[0.5rem] w-[0.5rem] rounded-full ${statusColors[agent.status] || 'bg-gray-400'}`} />
                    <div>
                      <p className="text-[0.875rem] font-medium">{agent.name}</p>
                      <p className="text-[0.75rem] text-muted-foreground">{agent.model}</p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      agent.status === 'RUNNING'
                        ? 'default'
                        : agent.status === 'ERROR'
                          ? 'destructive'
                          : 'secondary'
                    }
                  >
                    {agent.status.toLowerCase()}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Agent Activiteit */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-[1rem]">Agent Activiteit</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-[0.75rem]">
              {tasks.length === 0 && (
                <p className="text-[0.875rem] text-muted-foreground">Nog geen agent taken uitgevoerd</p>
              )}
              {tasks.slice(0, 5).map((task) => (
                <div
                  key={task.id}
                  className="flex items-start gap-[0.75rem] rounded-[var(--radius)] border p-[0.75rem]"
                >
                  <div
                    className={`h-[0.5rem] w-[0.5rem] rounded-full mt-[0.375rem] shrink-0 ${
                      task.status === 'SUCCEEDED'
                        ? 'bg-emerald-500'
                        : task.status === 'RUNNING'
                          ? 'bg-blue-500 animate-pulse'
                          : task.status === 'FAILED'
                            ? 'bg-red-500'
                            : 'bg-gray-400'
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[0.875rem] truncate">
                      {task.agent.name}: {task.label || task.task.slice(0, 60)}
                    </p>
                    <p className="text-[0.75rem] text-muted-foreground">
                      {task.status === 'SUCCEEDED' ? 'Voltooid'
                        : task.status === 'RUNNING' ? 'Bezig...'
                        : task.status === 'FAILED' ? 'Mislukt'
                        : task.status === 'QUEUED' ? 'Wachtrij'
                        : task.status.toLowerCase()} — {new Date(task.createdAt).toLocaleString('nl-NL', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
