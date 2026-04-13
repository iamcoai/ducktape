'use client';

import { useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useBreadcrumbs } from '@/context/BreadcrumbContext';
import { PageSkeleton } from '@/components/PageSkeleton';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { Clock } from 'lucide-react';

type Routine = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  assigneeAgent?: { id: string; name: string | null } | null;
  triggers: Array<{
    id: string;
    kind: string;
    label: string | null;
    cronExpression: string | null;
    enabled: boolean;
    nextRunAt: string | null;
    lastFiredAt: string | null;
  }>;
};

type RoutineRun = {
  id: string;
  status: string;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  error: string | null;
};

export default function RoutineDetailPage() {
  const params = useParams<{ id: string }>();
  const routineId = params.id;
  const { setBreadcrumbs } = useBreadcrumbs();

  useEffect(() => {
    setBreadcrumbs([{ label: 'Routines', href: '/routines' }, { label: 'Detail' }]);
  }, [setBreadcrumbs]);

  const { data: routine, isLoading } = useQuery({
    queryKey: ['routine', routineId],
    queryFn: async () => {
      const res = await fetch(`/api/routines/${routineId}`);
      if (!res.ok) throw new Error('Routine laden mislukt');
      return res.json() as Promise<Routine>;
    },
  });

  const { data: runs } = useQuery({
    queryKey: ['routine-runs', routineId],
    queryFn: async () => {
      const res = await fetch(`/api/routines/${routineId}/runs`);
      if (!res.ok) return [];
      return res.json() as Promise<RoutineRun[]>;
    },
    enabled: !!routineId,
  });

  if (isLoading) {
    return <PageSkeleton variant="detail" />;
  }

  if (!routine) {
    return <EmptyState icon={Clock} message="Routine not found." />;
  }

  return (
    <div className="space-y-6">
      <div className="border border-border p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-lg font-semibold">{routine.title}</div>
            {routine.description && (
              <div className="text-sm text-muted-foreground">{routine.description}</div>
            )}
          </div>
          <StatusBadge status={routine.status} />
        </div>
        <div className="mt-3 text-sm text-muted-foreground">
          Priority: {routine.priority} · Assignee: {routine.assigneeAgent?.name ?? 'Unassigned'}
        </div>
      </div>

      <div className="border border-border p-4">
        <div className="text-sm font-semibold">Triggers</div>
        <div className="mt-2 space-y-2">
          {routine.triggers.length === 0 ? (
            <div className="text-sm text-muted-foreground">No triggers.</div>
          ) : (
            routine.triggers.map((trigger) => (
              <div key={trigger.id} className="flex items-center justify-between border border-border p-2">
                <div>
                  <div className="text-sm font-medium">{trigger.label || trigger.kind}</div>
                  <div className="text-xs text-muted-foreground">{trigger.cronExpression || 'manual'}</div>
                </div>
                <StatusBadge status={trigger.enabled ? 'active' : 'paused'} />
              </div>
            ))
          )}
        </div>
      </div>

      <div className="border border-border p-4">
        <div className="text-sm font-semibold">Recent runs</div>
        <div className="mt-2 space-y-2">
          {runs && runs.length > 0 ? (
            runs.map((run) => (
              <div key={run.id} className="flex items-center justify-between border border-border p-2">
                <div>
                  <div className="text-sm font-medium">{run.id.slice(0, 8)}</div>
                  <div className="text-xs text-muted-foreground">{new Date(run.createdAt).toLocaleString()}</div>
                </div>
                <StatusBadge status={run.status} />
              </div>
            ))
          ) : (
            <div className="text-sm text-muted-foreground">No runs yet.</div>
          )}
        </div>
      </div>
    </div>
  );
}
