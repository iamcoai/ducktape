'use client';

/**
 * Projecten — myDrive style rebuild.
 *
 * Same visual language as /knowledge: secondary left sidebar with status
 * filters + a big NIEUW button, top bar with search + grid/list toggle,
 * main grid with project cards.
 *
 * Backend: /api/projects (GET list, POST create), /api/departments (GET).
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  X,
  LayoutGrid,
  List as ListIcon,
  Briefcase,
  Pause,
  CheckCircle,
  Archive,
  Clock,
  Users as UsersIcon,
  Target,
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
import { Switch } from '@/components/ui/switch';
import { Many2One, type Many2OneOption } from '@/components/ui/many2one';
import { cn } from '@/lib/utils';
import { formatRelativeTime } from '@/lib/knowledge/file-utils';

interface ProjectRow {
  id: string;
  name: string;
  prefix: string;
  description: string | null;
  status: 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED';
  color: string;
  icon: string;
  tags: string;
  startDate: string | null;
  endDate: string | null;
  contact: { id: string; name: string } | null;
  manager: { id: string; name: string | null; email: string } | null;
  department: { id: string; name: string } | null;
  members: Array<{ id: string; user: { id: string; name: string | null } }>;
  milestones?: Array<{ id: string; isReached: boolean }>;
  _count?: { boards: number; agentTasks: number };
  createdAt: string;
  updatedAt: string;
}

interface Department {
  id: string;
  name: string;
}

type StatusFilter = 'all' | 'active' | 'on_hold' | 'completed' | 'archived';

const STATUS_LABEL: Record<ProjectRow['status'], string> = {
  ACTIVE: 'Actief',
  ON_HOLD: 'On hold',
  COMPLETED: 'Voltooid',
  ARCHIVED: 'Gearchiveerd',
};

const STATUS_DOT_COLOR: Record<ProjectRow['status'], string> = {
  ACTIVE: 'bg-green-500',
  ON_HOLD: 'bg-amber-500',
  COMPLETED: 'bg-blue-500',
  ARCHIVED: 'bg-gray-400',
};

export default function ProjectsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<StatusFilter>('all');
  const [listView, setListView] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Create dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    prefix: '',
    description: '',
    departmentId: '',
    color: '#3B82F6',
    allowMilestones: true,
    allowTimesheets: true,
    contactId: null as string | null,
    contactLabel: null as string | null,
    crmLeadId: null as string | null,
    crmLeadLabel: null as string | null,
  });
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Fetch
  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, dRes] = await Promise.all([
        fetch('/api/projects'),
        fetch('/api/departments'),
      ]);
      if (pRes.ok) {
        const data = await pRes.json();
        setProjects(Array.isArray(data) ? data : data.projects ?? []);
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

  // Filter
  const filtered = useMemo(() => {
    let pool = projects;
    if (view === 'active') pool = pool.filter((p) => p.status === 'ACTIVE');
    if (view === 'on_hold') pool = pool.filter((p) => p.status === 'ON_HOLD');
    if (view === 'completed')
      pool = pool.filter((p) => p.status === 'COMPLETED');
    if (view === 'archived')
      pool = pool.filter((p) => p.status === 'ARCHIVED');
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      pool = pool.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.prefix.toLowerCase().includes(q) ||
          (p.description ?? '').toLowerCase().includes(q) ||
          (p.contact?.name ?? '').toLowerCase().includes(q)
      );
    }
    return pool;
  }, [projects, view, searchQuery]);

  const counts = useMemo(() => {
    const c = { all: projects.length, active: 0, on_hold: 0, completed: 0, archived: 0 };
    for (const p of projects) {
      if (p.status === 'ACTIVE') c.active++;
      if (p.status === 'ON_HOLD') c.on_hold++;
      if (p.status === 'COMPLETED') c.completed++;
      if (p.status === 'ARCHIVED') c.archived++;
    }
    return c;
  }, [projects]);

  function nav(target: StatusFilter) {
    setView(target);
    setSearchQuery('');
  }

  function openCreate() {
    setCreateForm({
      name: '',
      prefix: '',
      description: '',
      departmentId: departments[0]?.id ?? '',
      color: '#3B82F6',
      allowMilestones: true,
      allowTimesheets: true,
      contactId: null,
      contactLabel: null,
      crmLeadId: null,
      crmLeadLabel: null,
    });
    setCreateError(null);
    setCreateOpen(true);
  }

  async function submitCreate() {
    if (!createForm.name.trim() || !createForm.prefix.trim() || !createForm.departmentId) {
      setCreateError('Vul naam, prefix en afdeling in.');
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      // Strip display-only fields before posting
      const { contactLabel: _cLabel, crmLeadLabel: _lLabel, ...payload } = createForm;
      void _cLabel;
      void _lLabel;
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCreateError(body.error ?? `HTTP ${res.status}`);
        return;
      }
      setCreateOpen(false);
      await fetchAll();
      if (body.id) router.push(`/projects/${body.id}`);
    } finally {
      setCreating(false);
    }
  }

  /* ---- Many2one fetchers ---- */
  const fetchContacts = useCallback(
    async (q: string): Promise<Many2OneOption[]> => {
      const res = await fetch(
        `/api/contacts?isCustomer=true&limit=20${q ? `&search=${encodeURIComponent(q)}` : ''}`
      );
      if (!res.ok) return [];
      const data = await res.json();
      const list = Array.isArray(data) ? data : data.contacts ?? [];
      return list.map((c: { id: string; name: string; email?: string | null; isCompany?: boolean }) => ({
        id: c.id,
        label: c.name,
        hint: c.email ?? undefined,
        secondary: c.isCompany ? 'Bedrijf' : 'Persoon',
      }));
    },
    []
  );

  const fetchCrmLeads = useCallback(
    async (q: string): Promise<Many2OneOption[]> => {
      const res = await fetch(
        `/api/crm?limit=20${q ? `&search=${encodeURIComponent(q)}` : ''}`
      );
      if (!res.ok) return [];
      const data = await res.json();
      const list = Array.isArray(data) ? data : data.leads ?? [];
      return list.map(
        (l: { id: string; name: string; partnerName?: string | null; stage?: { name: string } }) => ({
          id: l.id,
          label: l.name,
          hint: l.partnerName ?? undefined,
          secondary: l.stage?.name,
        })
      );
    },
    []
  );

  const title = useMemo(() => {
    if (view === 'all') return 'Alle Projecten';
    if (view === 'active') return 'Actieve Projecten';
    if (view === 'on_hold') return 'On Hold';
    if (view === 'completed') return 'Voltooide Projecten';
    if (view === 'archived') return 'Gearchiveerd';
    return 'Projecten';
  }, [view]);

  return (
    <div className="flex h-full bg-[#fafbfd]">
      {/* ============ LEFT SIDEBAR ============ */}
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
            icon={<Briefcase className="h-[1.125rem] w-[1.125rem]" />}
            label="Alle"
            active={view === 'all'}
            count={counts.all}
            onClick={() => nav('all')}
          />
          <SidebarLink
            icon={<Clock className="h-[1.125rem] w-[1.125rem]" />}
            label="Actief"
            active={view === 'active'}
            count={counts.active}
            onClick={() => nav('active')}
          />
          <SidebarLink
            icon={<Pause className="h-[1.125rem] w-[1.125rem]" />}
            label="On hold"
            active={view === 'on_hold'}
            count={counts.on_hold}
            onClick={() => nav('on_hold')}
          />
          <SidebarLink
            icon={<CheckCircle className="h-[1.125rem] w-[1.125rem]" />}
            label="Voltooid"
            active={view === 'completed'}
            count={counts.completed}
            onClick={() => nav('completed')}
          />
          <SidebarLink
            icon={<Archive className="h-[1.125rem] w-[1.125rem]" />}
            label="Gearchiveerd"
            active={view === 'archived'}
            count={counts.archived}
            onClick={() => nav('archived')}
          />
        </nav>

        <div className="mt-auto text-[0.6875rem] text-gray-primary">
          <p className="m-0">{counts.all} projecten</p>
          <p className="m-0">{departments.length} afdelingen</p>
        </div>
      </aside>

      {/* ============ MAIN ============ */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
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

        {/* Content */}
        <div className="flex-1 overflow-auto px-[1.5rem] py-[1rem]">
          <div className="flex items-center justify-between mb-[1rem]">
            <h2 className="text-xl font-medium m-0">{title}</h2>
            {filtered.length > 0 && (
              <span className="text-[0.75rem] text-gray-primary">
                {filtered.length} project{filtered.length !== 1 ? 'en' : ''}
              </span>
            )}
          </div>

          {loading ? (
            <p className="text-center py-[3rem] text-gray-primary text-[0.875rem]">
              Laden...
            </p>
          ) : filtered.length === 0 ? (
            <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
              <Briefcase className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />
              <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">
                {searchQuery
                  ? 'Geen projecten gevonden.'
                  : 'Nog geen projecten in deze view. Klik op NIEUW om er een aan te maken.'}
              </p>
            </div>
          ) : !listView ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-[1rem]">
              {filtered.map((p) => (
                <ProjectCard key={p.id} project={p} onOpen={() => router.push(`/projects/${p.id}`)} />
              ))}
            </div>
          ) : (
            <table className="w-full text-[0.875rem]">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-[0.75rem] font-medium">Project</th>
                  <th className="text-left p-[0.75rem] font-medium hidden md:table-cell">
                    Klant
                  </th>
                  <th className="text-left p-[0.75rem] font-medium hidden md:table-cell">
                    Manager
                  </th>
                  <th className="text-left p-[0.75rem] font-medium hidden lg:table-cell">
                    Status
                  </th>
                  <th className="text-left p-[0.75rem] font-medium hidden lg:table-cell">
                    Bijgewerkt
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr
                    key={p.id}
                    className="border-b hover:bg-white-hover cursor-pointer"
                    onClick={() => router.push(`/projects/${p.id}`)}
                  >
                    <td className="p-[0.75rem]">
                      <div className="flex items-center gap-[0.5rem]">
                        <span
                          className="h-[2rem] w-[2rem] rounded-md flex items-center justify-center text-white text-[0.6875rem] font-bold"
                          style={{ background: p.color }}
                        >
                          {p.prefix}
                        </span>
                        <div>
                          <div className="font-medium">{p.name}</div>
                          <div className="text-[0.6875rem] text-gray-primary">
                            {p.department?.name}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="p-[0.75rem] hidden md:table-cell text-gray-primary">
                      {p.contact?.name ?? '—'}
                    </td>
                    <td className="p-[0.75rem] hidden md:table-cell text-gray-primary">
                      {p.manager?.name ?? p.manager?.email ?? '—'}
                    </td>
                    <td className="p-[0.75rem] hidden lg:table-cell">
                      <span className="inline-flex items-center gap-[0.375rem] text-[0.75rem]">
                        <span
                          className={cn(
                            'h-[0.5rem] w-[0.5rem] rounded-full',
                            STATUS_DOT_COLOR[p.status]
                          )}
                        />
                        {STATUS_LABEL[p.status]}
                      </span>
                    </td>
                    <td className="p-[0.75rem] hidden lg:table-cell text-[0.75rem] text-gray-primary">
                      {formatRelativeTime(p.updatedAt)}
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
        <DialogContent className="max-w-[34rem]">
          <DialogHeader>
            <DialogTitle>Nieuw project</DialogTitle>
            <DialogDescription>
              Een project bundelt taken, agents, kennis en uren op één plek.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-[0.75rem]">
            <div className="grid grid-cols-3 gap-[0.5rem]">
              <div className="col-span-2">
                <label className="text-[0.75rem] text-gray-primary">Naam</label>
                <Input
                  value={createForm.name}
                  onChange={(e) =>
                    setCreateForm((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="bv. Website Redesign"
                />
              </div>
              <div>
                <label className="text-[0.75rem] text-gray-primary">Prefix</label>
                <Input
                  value={createForm.prefix}
                  onChange={(e) =>
                    setCreateForm((f) => ({ ...f, prefix: e.target.value.toUpperCase() }))
                  }
                  placeholder="WSR"
                  maxLength={6}
                />
              </div>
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

            <div>
              <label className="text-[0.75rem] text-gray-primary">
                Beschrijving
              </label>
              <Input
                value={createForm.description}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, description: e.target.value }))
                }
                placeholder="Korte omschrijving"
              />
            </div>

            <div>
              <label className="text-[0.75rem] text-gray-primary">
                Klant
              </label>
              <Many2One
                value={createForm.contactId}
                display={createForm.contactLabel}
                placeholder="Kies een klant uit Contacten..."
                fetchOptions={fetchContacts}
                onChange={(id, option) =>
                  setCreateForm((f) => ({
                    ...f,
                    contactId: id,
                    contactLabel: option?.label ?? null,
                  }))
                }
                quickCreate={{
                  label: (q) => `+ Nieuw contact "${q}"`,
                  onCreate: async (q) => {
                    const res = await fetch('/api/contacts', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        name: q,
                        type: 'person',
                        isCustomer: true,
                      }),
                    });
                    if (!res.ok) return null;
                    const c = await res.json();
                    return { id: c.id, label: c.name };
                  },
                }}
              />
            </div>

            <div>
              <label className="text-[0.75rem] text-gray-primary">
                Gelinkte CRM lead (optioneel)
              </label>
              <Many2One
                value={createForm.crmLeadId}
                display={createForm.crmLeadLabel}
                placeholder="Kies een lead uit CRM..."
                fetchOptions={fetchCrmLeads}
                onChange={(id, option) =>
                  setCreateForm((f) => ({
                    ...f,
                    crmLeadId: id,
                    crmLeadLabel: option?.label ?? null,
                  }))
                }
              />
            </div>

            <div className="flex items-center justify-between rounded-md border p-[0.625rem]">
              <div>
                <div className="text-[0.8125rem] font-medium">Mijlpalen</div>
                <div className="text-[0.6875rem] text-gray-primary">
                  Schakelt de Mijlpalen tab in
                </div>
              </div>
              <Switch
                checked={createForm.allowMilestones}
                onCheckedChange={(v) =>
                  setCreateForm((f) => ({ ...f, allowMilestones: v }))
                }
              />
            </div>
            <div className="flex items-center justify-between rounded-md border p-[0.625rem]">
              <div>
                <div className="text-[0.8125rem] font-medium">Urenregistratie</div>
                <div className="text-[0.6875rem] text-gray-primary">
                  Schakelt de Uren tab in
                </div>
              </div>
              <Switch
                checked={createForm.allowTimesheets}
                onCheckedChange={(v) =>
                  setCreateForm((f) => ({ ...f, allowTimesheets: v }))
                }
              />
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

