'use client';

import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useBreadcrumbs } from '@/context/BreadcrumbContext';
import { PageSkeleton } from '@/components/PageSkeleton';
import { EmptyState } from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { BookOpen } from 'lucide-react';

type CompanySkill = {
  id: string;
  key: string;
  slug: string;
  name: string;
  description: string | null;
  markdown: string;
  createdAt: string;
};

export default function SkillsPage() {
  const { setBreadcrumbs } = useBreadcrumbs();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [markdown, setMarkdown] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setBreadcrumbs([{ label: 'Skills' }]);
  }, [setBreadcrumbs]);

  const { data, isLoading } = useQuery({
    queryKey: ['skills'],
    queryFn: async () => {
      const res = await fetch('/api/paperclip/skills');
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(payload.error ?? 'Skills laden mislukt');
      }
      return res.json() as Promise<CompanySkill[]>;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      setError(null);
      const res = await fetch('/api/paperclip/skills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description, markdown }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(payload.error ?? 'Skill aanmaken mislukt');
      }
      return res.json() as Promise<CompanySkill>;
    },
    onSuccess: () => {
      setName('');
      setDescription('');
      setMarkdown('');
      queryClient.invalidateQueries({ queryKey: ['skills'] });
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Skill aanmaken mislukt');
    },
  });

  if (isLoading) {
    return <PageSkeleton variant="list" />;
  }

  if (!data) {
    return <EmptyState icon={BookOpen} message="Geen skills beschikbaar." />;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
      <div className="space-y-3">
        {data.length === 0 ? (
          <EmptyState icon={BookOpen} message="Nog geen skills." />
        ) : (
          data.map((skill) => (
            <div key={skill.id} className="border border-border p-3">
              <div className="text-sm font-medium">{skill.name}</div>
              {skill.description && (
                <div className="text-xs text-muted-foreground">{skill.description}</div>
              )}
              <div className="mt-2 text-xs text-muted-foreground">{skill.key}</div>
            </div>
          ))
        )}
      </div>

      <div className="border border-border p-4">
        <div className="text-sm font-semibold">Nieuwe skill</div>
        <div className="mt-3 space-y-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Naam" />
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Beschrijving" />
          <Textarea value={markdown} onChange={(e) => setMarkdown(e.target.value)} placeholder="Markdown inhoud" rows={8} />
          {error && <div className="text-xs text-destructive">{error}</div>}
          <Button onClick={() => createMutation.mutate()} disabled={!name || !markdown || createMutation.isPending}>
            {createMutation.isPending ? 'Aanmaken...' : 'Skill aanmaken'}
          </Button>
        </div>
      </div>
    </div>
  );
}
