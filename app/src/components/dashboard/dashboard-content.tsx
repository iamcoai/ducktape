'use client';

import { Bot, CheckSquare, MessageSquare, Coins, Plus, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const metrics = [
  { label: 'Active Agents', value: '4', change: '+1 today', icon: Bot, color: 'text-blue-500' },
  { label: 'Open Tasks', value: '12', change: '3 urgent', icon: CheckSquare, color: 'text-orange-500' },
  { label: 'Total Chats', value: '28', change: '+5 this week', icon: MessageSquare, color: 'text-green-500' },
  { label: 'Token Usage', value: '142K', change: '$3.24 today', icon: Coins, color: 'text-purple-500' },
];

const agentStatuses = [
  { name: 'Orchestrator', status: 'IDLE' as const, model: 'gpt-4o' },
  { name: 'Research Agent', status: 'RUNNING' as const, model: 'gpt-4o' },
  { name: 'Content Agent', status: 'IDLE' as const, model: 'claude-3.5-sonnet' },
  { name: 'Task Agent', status: 'IDLE' as const, model: 'gpt-4o-mini' },
  { name: 'Knowledge Agent', status: 'ERROR' as const, model: 'gpt-4o' },
];

const recentActivity = [
  { action: 'Research Agent completed web analysis', time: '2 min ago', type: 'agent' },
  { action: 'New task created: "Update landing page"', time: '15 min ago', type: 'task' },
  { action: 'Chat session with Content Agent', time: '1 hour ago', type: 'chat' },
  { action: 'Knowledge document updated: "Brand Guidelines"', time: '2 hours ago', type: 'knowledge' },
  { action: 'Analytics report generated', time: '3 hours ago', type: 'analytics' },
];

const statusColors = {
  IDLE: 'bg-emerald-500',
  RUNNING: 'bg-blue-500 animate-pulse',
  ERROR: 'bg-red-500',
};

export function DashboardContent() {
  return (
    <div className="flex flex-col gap-[1.5rem]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[1.75rem] font-bold tracking-tight">Dashboard</h1>
          <p className="text-[0.875rem] text-muted-foreground">
            Welcome back. Here is your workspace overview.
          </p>
        </div>
        <div className="flex gap-[0.5rem]">
          <Button asChild size="sm">
            <Link href="/chat">
              <Plus className="h-[1rem] w-[1rem] mr-[0.25rem]" /> New Chat
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/kanban">
              <Plus className="h-[1rem] w-[1rem] mr-[0.25rem]" /> New Task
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

      {/* Agent Status + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-[1.5rem]">
        {/* Agent Status */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-[1rem]">Agent Status</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/agents">
                View all <ArrowRight className="h-[0.875rem] w-[0.875rem] ml-[0.25rem]" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-[0.75rem]">
              {agentStatuses.map((agent) => (
                <div
                  key={agent.name}
                  className="flex items-center justify-between rounded-[var(--radius)] border p-[0.75rem]"
                >
                  <div className="flex items-center gap-[0.75rem]">
                    <div className={`h-[0.5rem] w-[0.5rem] rounded-full ${statusColors[agent.status]}`} />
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

        {/* Recent Activity */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-[1rem]">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-[0.75rem]">
              {recentActivity.map((item, i) => (
                <div
                  key={i}
                  className="flex items-start gap-[0.75rem] rounded-[var(--radius)] border p-[0.75rem]"
                >
                  <div className="h-[0.5rem] w-[0.5rem] rounded-full bg-primary mt-[0.375rem] shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[0.875rem] truncate">{item.action}</p>
                    <p className="text-[0.75rem] text-muted-foreground">{item.time}</p>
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
