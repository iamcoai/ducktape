'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useBreadcrumbs } from '@/context/BreadcrumbContext';
import { PageSkeleton } from '@/components/PageSkeleton';
import { EmptyState } from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Link } from '@/lib/router';
import { Terminal } from 'lucide-react';

type Workspace = {
  id: string;
  name: string;
  mode: string | null;
  strategyType: string | null;
  projectId: string | null;
  createdAt: string;
};

export default function ExecutionWorkspacesPage() {
  const { setBreadcrumbs } = useBreadcrumbs();
  const pathname = usePathname();
  const basePath = pathname?.startsWith('/agents') ? '/agents/workspaces' : '/execution-workspaces';
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setBreadcrumbs([{ label: 'Execution Workspaces', href: basePath }]);
  }, [basePath, setBreadcrumbs]);

  const { data, isLoading } = useQuery({
    queryKey: ['execution-workspaces'],
    queryFn: async () => {
      const res = await fetch('/api/paperclip/execution-workspaces');
      if (!res.ok) throw new Error('Workspaces laden mislukt');
      return res.json() as Promise<Workspace[]>;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      setError(null);
      const res = await fetch('/api/paperclip/execution-workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(payload.error ?? 'Workspace aanmaken mislukt');
      }
      return res.json() as Promise<Workspace>;
    },
    onSuccess: () => {
      setName('');
      queryClient.invalidateQueries({ queryKey: ['execution-workspaces'] });
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Workspace aanmaken mislukt');
    },
  });

  if (isLoading) {
    return <PageSkeleton variant="list" />;
  }

  if (!data) {
    return <EmptyState icon={Terminal} message="Geen workspaces beschikbaar." />;
  }

  return (
    <div className="space-y-6">
      <div className="border border-border p-4">
        <div className="text-sm font-semibold">Nieuwe workspace</div>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Workspace naam" />
          <Button onClick={() => createMutation.mutate()} disabled={!name || createMutation.isPending}>
            {createMutation.isPending ? 'Aanmaken...' : 'Aanmaken'}
          </Button>
        </div>
        {error && <div className="mt-2 text-xs text-destructive">{error}</div>}
      </div>

      <div className="space-y-2">
        {data.length === 0 ? (
          <EmptyState icon={Terminal} message="Nog geen workspaces." />
        ) : (
          data.map((workspace) => (
            <div key={workspace.id} className="border border-border p-3">
              <Link to={`${basePath}/${workspace.id}`} className="text-sm font-medium underline underline-offset-2">
                {workspace.name}
              </Link>
              <div className="text-xs text-muted-foreground">
                {workspace.mode ?? 'default'} · {workspace.strategyType ?? 'standard'}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
