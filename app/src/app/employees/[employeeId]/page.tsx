'use client';

/**
 * Employee detail page — Drive style with tabs.
 *
 * Single page with internal tab switcher (Profiel / Projecten / Skills / Uren).
 * Synced to /api/employees, /api/employees/[id]/projects, /api/employees/[id]/timesheets.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  User as UserIcon,
  Briefcase,
  Star,
  Clock,
  Mail,
  Phone,
  Building2,
  Calendar,
  Crown,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatRelativeTime } from '@/lib/knowledge/file-utils';

interface EmployeeDetail {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  status: 'active' | 'archived';
  avatar: string | null;
  startDate: string | null;
  notes: string | null;
  address: string | null;
  emergencyContact: string | null;
  emergencyPhone: string | null;
  department: { id: string; name: string } | null;
  manager: { id: string; name: string; avatar: string | null } | null;
  jobPosition: { id: string; title: string } | null;
  user: { id: string; name: string | null; email: string; role: string; aiEnabled: boolean } | null;
  skills: Array<{ id: string; name: string; level: string }>;
  directReports?: Array<{ id: string; name: string; jobTitle: string | null }>;
  createdAt: string;
  updatedAt: string;
}

interface ProjectsResponse {
  rows: Array<{
    id: string;
    role: string;
    allocatedHoursWeekly: number;
    capacityPercent: number;
    project: {
      id: string;
      name: string;
      prefix: string;
      color: string;
      status: string;
      description: string | null;
    };
  }>;
  totals: { projects: number; allocatedHoursWeekly: number; fteEquivalent: number };
}

interface TimesheetsResponse {
  rows: Array<{
    id: string;
    date: string;
    hours: number;
    description: string | null;
    status: string;
    project: { id: string; name: string; prefix: string; color: string };
    task: { id: string; title: string } | null;
  }>;
  byProject: Array<{
    projectId: string;
    projectName: string;
    prefix: string;
    color: string;
    totalHours: number;
  }>;
  totals: { hours: number; count: number };
}

type Tab = 'profiel' | 'projecten' | 'skills' | 'uren';

const TABS: Array<{ key: Tab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'profiel', label: 'Profiel', icon: UserIcon },
  { key: 'projecten', label: 'Projecten', icon: Briefcase },
  { key: 'skills', label: 'Skills', icon: Star },
  { key: 'uren', label: 'Uren', icon: Clock },
];

export default function EmployeeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const employeeId = params.employeeId as string;
  const [employee, setEmployee] = useState<EmployeeDetail | null>(null);
  const [projects, setProjects] = useState<ProjectsResponse | null>(null);
  const [timesheets, setTimesheets] = useState<TimesheetsResponse | null>(null);
  const [tab, setTab] = useState<Tab>('profiel');
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, pRes, tRes] = await Promise.all([
        fetch(`/api/employees/${employeeId}`),
        fetch(`/api/employees/${employeeId}/projects`),
        fetch(`/api/employees/${employeeId}/timesheets`),
      ]);
      if (eRes.ok) setEmployee(await eRes.json());
      if (pRes.ok) setProjects(await pRes.json());
      if (tRes.ok) setTimesheets(await tRes.json());
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const initials = useMemo(() => {
    if (!employee) return '';
    return employee.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase();
  }, [employee]);

  return (
    <div className="flex flex-col h-full bg-[#fafbfd]">
      {/* Header */}
      <div className="border-b bg-white px-[1.5rem] py-[1rem] flex items-center gap-[1rem]">
        <button
          type="button"
          onClick={() => router.push('/employees')}
          className="text-gray-primary hover:text-foreground"
        >
          <ArrowLeft className="h-[1.125rem] w-[1.125rem]" />
        </button>
        {employee ? (
          <>
            <span
              className="h-[2.75rem] w-[2.75rem] rounded-full flex items-center justify-center text-white text-[0.875rem] font-bold shrink-0"
              style={{ background: '#3c85ee' }}
            >
              {initials}
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-[1rem] font-semibold truncate">
                {employee.name}
              </div>
              <div className="flex items-center gap-[0.625rem] text-[0.75rem] text-gray-primary">
                {employee.jobTitle && <span>{employee.jobTitle}</span>}
                {employee.department && (
                  <span className="inline-flex items-center gap-[0.25rem]">
                    <Building2 className="h-[0.75rem] w-[0.75rem]" />
                    {employee.department.name}
                  </span>
                )}
                {employee.manager && (
                  <span className="inline-flex items-center gap-[0.25rem]">
                    <Crown className="h-[0.75rem] w-[0.75rem]" />
                    {employee.manager.name}
                  </span>
                )}
              </div>
            </div>
            <span
              className={cn(
                'inline-flex items-center px-[0.625rem] py-[0.25rem] rounded-full text-[0.6875rem]',
                employee.status === 'active'
                  ? 'bg-green-100 text-green-700'
                  : 'bg-gray-100 text-gray-700'
              )}
            >
              {employee.status === 'active' ? 'Actief' : 'Gearchiveerd'}
            </span>
          </>
        ) : (
          <div className="text-[0.8125rem] text-gray-primary">Laden…</div>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b bg-white overflow-x-auto">
        <div className="flex items-center gap-[0.125rem] px-[1.5rem] py-[0.5rem] min-w-max">
          {TABS.map((t) => {
            const Icon = t.icon;
            const isActive = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  'flex items-center gap-[0.375rem] px-[0.75rem] py-[0.375rem] rounded-md text-[0.8125rem] font-medium transition-colors whitespace-nowrap',
                  isActive
                    ? 'bg-[#f6f5fd] text-primary'
                    : 'text-gray-primary hover:bg-[#f6f5fd] hover:text-foreground'
                )}
              >
                <Icon className="h-[0.875rem] w-[0.875rem]" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto px-[1.5rem] py-[1.25rem]">
        {loading && (
          <p className="text-[0.875rem] text-gray-primary py-[2rem] text-center">
            Laden…
          </p>
        )}
        {!loading && tab === 'profiel' && employee && (
          <ProfileTab employee={employee} />
        )}
        {!loading && tab === 'projecten' && (
          <ProjectsTab data={projects} onOpenProject={(id) => router.push(`/projects/${id}`)} />
        )}
        {!loading && tab === 'skills' && employee && <SkillsTab employee={employee} />}
        {!loading && tab === 'uren' && <TimesheetsTab data={timesheets} />}
      </div>
    </div>
  );
}

/* ----------------------------- TABS ----------------------------- */

function ProfileTab({ employee }: { employee: EmployeeDetail }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-[1rem]">
      <Card title="Contact" icon={<Mail className="h-[0.875rem] w-[0.875rem]" />}>
        <Field label="Email" value={employee.email} />
        <Field label="Telefoon" value={employee.phone} />
        <Field label="Adres" value={employee.address} />
      </Card>
      <Card title="Werk" icon={<Briefcase className="h-[0.875rem] w-[0.875rem]" />}>
        <Field label="Functie" value={employee.jobTitle} />
        <Field label="Afdeling" value={employee.department?.name ?? null} />
        <Field label="Manager" value={employee.manager?.name ?? null} />
        <Field label="Job position" value={employee.jobPosition?.title ?? null} />
        <Field
          label="Startdatum"
          value={
            employee.startDate
              ? new Date(employee.startDate).toLocaleDateString('nl-NL')
              : null
          }
        />
      </Card>
      <Card title="Account" icon={<UserIcon className="h-[0.875rem] w-[0.875rem]" />}>
        {employee.user ? (
          <>
            <Field label="Login email" value={employee.user.email} />
            <Field label="Rol" value={employee.user.role} />
            <Field
              label="AI"
              value={employee.user.aiEnabled ? 'Toegestaan' : 'Uit'}
            />
          </>
        ) : (
          <p className="text-[0.75rem] text-gray-primary m-0">
            Nog geen platform-account gekoppeld.
          </p>
        )}
      </Card>
      {employee.notes && (
        <Card
          title="Notities"
          icon={<UserIcon className="h-[0.875rem] w-[0.875rem]" />}
          className="lg:col-span-3"
        >
          <p className="text-[0.8125rem] text-gray-primary whitespace-pre-wrap m-0">
            {employee.notes}
          </p>
        </Card>
      )}
    </div>
  );
}

