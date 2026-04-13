'use client';

import { usePathname } from 'next/navigation';
import { Link } from '@/lib/router';
import { cn } from '@/lib/utils';

const TABS = [
  { key: 'agents', label: 'Agents', href: '/agents' },
  { key: 'org', label: 'Org Chart', href: '/agents/org' },
  { key: 'activity', label: 'Activity', href: '/agents/activity' },
  { key: 'costs', label: 'Costs', href: '/agents/costs' },
  { key: 'issues', label: 'Issues', href: '/agents/issues' },
  { key: 'skills', label: 'Skills', href: '/agents/skills' },
  { key: 'workspaces', label: 'Workspaces', href: '/agents/workspaces' },
  { key: 'new', label: 'New Agent', href: '/agents/new' },
];

function resolveActiveTab(pathname: string | null): string {
  if (!pathname) return 'agents';
  const segments = pathname.split('/').filter(Boolean);
  const section = segments[1] ?? '';
  if (!section) return 'agents';
  if (['all', 'active', 'paused', 'error'].includes(section)) return 'agents';
  if (section.length > 0 && segments.length >= 2 && segments[0] === 'agents') {
    if (section === 'org') return 'org';
    if (section === 'activity') return 'activity';
    if (section === 'costs') return 'costs';
    if (section === 'issues') return 'issues';
    if (section === 'skills') return 'skills';
    if (section === 'workspaces') return 'workspaces';
    if (section === 'new') return 'new';
    return 'agents';
  }
  return 'agents';
}

export default function AgentsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const active = resolveActiveTab(pathname);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 border border-border p-2">
        {TABS.map((tab) => (
          <Link
            key={tab.key}
            to={tab.href}
            className={cn(
              'rounded px-3 py-1.5 text-sm transition-colors',
              active === tab.key
                ? 'bg-accent text-foreground'
                : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground',
            )}
          >
            {tab.label}
          </Link>
        ))}
      </div>
      {children}
    </div>
  );
}
