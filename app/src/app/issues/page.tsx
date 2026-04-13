'use client';

import { useEffect, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { issuesApi } from '@/lib/api/issues';
import { useCompany } from '@/context/CompanyContext';
import { useBreadcrumbs } from '@/context/BreadcrumbContext';
import { PageSkeleton } from '@/components/PageSkeleton';
import { EmptyState } from '@/components/EmptyState';
import { EntityRow } from '@/components/EntityRow';
import { PageTabBar } from '@/components/PageTabBar';
import { StatusBadge } from '@/components/StatusBadge';
import { Tabs } from '@/components/ui/tabs';
import { LayoutList } from 'lucide-react';

type FilterTab = 'all' | 'active' | 'backlog' | 'done' | 'recent';

function statusFilterForTab(tab: FilterTab): string | undefined {
  if (tab === 'active') return 'todo,in_progress,blocked';
  if (tab === 'backlog') return 'todo';
  if (tab === 'done') return 'done';
  return undefined;
}

export default function IssuesPage() {
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const router = useRouter();
  const pathname = usePathname();
  const basePath = pathname?.startsWith('/agents') ? '/agents/issues' : '/issues';
  const pathSegment = pathname?.split('/').pop() ?? 'all';
  const tab: FilterTab =
    pathSegment === 'all' || pathSegment === 'active' || pathSegment === 'backlog' || pathSegment === 'done' || pathSegment === 'recent'
      ? pathSegment
      : 'all';

  useEffect(() => {
    setBreadcrumbs([{ label: 'Issues' }]);
  }, [setBreadcrumbs]);

  const { data, isLoading } = useQuery({
    queryKey: ['issues', selectedCompanyId, tab],
    queryFn: () =>
      issuesApi.list(selectedCompanyId ?? '', {
        status: statusFilterForTab(tab),
      }),
    enabled: !!selectedCompanyId,
  });

  const issues = useMemo(() => {
    if (!data) return [];
    if (tab === 'recent') {
      return [...data].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }
    return data;
  }, [data, tab]);

  if (!selectedCompanyId) {
    return <EmptyState icon={LayoutList} message="Select a company to view issues." />;
  }

  if (isLoading) {
    return <PageSkeleton variant="issues-list" />;
  }

  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={(value) => router.push(`${basePath}/${value}`)}>
        <PageTabBar
          items={[
            { value: 'all', label: 'All' },
            { value: 'active', label: 'Active' },
            { value: 'backlog', label: 'Backlog' },
            { value: 'done', label: 'Done' },
            { value: 'recent', label: 'Recent' },
          ]}
        />
      </Tabs>

      <div className="border border-border">
        {issues.map((issue) => (
          <EntityRow
            key={issue.id}
            identifier={issue.identifier ?? issue.id.slice(0, 8)}
            title={issue.title}
            subtitle={issue.priority ? `Priority: ${issue.priority}` : 'Issue'}
            trailing={<StatusBadge status={issue.status} />}
            to={`/tasks/${issue.id}`}
          />
        ))}
        {issues.length === 0 && (
          <div className="p-4 text-sm text-muted-foreground">No issues found.</div>
        )}
      </div>
    </div>
  );
}
