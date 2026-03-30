import Link from 'next/link';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Bot,
  CheckSquare,
  MessageSquare,
  Coins,
  Plus,
  ListPlus,
  Rocket,
  Clock,
  AlertCircle,
  UserPlus,
  FileText,
} from 'lucide-react';

/* ------------------------------------------------------------------ */
/*  Static mock data — replace with real fetches / DB queries later    */
/* ------------------------------------------------------------------ */

const metrics = [
  { label: 'Active Agents', value: 7, icon: Bot, delta: '+2 this week' },
  { label: 'Open Tasks', value: 23, icon: CheckSquare, delta: '5 due today' },
  { label: 'Total Chats', value: 148, icon: MessageSquare, delta: '+12 today' },
  { label: 'Token Usage', value: '1.2M', icon: Coins, delta: '68% of quota' },
] as const;

type AgentStatus = 'idle' | 'running' | 'error';

interface Agent {
  name: string;
  status: AgentStatus;
  description: string;
}

const agents: Agent[] = [
  { name: 'Research Agent', status: 'running', description: 'Crawling documentation' },
  { name: 'Code Review', status: 'idle', description: 'Awaiting PR' },
  { name: 'Data Pipeline', status: 'running', description: 'Processing batch #42' },
  { name: 'Support Bot', status: 'idle', description: 'Monitoring inbox' },
  { name: 'QA Agent', status: 'error', description: 'Rate-limit exceeded' },
  { name: 'Deploy Agent', status: 'idle', description: 'Standing by' },
];

interface ActivityItem {
  id: number;
  message: string;
  time: string;
  icon: typeof Clock;
}

const recentActivity: ActivityItem[] = [
  { id: 1, message: 'Research Agent completed web crawl', time: '2 min ago', icon: Bot },
  { id: 2, message: 'New task created: "Update API docs"', time: '8 min ago', icon: ListPlus },
  { id: 3, message: 'QA Agent encountered a rate-limit error', time: '15 min ago', icon: AlertCircle },
  { id: 4, message: 'Alice joined the workspace', time: '1 hr ago', icon: UserPlus },
  { id: 5, message: 'Knowledge base updated with 3 new files', time: '2 hr ago', icon: FileText },
];

/* ------------------------------------------------------------------ */
/*  Status dot helper                                                  */
/* ------------------------------------------------------------------ */

const statusStyles: Record<AgentStatus, string> = {
  idle: 'bg-emerald-500',
  running: 'bg-blue-500 animate-pulse',
  error: 'bg-red-500',
};

const statusLabels: Record<AgentStatus, string> = {
  idle: 'Idle',
  running: 'Running',
  error: 'Error',
};

const statusBadgeVariant: Record<AgentStatus, 'success' | 'default' | 'destructive'> = {
  idle: 'success',
  running: 'default',
  error: 'destructive',
};

/* ------------------------------------------------------------------ */
/*  Page (Server Component)                                            */
/* ------------------------------------------------------------------ */

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-[1.5rem] p-[1.5rem] md:p-[2rem]">
      {/* ---------- Header ---------- */}
      <div>
        <h1 className="text-[1.75rem] font-bold tracking-tight">Dashboard</h1>
        <p className="text-[0.875rem] text-muted-foreground">
          Overview of your SOLARIF workspace.
        </p>
      </div>

      {/* ---------- Metric cards ---------- */}
      <div className="grid gap-[1rem] sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <Card key={m.label}>
              <CardHeader className="flex flex-row items-center justify-between pb-[0.5rem]">
                <CardTitle className="text-[0.875rem] font-medium text-muted-foreground">
                  {m.label}
                </CardTitle>
                <Icon className="h-[1rem] w-[1rem] text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-[1.75rem] font-bold">{m.value}</div>
                <p className="text-[0.75rem] text-muted-foreground">{m.delta}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* ---------- Agent Status + Recent Activity ---------- */}
      <div className="grid gap-[1rem] lg:grid-cols-2">
        {/* Agent Status */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[1.125rem]">Agent Status</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-[0.75rem] sm:grid-cols-2">
            {agents.map((agent) => (
              <div
                key={agent.name}
                className="flex items-start gap-[0.75rem] rounded-[var(--radius)] border p-[0.75rem]"
              >
                <span
                  className={`mt-[0.375rem] h-[0.5rem] w-[0.5rem] shrink-0 rounded-full ${statusStyles[agent.status]}`}
                  aria-label={statusLabels[agent.status]}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-[0.5rem]">
                    <span className="truncate text-[0.875rem] font-medium">
                      {agent.name}
                    </span>
                    <Badge variant={statusBadgeVariant[agent.status]} className="text-[0.625rem]">
                      {statusLabels[agent.status]}
                    </Badge>
                  </div>
                  <p className="truncate text-[0.75rem] text-muted-foreground">
                    {agent.description}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[1.125rem]">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-[0.75rem]">
              {recentActivity.map((item) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.id}
                    className="flex items-start gap-[0.75rem] text-[0.875rem]"
                  >
                    <Icon className="mt-[0.125rem] h-[1rem] w-[1rem] shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="leading-snug">{item.message}</p>
                      <span className="text-[0.75rem] text-muted-foreground">
                        {item.time}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* ---------- Quick Actions ---------- */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[1.125rem]">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-[0.75rem]">
          <Button asChild>
            <Link href="/chat">
              <Plus className="mr-[0.5rem] h-[1rem] w-[1rem]" />
              New Chat
            </Link>
          </Button>
          <Button variant="secondary" asChild>
            <Link href="/kanban">
              <ListPlus className="mr-[0.5rem] h-[1rem] w-[1rem]" />
              New Task
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/agents">
              <Rocket className="mr-[0.5rem] h-[1rem] w-[1rem]" />
              Launch Agent
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
