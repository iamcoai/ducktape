'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, Bot, Clock3, Loader2, TerminalSquare } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

type RunDetail = {
  id: string;
  status: string;
  invocationSource: string;
  triggerDetail: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  error: string | null;
  errorCode: string | null;
  exitCode: number | null;
  promptTokens: number;
  completionTokens: number;
  costCents: number;
  agent: {
    id: string;
    name: string;
    role: string;
    icon: string | null;
    status: string;
  };
  checkedOutTasks: Array<{
    id: string;
    task: string;
    label: string | null;
    status: string;
    createdAt: string;
    updatedAt: string;
  }>;
  retryOfRun: {
    id: string;
    status: string;
    createdAt: string;
  } | null;
  recentApprovals: Array<{
    id: string;
    type: string;
    status: string;
    payload: Record<string, unknown> | null;
    createdAt: string;
    updatedAt: string;
    decisionNote: string | null;
  }>;
};

type RunEvent = {
  id: string | number;
  seq: number;
  eventType: string;
  stream: string | null;
  level: string | null;
  color: string | null;
  message: string | null;
  payload: string | null;
  createdAt: string;
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'zojuist';
  if (mins < 60) return `${mins} min geleden`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} uur geleden`;
  return `${Math.floor(hours / 24)} dagen geleden`;
}

function badgeVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' {
  const normalized = status.toLowerCase();
  if (normalized === 'done' || normalized === 'succeeded') return 'success';
  if (normalized === 'failed' || normalized === 'error' || normalized === 'cancelled') return 'destructive';
  if (normalized === 'running' || normalized === 'queued') return 'default';
  return 'outline';
}

export default function AgentRunDetailPage() {
  const params = useParams<{ id: string; runId: string }>();
  const { id: agentId, runId } = params;

  const { data: run, isLoading, error } = useQuery<RunDetail>({
    queryKey: ['heartbeat-run-detail', runId],
    queryFn: async () => {
      const res = await fetch(`/api/paperclip/heartbeat-runs/${runId}`);
      if (!res.ok) throw new Error('Run laden mislukt');
      return res.json();
    },
  });

  const { data: events = [], isLoading: eventsLoading } = useQuery<RunEvent[]>({
    queryKey: ['heartbeat-run-events-detail', runId],
    queryFn: async () => {
      const res = await fetch(`/api/paperclip/heartbeat-runs/${runId}/events`);
      if (!res.ok) throw new Error('Run events laden mislukt');
      return res.json();
    },
    enabled: Boolean(runId),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[20rem]">
        <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !run) {
    return (
      <div className="flex flex-col gap-[1rem]">
        <Link href="/agents" className="inline-flex items-center gap-[0.25rem] text-[0.875rem] text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-[0.875rem] w-[0.875rem]" /> Terug naar agents
        </Link>
        <Card>
          <CardContent className="p-[1.5rem] flex items-center gap-[0.75rem] text-destructive">
            <AlertCircle className="h-[1rem] w-[1rem]" />
            Run niet beschikbaar.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-[1rem]">
      <div className="flex items-start justify-between gap-[1rem]">
        <div>
          <Link href="/agents" className="inline-flex items-center gap-[0.25rem] text-[0.875rem] text-muted-foreground hover:text-foreground mb-[0.75rem]">
            <ArrowLeft className="h-[0.875rem] w-[0.875rem]" /> Terug naar agents
          </Link>
          <h1 className="text-[1.5rem] font-bold tracking-tight">Heartbeat Run {run.id.slice(0, 8)}</h1>
          <p className="text-[0.875rem] text-muted-foreground">
            {run.agent.name} · {run.invocationSource} · {timeAgo(run.createdAt)}
          </p>
        </div>
        <Badge variant={badgeVariant(run.status)}>{run.status}</Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-[1rem]">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-[1rem]">Run Transcript</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[28rem] rounded-[var(--radius)] border p-[1rem]">
              {eventsLoading ? (
                <div className="flex items-center gap-[0.5rem] text-muted-foreground text-[0.875rem]">
                  <Loader2 className="h-[0.875rem] w-[0.875rem] animate-spin" /> Laden...
                </div>
              ) : events.length === 0 ? (
                <p className="text-[0.875rem] text-muted-foreground">Geen run events beschikbaar.</p>
              ) : (
                <div className="space-y-[0.75rem]">
                  {events.map((event) => (
                    <div key={String(event.id)} className="rounded-[var(--radius)] border p-[0.75rem]">
                      <div className="flex items-center justify-between gap-[0.75rem]">
                        <div className="flex items-center gap-[0.5rem]">
                          <TerminalSquare className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                          <span className="text-[0.8125rem] font-medium">{event.eventType}</span>
                        </div>
                        <span className="text-[0.75rem] text-muted-foreground">#{event.seq}</span>
                      </div>
                      {event.message ? (
                        <p className="mt-[0.5rem] whitespace-pre-wrap text-[0.8125rem]">{event.message}</p>
                      ) : null}
                      {event.payload ? (
                        <pre className="mt-[0.5rem] whitespace-pre-wrap text-[0.75rem] text-muted-foreground">{event.payload}</pre>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-[1rem]">Meta</CardTitle>
          </CardHeader>
          <CardContent className="space-y-[0.75rem] text-[0.875rem]">
            <div className="flex items-center justify-between gap-[0.75rem]">
              <span className="text-muted-foreground">Agent</span>
              <span className="inline-flex items-center gap-[0.375rem]"><Bot className="h-[0.875rem] w-[0.875rem]" />{run.agent.name}</span>
            </div>
            <div className="flex items-center justify-between gap-[0.75rem]">
              <span className="text-muted-foreground">Source</span>
              <span>{run.invocationSource}</span>
            </div>
            <div className="flex items-center justify-between gap-[0.75rem]">
              <span className="text-muted-foreground">Started</span>
              <span>{run.startedAt ? timeAgo(run.startedAt) : 'Niet gestart'}</span>
            </div>
            <div className="flex items-center justify-between gap-[0.75rem]">
              <span className="text-muted-foreground">Finished</span>
              <span>{run.finishedAt ? timeAgo(run.finishedAt) : 'Nog actief'}</span>
            </div>
            <div className="flex items-center justify-between gap-[0.75rem]">
              <span className="text-muted-foreground">Tokens</span>
              <span>{run.promptTokens} / {run.completionTokens}</span>
            </div>
            <div className="flex items-center justify-between gap-[0.75rem]">
              <span className="text-muted-foreground">Cost</span>
              <span>EUR {(run.costCents / 100).toFixed(2)}</span>
            </div>
            {run.error ? (
              <div className="rounded-[var(--radius)] border border-destructive/30 bg-destructive/10 p-[0.75rem] text-[0.8125rem] text-destructive">
                {run.error}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-[1rem]">Checked Out Tasks</CardTitle>
        </CardHeader>
        <CardContent>
          {run.checkedOutTasks.length === 0 ? (
            <p className="text-[0.875rem] text-muted-foreground">Geen gekoppelde tasks.</p>
          ) : (
            <div className="space-y-[0.75rem]">
              {run.checkedOutTasks.map((task) => (
                <Link key={task.id} href={`/tasks/${task.id}`} className="block rounded-[var(--radius)] border p-[0.75rem] hover:bg-accent/50 transition-colors">
                  <div className="flex items-center justify-between gap-[0.75rem]">
                    <div>
                      <p className="text-[0.875rem] font-medium">{task.label || task.task}</p>
                      <p className="text-[0.75rem] text-muted-foreground">{task.id.slice(0, 8)} · {timeAgo(task.updatedAt)}</p>
                    </div>
                    <Badge variant={badgeVariant(task.status)}>{task.status}</Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-[1rem]">Linked Approvals</CardTitle>
        </CardHeader>
        <CardContent>
          {run.recentApprovals.length === 0 ? (
            <p className="text-[0.875rem] text-muted-foreground">Geen recente approvals voor deze agent.</p>
          ) : (
            <div className="space-y-[0.75rem]">
              {run.recentApprovals.map((approval) => (
                <Link key={approval.id} href="/approvals" className="block rounded-[var(--radius)] border p-[0.75rem] hover:bg-accent/50 transition-colors">
                  <div className="flex items-center justify-between gap-[0.75rem]">
                    <div>
                      <p className="text-[0.875rem] font-medium">{approval.type}</p>
                      <p className="text-[0.75rem] text-muted-foreground">{timeAgo(approval.createdAt)}</p>
                    </div>
                    <Badge variant={badgeVariant(approval.status)}>{approval.status}</Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