function ProjectsTab({
  data,
  onOpenProject,
}: {
  data: ProjectsResponse | null;
  onOpenProject: (id: string) => void;
}) {
  if (!data || data.rows.length === 0) {
    return (
      <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
        <Briefcase className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />
        <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">
          Geen projecten aan deze medewerker gekoppeld.
        </p>
      </div>
    );
  }
  return (
    <>
      <div className="grid grid-cols-3 gap-[1rem] mb-[1.25rem]">
        <SummaryStat label="Projecten" value={data.totals.projects} />
        <SummaryStat label="Uren / week" value={data.totals.allocatedHoursWeekly.toFixed(1)} />
        <SummaryStat label="FTE equivalent" value={data.totals.fteEquivalent.toFixed(2)} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[1rem]">
        {data.rows.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => onOpenProject(r.project.id)}
            className="text-left border border-gray-third rounded-md bg-white p-[1rem] hover:border-primary transition-colors flex flex-col gap-[0.5rem]"
          >
            <div className="flex items-start justify-between gap-[0.5rem]">
              <span
                className="h-[2rem] w-[2rem] rounded-md flex items-center justify-center text-white text-[0.6875rem] font-bold"
                style={{ background: r.project.color }}
              >
                {r.project.prefix}
              </span>
              <span className="text-[0.6875rem] text-gray-primary capitalize">
                {r.role}
              </span>
            </div>
            <div className="font-medium text-[0.875rem] line-clamp-1">
              {r.project.name}
            </div>
            {r.project.description && (
              <p className="text-[0.75rem] text-gray-primary line-clamp-2 m-0">
                {r.project.description}
              </p>
            )}
            <div className="flex items-center justify-between text-[0.6875rem] text-gray-primary mt-auto pt-[0.5rem] border-t">
              <span>{r.allocatedHoursWeekly} u/week</span>
              <span className="inline-flex items-center gap-[0.25rem]">
                {r.capacityPercent}%
                <ChevronRight className="h-[0.75rem] w-[0.75rem]" />
              </span>
            </div>
          </button>
        ))}
      </div>
    </>
  );
}

