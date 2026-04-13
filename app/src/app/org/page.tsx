'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useBreadcrumbs } from '@/context/BreadcrumbContext';
import { useCompany } from '@/context/CompanyContext';
import { PageSkeleton } from '@/components/PageSkeleton';
import { EmptyState } from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { GitBranch } from 'lucide-react';

const STYLES = [
  { key: 'warmth', label: 'Warmth' },
  { key: 'monochrome', label: 'Monochrome' },
  { key: 'nebula', label: 'Nebula' },
  { key: 'circuit', label: 'Circuit' },
  { key: 'schematic', label: 'Schematic' },
];

export default function OrgPage() {
  const { setBreadcrumbs } = useBreadcrumbs();
  const { selectedCompanyId } = useCompany();
  const [style, setStyle] = useState('warmth');

  useEffect(() => {
    setBreadcrumbs([{ label: 'Org Chart' }]);
  }, [setBreadcrumbs]);

  const { data, isLoading } = useQuery({
    queryKey: ['org', style],
    queryFn: async () => {
      const res = await fetch(`/api/org.svg?style=${encodeURIComponent(style)}`);
      if (!res.ok) throw new Error('Org chart laden mislukt');
      return res.text();
    },
    enabled: !!selectedCompanyId,
  });

  if (!selectedCompanyId) {
    return <EmptyState icon={GitBranch} message="Select a company to view org chart." />;
  }

  if (isLoading) {
    return <PageSkeleton variant="org-chart" />;
  }

  if (!data) {
    return <EmptyState icon={GitBranch} message="Org chart is empty." />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {STYLES.map((item) => (
          <Button
            key={item.key}
            size="sm"
            variant={style === item.key ? 'default' : 'outline'}
            onClick={() => setStyle(item.key)}
            className={cn(style === item.key && 'shadow')}
          >
            {item.label}
          </Button>
        ))}
        <Button
          size="sm"
          variant="outline"
          onClick={() => window.open(`/api/org.svg?style=${encodeURIComponent(style)}`, '_blank')}
        >
          Open SVG
        </Button>
      </div>
      <div className="border border-border rounded-lg bg-muted/10 overflow-auto p-3">
        <div dangerouslySetInnerHTML={{ __html: data }} />
      </div>
    </div>
  );
}
