'use client';

/**
 * Medewerkers — myDrive style rebuild.
 *
 * Same layout language as /knowledge and /projects: secondary white sidebar
 * with NIEUW button + status filters, top bar with search + grid/list,
 * employee cards in main grid.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  X,
  LayoutGrid,
  List as ListIcon,
  Users as UsersIcon,
  Building2,
  Crown,
  ArchiveX,
  Mail,
  ChevronRight,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { formatRelativeTime } from '@/lib/knowledge/file-utils';

interface EmployeeRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  status: 'active' | 'archived';
  avatar: string | null;
  startDate: string | null;
  department: { id: string; name: string; color?: string } | null;
  manager: { id: string; name: string; avatar: string | null } | null;
  jobPosition: { id: string; title: string } | null;
  user: { id: string; name: string | null; email: string; role: string } | null;
  _count?: { directReports: number };
  createdAt: string;
  updatedAt: string;
}

interface Department {
  id: string;
  name: string;
}

type ViewFilter = 'all' | 'active' | 'archived' | 'managers' | 'no-user';

export default function EmployeesPage() {
  const router = useRouter();
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ViewFilter>('all');
  const [listView, setListView] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');

  // Create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    phone: '',
    jobTitle: '',
    departmentId: '',
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, dRes] = await Promise.all([
        fetch('/api/employees?status=all'),
        fetch('/api/departments'),
      ]);
      if (eRes.ok) {
        const data = await eRes.json();
        setEmployees(Array.isArray(data) ? data : data.employees ?? []);
      }
      if (dRes.ok) {
        const data = await dRes.json();
        setDepartments(Array.isArray(data) ? data : data.departments ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const filtered = useMemo(() => {
    let pool = employees;
    if (view === 'active') pool = pool.filter((e) => e.status === 'active');
    if (view === 'archived') pool = pool.filter((e) => e.status === 'archived');
    if (view === 'managers')
      pool = pool.filter((e) => (e._count?.directReports ?? 0) > 0);
    if (view === 'no-user') pool = pool.filter((e) => !e.user);
    if (departmentFilter !== 'all')
      pool = pool.filter((e) => e.department?.id === departmentFilter);
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      pool = pool.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          (e.email ?? '').toLowerCase().includes(q) ||
          (e.jobTitle ?? '').toLowerCase().includes(q)
      );
    }
    return pool;
  }, [employees, view, departmentFilter, searchQuery]);

  const counts = useMemo(() => {
    const c = { all: employees.length, active: 0, archived: 0, managers: 0, noUser: 0 };
    for (const e of employees) {
      if (e.status === 'active') c.active++;
      if (e.status === 'archived') c.archived++;
      if ((e._count?.directReports ?? 0) > 0) c.managers++;
      if (!e.user) c.noUser++;
    }
    return c;
  }, [employees]);

  function nav(target: ViewFilter) {
    setView(target);
    setSearchQuery('');
  }

  function openCreate() {
    setCreateForm({
      name: '',
      email: '',
      phone: '',
      jobTitle: '',
      departmentId: departments[0]?.id ?? '',
    });
    setCreateError(null);
    setCreateOpen(true);
  }

  async function submitCreate() {
    if (!createForm.name.trim()) {
      setCreateError('Naam is verplicht.');
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...createForm,
          status: 'active',
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCreateError(body.error ?? `HTTP ${res.status}`);
        return;
      }
      setCreateOpen(false);
      await fetchAll();
      if (body.id) router.push(`/employees/${body.id}`);
    } finally {
      setCreating(false);
    }
  }

  const title = useMemo(() => {
    if (view === 'all') return 'Alle Medewerkers';
    if (view === 'active') return 'Actief';
    if (view === 'archived') return 'Gearchiveerd';
    if (view === 'managers') return 'Managers';
    if (view === 'no-user') return 'Zonder platform-account';
    return 'Medewerkers';
  }, [view]);

  return (
    <div className="flex h-full bg-[#fafbfd]">
      {/* ============ SIDEBAR ============ */}
      <aside className="w-[15rem] shrink-0 border-r bg-white p-[1rem] flex flex-col">
        <button
          type="button"
          onClick={openCreate}
          className="flex items-center justify-center bg-primary hover:bg-primary/90 rounded-md px-[0.5rem] py-[0.625rem] text-white font-medium text-[0.875rem] transition-colors"
        >
          <Plus className="h-[1rem] w-[1rem] mr-[0.25rem]" />
          NIEUW
        </button>

        <nav className="mt-[1.5rem] flex flex-col gap-[0.25rem]">
          <SidebarLink
            icon={<UsersIcon className="h-[1.125rem] w-[1.125rem]" />}
            label="Alle"
            active={view === 'all'}
            count={counts.all}
            onClick={() => nav('all')}
          />
          <SidebarLink
            icon={<UsersIcon className="h-[1.125rem] w-[1.125rem]" />}
            label="Actief"
            active={view === 'active'}
            count={counts.active}
            onClick={() => nav('active')}
          />
          <SidebarLink
            icon={<Crown className="h-[1.125rem] w-[1.125rem]" />}
            label="Managers"
            active={view === 'managers'}
            count={counts.managers}
            onClick={() => nav('managers')}
          />
          <SidebarLink
            icon={<Mail className="h-[1.125rem] w-[1.125rem]" />}
            label="Geen account"
            active={view === 'no-user'}
            count={counts.noUser}
            onClick={() => nav('no-user')}
          />
          <SidebarLink
            icon={<ArchiveX className="h-[1.125rem] w-[1.125rem]" />}
            label="Gearchiveerd"
            active={view === 'archived'}
            count={counts.archived}
            onClick={() => nav('archived')}
          />
        </nav>

        {departments.length > 0 && (
          <div className="mt-[1.25rem]">
            <div className="text-[0.625rem] uppercase font-semibold text-gray-primary px-[0.625rem] mb-[0.25rem] tracking-wide">
              Afdelingen
            </div>
            <button
              type="button"
              onClick={() => setDepartmentFilter('all')}
              className={cn(
                'w-full flex items-center gap-[0.5rem] px-[0.625rem] py-[0.375rem] rounded-md text-[0.8125rem] text-left',
                departmentFilter === 'all'
                  ? 'text-primary bg-[#f6f5fd]'
                  : 'text-gray-primary hover:bg-[#f6f5fd]'
              )}
            >
              <Building2 className="h-[1rem] w-[1rem]" />
              Alle
            </button>
            {departments.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDepartmentFilter(d.id)}
                className={cn(
                  'w-full flex items-center gap-[0.5rem] px-[0.625rem] py-[0.375rem] rounded-md text-[0.8125rem] text-left',
                  departmentFilter === d.id
                    ? 'text-primary bg-[#f6f5fd]'
                    : 'text-gray-primary hover:bg-[#f6f5fd]'
                )}
              >
                <Building2 className="h-[1rem] w-[1rem]" />
                <span className="truncate">{d.name}</span>
              </button>
            ))}
          </div>
        )}

        <div className="mt-auto text-[0.6875rem] text-gray-primary">
          <p className="m-0">{counts.all} medewerkers</p>
          <p className="m-0">{departments.length} afdelingen</p>
        </div>
      </aside>

      {/* ============ MAIN ============ */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="border-b bg-white px-[1.5rem] py-[0.75rem] flex items-center gap-[1rem]">
          <div className="relative flex-1 max-w-[28rem]">
            <Search className="absolute left-[0.75rem] top-1/2 -translate-y-1/2 h-[1rem] w-[1rem] text-gray-primary" />
            <Input
              type="text"
              placeholder={`Zoeken in ${title.toLowerCase()}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-[2.25rem] h-[2.25rem] bg-[#f6f5fd] border-0"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-[0.75rem] top-1/2 -translate-y-1/2 text-gray-primary hover:text-foreground"
              >
                <X className="h-[0.875rem] w-[0.875rem]" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-[0.5rem] ml-auto">
            <button
              type="button"
              onClick={() => setListView(false)}
              className={cn(
                'p-[0.375rem] rounded-md',
                !listView ? 'text-primary bg-primary/10' : 'text-gray-primary'
              )}
              title="Rasterweergave"
            >
              <LayoutGrid className="h-[1rem] w-[1rem]" />
            </button>
            <button
              type="button"
              onClick={() => setListView(true)}
              className={cn(
                'p-[0.375rem] rounded-md',
                listView ? 'text-primary bg-primary/10' : 'text-gray-primary'
              )}
              title="Lijstweergave"
            >
              <ListIcon className="h-[1rem] w-[1rem]" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto px-[1.5rem] py-[1rem]">
          <div className="flex items-center justify-between mb-[1rem]">
            <h2 className="text-xl font-medium m-0">{title}</h2>
            {filtered.length > 0 && (
              <span className="text-[0.75rem] text-gray-primary">
                {filtered.length} medewerker{filtered.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>

          {loading ? (
            <p className="text-center py-[3rem] text-gray-primary text-[0.875rem]">
              Laden...
            </p>
          ) : filtered.length === 0 ? (
            <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
              <UsersIcon className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />
              <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">
                {searchQuery
                  ? 'Geen medewerkers gevonden.'
                  : 'Nog geen medewerkers in deze view. Klik op NIEUW.'}
              </p>
            </div>
          ) : !listView ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-[1rem]">
              {filtered.map((e) => (
                <EmployeeCard
                  key={e.id}
                  employee={e}
                  onOpen={() => router.push(`/employees/${e.id}`)}
                />
              ))}
            </div>
          ) : (
            <table className="w-full text-[0.875rem]">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-[0.75rem] font-medium">Naam</th>
                  <th className="text-left p-[0.75rem] font-medium hidden md:table-cell">
                    Functie
                  </th>
                  <th className="text-left p-[0.75rem] font-medium hidden md:table-cell">
                    Afdeling
                  </th>
                  <th className="text-left p-[0.75rem] font-medium hidden lg:table-cell">
                    Status
                  </th>
                  <th className="text-left p-[0.75rem] font-medium hidden lg:table-cell">
                    Manager
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => (
                  <tr
                    key={e.id}
                    className="border-b hover:bg-white-hover cursor-pointer"
                    onClick={() => router.push(`/employees/${e.id}`)}
                  >
                    <td className="p-[0.75rem]">
                      <div className="flex items-center gap-[0.5rem]">
                        <Avatar
                          name={e.name}
                          avatar={e.avatar}
                          size="sm"
                        />
                        <div>
                          <div className="font-medium">{e.name}</div>
                          <div className="text-[0.6875rem] text-gray-primary">
                            {e.email ?? '—'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="p-[0.75rem] hidden md:table-cell text-gray-primary">
                      {e.jobTitle ?? '—'}
                    </td>
                    <td className="p-[0.75rem] hidden md:table-cell text-gray-primary">
                      {e.department?.name ?? '—'}
                    </td>
                    <td className="p-[0.75rem] hidden lg:table-cell">
                      <StatusPill status={e.status} />
                    </td>
                    <td className="p-[0.75rem] hidden lg:table-cell text-gray-primary">
                      {e.manager?.name ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-[32rem]">
          <DialogHeader>
            <DialogTitle>Nieuwe medewerker</DialogTitle>
            <DialogDescription>
              Voeg een teamlid toe. Je kunt later projecten en uren koppelen.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-[0.75rem]">
            <div>
              <label className="text-[0.75rem] text-gray-primary">Naam</label>
              <Input
                value={createForm.name}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder="Volledige naam"
                autoFocus
              />
            </div>
            <div className="grid grid-cols-2 gap-[0.5rem]">
              <div>
                <label className="text-[0.75rem] text-gray-primary">Email</label>
                <Input
                  type="email"
                  value={createForm.email}
                  onChange={(e) =>
                    setCreateForm((f) => ({ ...f, email: e.target.value }))
                  }
                  placeholder="naam@bedrijf.nl"
                />
              </div>
              <div>
                <label className="text-[0.75rem] text-gray-primary">Telefoon</label>
                <Input
                  value={createForm.phone}
                  onChange={(e) =>
                    setCreateForm((f) => ({ ...f, phone: e.target.value }))
                  }
                  placeholder="06-..."
                />
              </div>
            </div>
            <div>
              <label className="text-[0.75rem] text-gray-primary">Functie</label>
              <Input
                value={createForm.jobTitle}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, jobTitle: e.target.value }))
                }
                placeholder="bv. Senior Engineer"
              />
            </div>
            <div>
              <label className="text-[0.75rem] text-gray-primary">Afdeling</label>
              <Select
                value={createForm.departmentId}
                onValueChange={(v) =>
                  setCreateForm((f) => ({ ...f, departmentId: v }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Kies een afdeling" />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {createError && (
              <div className="text-[0.75rem] text-destructive">{createError}</div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Annuleren
            </Button>
            <Button onClick={submitCreate} disabled={creating}>
              {creating ? 'Aanmaken…' : 'Aanmaken'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SidebarLink({
  icon,
  label,
  active,
  count,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  count?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center gap-[0.625rem] px-[0.625rem] py-[0.5rem] rounded-md text-[0.875rem] transition-colors text-left',
        active
          ? 'text-primary bg-[#f6f5fd]'
          : 'text-gray-primary hover:bg-[#f6f5fd]'
      )}
    >
      {icon}
      <span className="flex-1">{label}</span>
      {count !== undefined && (
        <span
          className={cn(
            'text-[0.6875rem] tabular-nums',
            active ? 'text-primary' : 'text-gray-primary'
          )}
        >
          {count}
        </span>
      )}
    </button>
  );
}

function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem] capitalize',
        status === 'active'
          ? 'bg-green-100 text-green-700'
          : 'bg-gray-100 text-gray-700'
      )}
    >
      {status === 'active' ? 'Actief' : 'Gearchiveerd'}
    </span>
  );
}

function Avatar({
  name,
  avatar,
  size = 'md',
}: {
  name: string;
  avatar: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizes = {
    sm: 'h-[2rem] w-[2rem] text-[0.6875rem]',
    md: 'h-[2.5rem] w-[2.5rem] text-[0.875rem]',
    lg: 'h-[3rem] w-[3rem] text-[1rem]',
  } as const;
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
  // Stable color per name
  const colors = [
    '#3c85ee',
    '#10b981',
    '#f59e0b',
    '#a855f7',
    '#ef4444',
    '#0ea5e9',
    '#14b8a6',
  ];
  const idx =
    name
      .split('')
      .reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % colors.length;
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-full text-white font-semibold shrink-0',
        sizes[size]
      )}
      style={{ background: avatar ? undefined : colors[idx] }}
    >
      {avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatar}
          alt={name}
          className="h-full w-full rounded-full object-cover"
        />
      ) : (
        initials
      )}
    </span>
  );
}

function EmployeeCard({
  employee,
  onOpen,
}: {
  employee: EmployeeRow;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="text-left border border-gray-third rounded-md bg-white p-[1rem] hover:border-primary transition-colors flex flex-col gap-[0.625rem]"
    >
      <div className="flex items-start justify-between gap-[0.5rem]">
        <Avatar name={employee.name} avatar={employee.avatar} size="md" />
        <StatusPill status={employee.status} />
      </div>
      <div>
        <div className="font-medium text-[0.9375rem] line-clamp-1">
          {employee.name}
        </div>
        <div className="text-[0.75rem] text-gray-primary line-clamp-1 mt-[0.125rem]">
          {employee.jobTitle ?? employee.user?.role ?? '—'}
        </div>
      </div>
      <div className="flex flex-col gap-[0.25rem] text-[0.6875rem] text-gray-primary">
        {employee.email && (
          <span className="inline-flex items-center gap-[0.25rem] truncate">
            <Mail className="h-[0.75rem] w-[0.75rem] shrink-0" />
            <span className="truncate">{employee.email}</span>
          </span>
        )}
        {employee.department && (
          <span className="inline-flex items-center gap-[0.25rem]">
            <Building2 className="h-[0.75rem] w-[0.75rem]" />
            {employee.department.name}
          </span>
        )}
      </div>
      <div className="flex items-center justify-between text-[0.6875rem] text-gray-primary mt-auto pt-[0.5rem] border-t">
        <span>
          {(employee._count?.directReports ?? 0) > 0
            ? `${employee._count?.directReports} reports`
            : 'Geen reports'}
        </span>
        <span className="inline-flex items-center gap-[0.25rem]">
          {formatRelativeTime(employee.updatedAt)}
          <ChevronRight className="h-[0.75rem] w-[0.75rem]" />
        </span>
      </div>
    </button>
  );
}
