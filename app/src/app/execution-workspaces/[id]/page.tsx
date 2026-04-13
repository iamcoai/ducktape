'use client';

import { useEffect } from 'react';
import { useParams, usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useBreadcrumbs } from '@/context/BreadcrumbContext';
import { PageSkeleton } from '@/components/PageSkeleton';
import { EmptyState } from '@/components/EmptyState';
import { Terminal } from 'lucide-react';

type Workspace = {
  id: string;
  name: string;
  mode: string | null;
  strategyType: string | null;
  projectId: string | null;
  sourceTaskId: string | null;
  cwd: string | null;
  repoUrl: string | null;
  branchName: string | null;
  createdAt: string;
};

export default function ExecutionWorkspaceDetailPage() {
  const params = useParams<{ id: string }>();
  const workspaceId = params.id;
  const { setBreadcrumbs } = useBreadcrumbs();
  const pathname = usePathname();
  const basePath = pathname?.startsWith('/agents') ? '/agents/workspaces' : '/execution-workspaces';

  useEffect(() => {
    setBreadcrumbs([{ label: 'Execution Workspaces', href: basePath }, { label: 'Detail' }]);
  }, [basePath, setBreadcrumbs]);

  const { data, isLoading } = useQuery({
    queryKey: ['execution-workspace', workspaceId],
    queryFn: async () => {
      const res = await fetch(`/api/execution-workspaces/${workspaceId}`);
      if (!res.ok) throw new Error('Workspace laden mislukt');
      return res.json() as Promise<Workspace>;
    },
  });

  if (isLoading) {
    return <PageSkeleton variant="detail" />;
  }

  if (!data) {
    return <EmptyState icon={Terminal} message="Workspace not found." />;
  }

  return (
    <div className="space-y-4">
      <div className="border border-border p-4">
        <div className="text-lg font-semibold">{data.name}</div>
        <div className="text-sm text-muted-foreground">
          {data.mode ?? 'default'} · {data.strategyType ?? 'standard'}
        </div>
      </div>
      <div className="border border-border p-4 text-sm">
        <div><span className="text-muted-foreground">Project:</span> {data.projectId ?? '—'}</div>
        <div><span className="text-muted-foreground">Source task:</span> {data.sourceTaskId ?? '—'}</div>
        <div><span className="text-muted-foreground">CWD:</span> {data.cwd ?? '—'}</div>
        <div><span className="text-muted-foreground">Repo:</span> {data.repoUrl ?? '—'}</div>
        <div><span className="text-muted-foreground">Branch:</span> {data.branchName ?? '—'}</div>
      </div>
    </div>
  );
}
