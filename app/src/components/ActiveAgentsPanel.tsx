'use client';

import { useQuery } from '@tanstack/react-query';
import { Link } from '@/lib/router';
import { heartbeatsApi } from '@/lib/api/heartbeats';
import { queryKeys } from '@/lib/queryKeys';
import { cn } from '@/lib/utils';
import { Identity } from '@/components/Identity';
import type { HeartbeatRun } from '@/lib/paperclip-shared';

const MIN_DASHBOARD_RUNS = 4;

function isRunActive(run: HeartbeatRun): boolean {
  return run.status === 'queued' || run.status === 'running';
}

interface ActiveAgentsPanelProps {
  companyId: string;
}

export function ActiveAgentsPanel({ companyId }: ActiveAgentsPanelProps) {
  const { data: runs } = useQuery({
    queryKey: [...queryKeys.heartbeats(companyId), 'dashboard'],
    queryFn: () => heartbeatsApi.list(companyId, undefined, MIN_DASHBOARD_RUNS),
  });

  const visibleRuns = runs ?? [];

  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        Agents
      </h3>
      {visibleRuns.length === 0 ? (
        <div className="rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground">No recent agent runs.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
          {visibleRuns.map((run) => (
            <AgentRunCard
              key={run.id}
              run={run}
              isActive={isRunActive(run)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function AgentRunCard({
  run,
  isActive,
}: {
  run: HeartbeatRun;
  isActive: boolean;
}) {
  const agentName = run.agent?.name ?? run.agentId;
  const statusLabel = run.status.replace('_', ' ');

  return (
    <div
      className={cn(
        'flex h-[220px] flex-col overflow-hidden rounded-xl border shadow-sm',
        isActive
          ? 'border-cyan-500/25 bg-cyan-500/[0.04] shadow-[0_16px_40px_rgba(6,182,212,0.08)]'
          : 'border-border bg-background/70',
      )}
    >
      <div className="border-b border-border/60 px-3 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {isActive ? (
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-70" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-cyan-500" />
                </span>
              ) : (
                <span className="inline-flex h-2.5 w-2.5 rounded-full bg-muted-foreground/35" />
              )}
              <Identity name={agentName} size="sm" className="[&>span:last-child]:!text-[11px]" />
            </div>
            <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
              <span>{statusLabel}</span>
            </div>
          </div>

          <Link
            to={`/agents/${run.agentId}/runs/${run.id}`}
            className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-background/70 px-2 py-1 text-[10px] text-muted-foreground transition-colors hover:text-foreground"
          >
            Open run
          </Link>
        </div>

      </div>

      <div className="flex-1 p-3">
        <p className="text-xs text-muted-foreground">
          Live output is not yet wired for this view.
        </p>
      </div>
    </div>
  );
}