function ProjectCard({
  project,
  onOpen,
}: {
  project: ProjectRow;
  onOpen: () => void;
}) {
  const milestonesDone = project.milestones?.filter((m) => m.isReached).length ?? 0;
  const milestonesTotal = project.milestones?.length ?? 0;
  const memberCount = project.members?.length ?? 0;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="text-left border border-gray-third rounded-md bg-white p-[1rem] hover:border-primary transition-colors flex flex-col gap-[0.75rem]"
    >
      <div className="flex items-start justify-between gap-[0.5rem]">
        <span
          className="h-[2.25rem] w-[2.25rem] rounded-md flex items-center justify-center text-white text-[0.75rem] font-bold shrink-0"
          style={{ background: project.color }}
        >
          {project.prefix}
        </span>
        <span className="inline-flex items-center gap-[0.375rem] text-[0.6875rem] text-gray-primary">
          <span
            className={cn(
              'h-[0.5rem] w-[0.5rem] rounded-full',
              STATUS_DOT_COLOR[project.status]
            )}
          />
          {STATUS_LABEL[project.status]}
        </span>
      </div>
      <div>
        <div className="font-medium text-[0.9375rem] text-foreground line-clamp-1">
          {project.name}
        </div>
        {project.description && (
          <div className="text-[0.75rem] text-gray-primary line-clamp-2 mt-[0.125rem]">
            {project.description}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-[0.5rem] text-[0.6875rem] text-gray-primary">
        {project.contact && (
          <span className="inline-flex items-center gap-[0.25rem]">
            <UsersIcon className="h-[0.75rem] w-[0.75rem]" />
            {project.contact.name}
          </span>
        )}
        {milestonesTotal > 0 && (
          <span className="inline-flex items-center gap-[0.25rem]">
            <Target className="h-[0.75rem] w-[0.75rem]" />
            {milestonesDone}/{milestonesTotal}
          </span>
        )}
        {memberCount > 0 && (
          <span className="inline-flex items-center gap-[0.25rem]">
            <UsersIcon className="h-[0.75rem] w-[0.75rem]" />
            {memberCount}
          </span>
        )}
      </div>
      <div className="flex items-center justify-between text-[0.6875rem] text-gray-primary mt-auto pt-[0.5rem] border-t">
        <span>{project.department?.name}</span>
        <span className="inline-flex items-center gap-[0.25rem]">
          {formatRelativeTime(project.updatedAt)}
          <ChevronRight className="h-[0.75rem] w-[0.75rem]" />
        </span>
      </div>
    </button>
  );
}
