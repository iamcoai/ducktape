'use client';

import { useParams, usePathname } from 'next/navigation';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { LayoutGrid, List, GanttChart, Calendar } from 'lucide-react';

const views = [
  { key: 'board', label: 'Board', icon: LayoutGrid },
  { key: 'list', label: 'List', icon: List },
  { key: 'timeline', label: 'Timeline', icon: GanttChart },
  { key: 'calendar', label: 'Calendar', icon: Calendar },
];

export default function ProjectLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams();
  const pathname = usePathname();
  const projectId = params.projectId as string;

  const activeView = views.find(v =>
    pathname.endsWith(`/${v.key}`)
  )?.key || 'board';

  return (
    <div className="flex flex-col h-full">
      {/* View Switcher — horizontally scrollable on mobile */}
      <div className="overflow-x-auto border-b">
        <div className="flex items-center gap-[0.25rem] px-[1rem] pt-[0.5rem] pb-[0.5rem] min-w-max">
          {views.map((view) => {
            const Icon = view.icon;
            const isActive = activeView === view.key;
            return (
              <Link
                key={view.key}
                href={`/projects/${projectId}/${view.key}`}
                className={cn(
                  'flex items-center gap-[0.375rem] px-[0.75rem] py-[0.375rem] rounded-[var(--radius)] text-[0.8125rem] font-medium transition-colors whitespace-nowrap',
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                )}
              >
                <Icon className="h-[0.875rem] w-[0.875rem]" />
                {view.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* View Content */}
      <div className="flex-1 overflow-hidden">{children}</div>
    </div>
  );
}
