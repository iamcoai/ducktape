'use client';

import { useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useBreadcrumbs } from '@/context/BreadcrumbContext';
import { PageSkeleton } from '@/components/PageSkeleton';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { Target } from 'lucide-react';

type Goal = {
  id: string;
  title: string;
  description: string | null;
  level: string;
  status: string;
  parentId: string | null;
  ownerAgentId: string | null;
  createdAt: string;
  updatedAt: string;
};

export default function GoalDetailPage() {
  const params = useParams<{ id: string }>();
  const goalId = params.id;
  const { setBreadcrumbs } = useBreadcrumbs();

  useEffect(() => {
    setBreadcrumbs([{ label: 'Goals', href: '/goals' }, { label: 'Detail' }]);
  }, [setBreadcrumbs]);

  const { data, isLoading } = useQuery({
    queryKey: ['goal', goalId],
    queryFn: async () => {
      const res = await fetch(`/api/paperclip/goals/${goalId}`);
      if (!res.ok) throw new Error('Doel laden mislukt');
      return res.json() as Promise<Goal>;
    },
  });

  if (isLoading) {
    return <PageSkeleton variant="detail" />;
  }

  if (!data) {
    return <EmptyState icon={Target} message="Goal not found." />;
  }

  return (
    <div className="space-y-4">
      <div className="border border-border p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-lg font-semibold">{data.title}</div>
            {data.description && (
              <div className="text-sm text-muted-foreground">{data.description}</div>
            )}
          </div>
          <StatusBadge status={data.status} />
        </div>
        <div className="mt-3 text-sm text-muted-foreground">
          Level: {data.level} · Owner: {data.ownerAgentId ?? '—'}
        </div>
      </div>
    </div>
  );
}
