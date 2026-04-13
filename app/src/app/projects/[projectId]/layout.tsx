'use client';

/**
 * Project detail layout — myDrive style.
 *
 * Top bar:
 *   ← Projecten   |   [PRX] Project Naam   ●Status   • Klant: ...
 *
 * Tab bar:
 *   Dashboard | Board | Lijst | Timeline | Kalender |
 *   Kennis | Agents | Team | Uren | Klant
 */

import React, { useEffect, useState } from 'react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  LayoutDashboard,
  LayoutGrid,
  List as ListIcon,
  GanttChart,
  Calendar as CalendarIcon,
  BookOpen,
  Bot,
  Users as UsersIcon,
  Clock,
  Briefcase,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProjectHeader {
  id: string;
  name: string;
  prefix: string;
  status: 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED';
  color: string;
  description: string | null;
  contact: { id: string; name: string } | null;
  manager: { id: string; name: string | null; email: string } | null;
}

const STATUS_LABEL: Record<ProjectHeader['status'], string> = {
  ACTIVE: 'Actief',
  ON_HOLD: 'On hold',
  COMPLETED: 'Voltooid',
  ARCHIVED: 'Gearchiveerd',
};

const STATUS_DOT_COLOR: Record<ProjectHeader['status'], string> = {
  ACTIVE: 'bg-green-500',
  ON_HOLD: 'bg-amber-500',
  COMPLETED: 'bg-blue-500',
  ARCHIVED: 'bg-gray-400',
};

const TABS = [
  { key: '', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'board', label: 'Board', icon: LayoutGrid },
  { key: 'list', label: 'Lijst', icon: ListIcon },
  { key: 'timeline', label: 'Timeline', icon: GanttChart },
  { key: 'calendar', label: 'Kalender', icon: CalendarIcon },
  { key: 'kennis', label: 'Kennis', icon: BookOpen },
  { key: 'agents', label: 'Agents', icon: Bot },
  { key: 'team', label: 'Team', icon: UsersIcon },
  { key: 'uren', label: 'Uren', icon: Clock },
  { key: 'klant', label: 'Klant', icon: Briefcase },
];

export default function ProjectLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams();
  const pathname = usePathname();
  const router = useRouter();
  const projectId = params.projectId as string;
  const [project, setProject] = useState<ProjectHeader | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/projects/${projectId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) setProject(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  // Determine active tab
  const segments = pathname.split('/').filter(Boolean);
  const trailing = segments[segments.length - 1];
  const isProjectRoot = trailing === projectId;
  const activeKey = isProjectRoot ? '' : trailing;

  return (
    <div className="flex flex-col h-full bg-[#fafbfd]">
      {/* ================ Header ================ */}
      <div className="border-b bg-white px-[1.5rem] py-[0.875rem] flex items-center gap-[1rem]">
        <button
          type="button"
          onClick={() => router.push('/projects')}
          className="text-gray-primary hover:text-foreground"
          aria-label="Terug naar projecten"
        >
          <ArrowLeft className="h-[1.125rem] w-[1.125rem]" />
        </button>
        {project ? (
          <>
            <span
              className="h-[2.25rem] w-[2.25rem] rounded-md flex items-center justify-center text-white text-[0.75rem] font-bold shrink-0"
              style={{ background: project.color }}
            >
              {project.prefix}
            </span>
            <div className="flex flex-col min-w-0">
              <div className="text-[0.9375rem] font-semibold truncate">
                {project.name}
              </div>
              <div className="flex items-center gap-[0.625rem] text-[0.6875rem] text-gray-primary">
                <span className="inline-flex items-center gap-[0.25rem]">
                  <span
                    className={cn(
                      'h-[0.375rem] w-[0.375rem] rounded-full',
                      STATUS_DOT_COLOR[project.status]
                    )}
                  />
                  {STATUS_LABEL[project.status]}
                </span>
                {project.contact && (
                  <span className="truncate">
                    Klant: <strong>{project.contact.name}</strong>
                  </span>
                )}
                {project.manager && (
                  <span className="truncate">
                    Manager:{' '}
                    <strong>
                      {project.manager.name ?? project.manager.email}
                    </strong>
                  </span>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="text-[0.8125rem] text-gray-primary">Project laden…</div>
        )}
      </div>

      {/* ================ Tab bar ================ */}
      <div className="border-b bg-white overflow-x-auto">
        <div className="flex items-center gap-[0.125rem] px-[1.5rem] py-[0.5rem] min-w-max">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive =
              tab.key === '' ? activeKey === '' : activeKey === tab.key;
            const href = tab.key
              ? `/projects/${projectId}/${tab.key}`
              : `/projects/${projectId}`;
            return (
              <Link
                key={tab.key || 'dashboard'}
                href={href}
                className={cn(
                  'flex items-center gap-[0.375rem] px-[0.75rem] py-[0.375rem] rounded-md text-[0.8125rem] font-medium transition-colors whitespace-nowrap',
                  isActive
                    ? 'bg-[#f6f5fd] text-primary'
                    : 'text-gray-primary hover:bg-[#f6f5fd] hover:text-foreground'
                )}
              >
                <Icon className="h-[0.875rem] w-[0.875rem]" />
                {tab.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* ================ Tab content ================ */}
      <div className="flex-1 overflow-hidden">{children}</div>
    </div>
  );
}