function SkillsTab({ employee }: { employee: EmployeeDetail }) {
  if (employee.skills.length === 0) {
    return (
      <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
        <Star className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />
        <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">
          Nog geen skills vastgelegd.
        </p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[0.75rem]">
      {employee.skills.map((s) => (
        <div
          key={s.id}
          className="border border-gray-third rounded-md bg-white p-[0.875rem] flex items-center justify-between"
        >
          <div className="flex items-center gap-[0.5rem]">
            <Star className="h-[0.875rem] w-[0.875rem] text-amber-500" />
            <span className="text-[0.875rem] font-medium">{s.name}</span>
          </div>
          <span
            className={cn(
              'text-[0.6875rem] px-[0.5rem] py-[0.125rem] rounded-full capitalize',
              s.level === 'expert'
                ? 'bg-amber-100 text-amber-700'
                : s.level === 'intermediate'
                  ? 'bg-blue-100 text-blue-700'
                  : 'bg-gray-100 text-gray-700'
            )}
          >
            {s.level}
          </span>
        </div>
      ))}
    </div>
  );
}

function TimesheetsTab({ data }: { data: TimesheetsResponse | null }) {
  if (!data || data.rows.length === 0) {
    return (
      <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
        <Clock className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />
        <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">
          Nog geen uren geboekt.
        </p>
      </div>
    );
  }
  return (
    <>
      <div className="grid grid-cols-2 gap-[1rem] mb-[1.25rem]">
        <SummaryStat label="Totaal uren" value={data.totals.hours.toFixed(1)} />
        <SummaryStat label="Aantal entries" value={data.totals.count} />
      </div>
      {data.byProject.length > 0 && (
        <div className="mb-[1.25rem]">
          <h3 className="text-[0.875rem] font-semibold mb-[0.5rem]">Per project</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[0.5rem]">
            {data.byProject.map((b) => (
              <div
                key={b.projectId}
                className="border border-gray-third rounded-md bg-white p-[0.75rem] flex items-center justify-between"
              >
                <div className="flex items-center gap-[0.5rem]">
                  <span
                    className="h-[1.5rem] w-[1.5rem] rounded text-white text-[0.625rem] font-bold flex items-center justify-center"
                    style={{ background: b.color }}
                  >
                    {b.prefix}
                  </span>
                  <span className="text-[0.8125rem]">{b.projectName}</span>
                </div>
                <span className="text-[0.75rem] tabular-nums text-gray-primary">
                  {b.totalHours.toFixed(1)} u
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="border border-gray-third rounded-md bg-white overflow-hidden">
        <table className="w-full text-[0.875rem]">
          <thead className="bg-[#f6f5fd] text-gray-primary text-[0.75rem]">
            <tr>
              <th className="text-left p-[0.75rem]">Datum</th>
              <th className="text-left p-[0.75rem]">Project</th>
              <th className="text-left p-[0.75rem] hidden md:table-cell">Beschrijving</th>
              <th className="text-right p-[0.75rem]">Uren</th>
              <th className="text-left p-[0.75rem]">Status</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.id} className="border-t hover:bg-white-hover">
                <td className="p-[0.75rem] text-gray-primary tabular-nums">
                  {new Date(r.date).toLocaleDateString('nl-NL')}
                </td>
                <td className="p-[0.75rem]">
                  <div className="flex items-center gap-[0.375rem]">
                    <span
                      className="h-[1.25rem] w-[1.25rem] rounded text-white text-[0.5625rem] font-bold flex items-center justify-center"
                      style={{ background: r.project.color }}
                    >
                      {r.project.prefix}
                    </span>
                    <span>{r.project.name}</span>
                  </div>
                </td>
                <td className="p-[0.75rem] hidden md:table-cell text-gray-primary">
                  {r.description ?? '—'}
                </td>
                <td className="p-[0.75rem] text-right tabular-nums">
                  {r.hours.toFixed(2)}
                </td>
                <td className="p-[0.75rem]">
                  <span
                    className={cn(
                      'inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem] capitalize',
                      r.status === 'approved'
                        ? 'bg-green-100 text-green-700'
                        : r.status === 'submitted'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-gray-100 text-gray-700'
                    )}
                  >
                    {r.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ---------- Helpers ---------- */

function Card({
  title,
  icon,
  className,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'border border-gray-third rounded-md bg-white p-[1rem]',
        className
      )}
    >
      <div className="flex items-center gap-[0.375rem] mb-[0.75rem]">
        <span className="text-gray-primary">{icon}</span>
        <h3 className="text-[0.8125rem] font-semibold m-0">{title}</h3>
      </div>
      <div className="space-y-[0.5rem]">{children}</div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <div className="text-[0.6875rem] text-gray-primary uppercase tracking-wide">
        {label}
      </div>
      <div className="text-[0.875rem]">{value ?? '—'}</div>
    </div>
  );
}

function SummaryStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border border-gray-third rounded-md bg-white p-[1rem]">
      <div className="text-[0.6875rem] text-gray-primary uppercase tracking-wide">
        {label}
      </div>
      <div className="text-[1.25rem] font-semibold mt-[0.25rem] tabular-nums">
        {value}
      </div>
    </div>
  );
}
