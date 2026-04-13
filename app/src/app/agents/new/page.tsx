'use client';

import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { agentsApi } from '@/lib/api/agents';
import { useBreadcrumbs } from '@/context/BreadcrumbContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PageSkeleton } from '@/components/PageSkeleton';

type AgentRow = {
  id: string;
  name: string;
};

export default function NewAgentPage() {
  const { setBreadcrumbs } = useBreadcrumbs();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [role, setRole] = useState('general');
  const [reportsTo, setReportsTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setBreadcrumbs([{ label: 'Agents', href: '/agents' }, { label: 'New' }]);
  }, [setBreadcrumbs]);

  const { data: agents, isLoading } = useQuery({
    queryKey: ['agents', 'list'],
    queryFn: () => agentsApi.list('') as Promise<AgentRow[]>,
  });

  const mutation = useMutation({
    mutationFn: async () => {
      setError(null);
      const res = await fetch('/api/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description,
          systemPrompt: `You are ${name}.`,
          role,
          reportsTo,
        }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(payload.error ?? 'Agent aanmaken mislukt');
      }
      return res.json();
    },
    onSuccess: (agent) => {
      queryClient.invalidateQueries({ queryKey: ['agents'] });
      router.push(`/agents/${agent.id}`);
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Agent aanmaken mislukt');
    },
  });

  if (isLoading) {
    return <PageSkeleton variant="detail" />;
  }

  return (
    <div className="space-y-4 max-w-xl">
      <div className="border border-border p-4 space-y-3">
        <div className="text-sm font-semibold">Nieuwe agent</div>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Naam" />
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Beschrijving" rows={4} />
        <Select value={role} onValueChange={(value) => setRole(value)}>
          <SelectTrigger>
            <SelectValue placeholder="Rol" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="general">General</SelectItem>
            <SelectItem value="ceo">CEO</SelectItem>
            <SelectItem value="cto">CTO</SelectItem>
            <SelectItem value="cmo">CMO</SelectItem>
            <SelectItem value="cfo">CFO</SelectItem>
            <SelectItem value="coo">COO</SelectItem>
          </SelectContent>
        </Select>
        <Select value={reportsTo ?? ''} onValueChange={(value) => setReportsTo(value || null)}>
          <SelectTrigger>
            <SelectValue placeholder="Reports to (optioneel)" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Geen</SelectItem>
            {(agents ?? []).map((agent) => (
              <SelectItem key={agent.id} value={agent.id}>{agent.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {error && <div className="text-xs text-destructive">{error}</div>}
        <Button onClick={() => mutation.mutate()} disabled={!name || mutation.isPending}>
          {mutation.isPending ? 'Aanmaken...' : 'Agent aanmaken'}
        </Button>
      </div>
    </div>
  );
}
