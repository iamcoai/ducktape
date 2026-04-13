'use client';

/**
 * CRM — pipeline + grid Drive‑style rebuild.
 *
 * Layout: secondary white sidebar with NIEUW + view filters (Pipeline /
 * Lijst / Klanten / Gewonnen / Verloren), top bar with search + view
 * toggle. Main area is a horizontal Kanban pipeline of CrmStage columns
 * by default; list view shows the same data as a flat tabel.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  X,
  LayoutGrid,
  List as ListIcon,
  Trophy,
  Frown,
  Pin,
  Users as UsersIcon,
  TrendingUp,
  Building2,
  User as UserIcon,
} from 'lucide-react';
import { CompaniesSpreadsheetView } from '@/components/crm/CompaniesSpreadsheetView';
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
import { Many2One, type Many2OneOption } from '@/components/ui/many2one';
import { cn } from '@/lib/utils';
import { formatRelativeTime } from '@/lib/knowledge/file-utils';

interface CrmStage {
  id: string;
  name: string;
  sequence: number;
  isWon: boolean;
  color: string;
}

interface CrmLead {
  id: string;
  name: string;
  type: 'lead' | 'opportunity';
  priority: string;
  stageId: string;
  stage?: { id: string; name: string; isWon: boolean };
  expectedRevenue: number;
  recurringRevenue: number;
  probability: number;
  contactName: string | null;
  partnerName: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  owner: { id: string; name: string | null; email: string } | null;
  contact: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

type ViewFilter = 'companies' | 'people' | 'pipeline' | 'all' | 'won' | 'lost' | 'mine';

export default function CrmPage() {
  const router = useRouter();
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [stages, setStages] = useState<CrmStage[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ViewFilter>('companies');
  const [listView, setListView] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    contactName: '',
    partnerName: '',
    email: '',
    expectedRevenue: '',
    stageId: '',
    contactId: null as string | null,
    contactLabel: null as string | null,
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, sRes] = await Promise.all([
        fetch('/api/crm?limit=500'),
        fetch('/api/crm/stages'),
      ]);
      if (lRes.ok) {
        const data = await lRes.json();
        setLeads(Array.isArray(data) ? data : data.leads ?? []);
      }
      if (sRes.ok) {
        const data = await sRes.json();
        const list = Array.isArray(data) ? data : data.stages ?? [];
        setStages(
          list.sort((a: CrmStage, b: CrmStage) => a.sequence - b.sequence)
        );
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
    let pool = leads;
    if (view === 'won') pool = pool.filter((l) => l.stage?.isWon);
    if (view === 'lost') pool = pool.filter((l) => l.stage?.name === 'Verloren' || l.stage?.name === 'Lost');
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      pool = pool.filter(
        (l) =>
          l.name.toLowerCase().includes(q) ||
          (l.contactName ?? '').toLowerCase().includes(q) ||
          (l.partnerName ?? '').toLowerCase().includes(q) ||
          (l.email ?? '').toLowerCase().includes(q)
      );
    }
    return pool;
  }, [leads, view, searchQuery]);

  const totalRevenue = useMemo(
    () => filtered.reduce((s, l) => s + l.expectedRevenue, 0),
    [filtered]
  );
  const wonRevenue = useMemo(
    () =>
      leads
        .filter((l) => l.stage?.isWon)
        .reduce((s, l) => s + l.expectedRevenue, 0),
    [leads]
  );

  function nav(target: ViewFilter) {
    setView(target);
    setSearchQuery('');
  }

  function openCreate() {
    setCreateForm({
      name: '',
      contactName: '',
      partnerName: '',
      email: '',
      expectedRevenue: '',
      stageId: stages[0]?.id ?? '',
      contactId: null,
      contactLabel: null,
    });
    setCreateError(null);
    setCreateOpen(true);
  }

  /* ---- Many2one fetchers ---- */
  const fetchContacts = useCallback(
    async (q: string): Promise<Many2OneOption[]> => {
      const res = await fetch(
        `/api/contacts?limit=20${q ? `&search=${encodeURIComponent(q)}` : ''}`
      );
      if (!res.ok) return [];
      const data = await res.json();
      const list = Array.isArray(data) ? data : data.contacts ?? [];
      return list.map(
        (c: { id: string; name: string; email?: string | null; isCompany?: boolean; parent?: { name: string } | null }) => ({
          id: c.id,
          label: c.name,
          hint: c.email ?? c.parent?.name ?? undefined,
          secondary: c.isCompany ? 'Bedrijf' : 'Persoon',
        })
      );
    },
    []
  );

  async function submitCreate() {
    if (!createForm.name.trim()) {
      setCreateError('Naam is verplicht.');
      return;
    }
    if (!createForm.stageId) {
      setCreateError('Kies een stage.');
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const { contactLabel: _cLabel, ...payload } = createForm;
      void _cLabel;
      const res = await fetch('/api/crm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          expectedRevenue: Number(createForm.expectedRevenue) || 0,
          type: 'lead',
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCreateError(body.error ?? `HTTP ${res.status}`);
        return;
      }
      setCreateOpen(false);
      await fetchAll();
      if (body.id) router.push(`/crm/${body.id}`);
    } finally {
      setCreating(false);
    }
  }

  // Group leads by stage for pipeline view
  const byStage = useMemo(() => {
    const map = new Map<string, CrmLead[]>();
    for (const s of stages) map.set(s.id, []);
    for (const l of filtered) {
      const arr = map.get(l.stageId);
      if (arr) arr.push(l);
    }
    return map;
  }, [stages, filtered]);

  const fmt = (n: number) =>
    new Intl.NumberFormat('nl-NL', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0,
    }).format(n);

  const title = useMemo(() => {
    if (view === 'companies') return 'Companies';
    if (view === 'people') return 'People';
    if (view === 'pipeline') return 'Pipeline';
    if (view === 'all') return 'Alle leads';
    if (view === 'won') return 'Gewonnen';
    if (view === 'lost') return 'Verloren';
    if (view === 'mine') return 'Mijn deals';
    return 'CRM';
  }, [view]);

  return (
    <div className="flex h-full bg-[#fafbfd]">
      {/* SIDEBAR */}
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
          <div className="text-[0.625rem] uppercase font-semibold text-gray-primary px-[0.625rem] mb-[0.25rem] tracking-wide">
            Records
          </div>
          <SidebarLink
            icon={<Building2 className="h-[1.125rem] w-[1.125rem]" />}
            label="Companies"
            active={view === 'companies'}
            onClick={() => nav('companies')}
          />
          <SidebarLink
            icon={<UserIcon className="h-[1.125rem] w-[1.125rem]" />}
            label="People"
            active={view === 'people'}
            onClick={() => nav('people')}
          />

          <div className="text-[0.625rem] uppercase font-semibold text-gray-primary px-[0.625rem] mt-[1rem] mb-[0.25rem] tracking-wide">
            Deals
          </div>
          <SidebarLink
            icon={<TrendingUp className="h-[1.125rem] w-[1.125rem]" />}
            label="Pipeline"
            active={view === 'pipeline'}
            onClick={() => nav('pipeline')}
          />
          <SidebarLink
            icon={<UsersIcon className="h-[1.125rem] w-[1.125rem]" />}
            label="Alle leads"
            active={view === 'all'}
            count={leads.length}
            onClick={() => nav('all')}
          />
          <SidebarLink
            icon={<Trophy className="h-[1.125rem] w-[1.125rem]" />}
            label="Gewonnen"
            active={view === 'won'}
            count={leads.filter((l) => l.stage?.isWon).length}
            onClick={() => nav('won')}
          />
          <SidebarLink
            icon={<Frown className="h-[1.125rem] w-[1.125rem]" />}
            label="Verloren"
            active={view === 'lost'}
            count={
              leads.filter(
                (l) => l.stage?.name === 'Verloren' || l.stage?.name === 'Lost'
              ).length
            }
            onClick={() => nav('lost')}
          />
        </nav>

        <div className="mt-[1.25rem]">
          <div className="text-[0.625rem] uppercase font-semibold text-gray-primary px-[0.625rem] mb-[0.25rem] tracking-wide">
            Pipeline waarde
          </div>
          <div className="px-[0.625rem] py-[0.5rem] rounded-md bg-[#f6f5fd]">
            <div className="text-[0.6875rem] text-gray-primary">Totaal</div>
            <div className="text-[1rem] font-semibold tabular-nums">
              {fmt(totalRevenue)}
            </div>
            <div className="text-[0.6875rem] text-green-600 tabular-nums mt-[0.25rem]">
              Won: {fmt(wonRevenue)}
            </div>
          </div>
        </div>

        <div className="mt-auto text-[0.6875rem] text-gray-primary">
          <p className="m-0">{leads.length} leads</p>
          <p className="m-0">{stages.length} stages</p>
        </div>
      </aside>

      {/* MAIN */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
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
              title="Pipeline"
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
              title="Lijst"
            >
              <ListIcon className="h-[1rem] w-[1rem]" />
            </button>
          </div>
        </div>

        {view === 'companies' ? (
          // Companies spreadsheet runs in its own flex-column with the
          // horizontal scrollbar pinned to the bottom of the viewport.
          // No outer overflow-auto so the table owns its scroll.
          <div className="flex-1 min-h-0 min-w-0 flex flex-col px-[1.5rem] pt-[1rem] pb-[0.75rem] h-[calc(100vh-3rem)]">
            <div className="flex items-center justify-between mb-[1rem] shrink-0">
              <h2 className="text-xl font-medium m-0">{title}</h2>
            </div>
            <CompaniesSpreadsheetView />
          </div>
        ) : (
          <div className="flex-1 overflow-auto">
            <div className="px-[1.5rem] py-[1rem]">
              <div className="flex items-center justify-between mb-[1rem]">
                <h2 className="text-xl font-medium m-0">{title}</h2>
                <span className="text-[0.75rem] text-gray-primary">
                  {filtered.length} leads · {fmt(totalRevenue)}
                </span>
              </div>

              {view === 'people' ? (
                <div className="border-2 border-dashed border-gray-third rounded-md py-[4rem] text-center">
                  <UserIcon className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />
                  <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">
                    People view komt hierna — zelfde spreadsheet, gericht op personen.
                  </p>
                </div>
              ) : loading ? (
                <p className="text-center py-[3rem] text-gray-primary text-[0.875rem]">
                  Laden...
                </p>
              ) : view === 'pipeline' && !listView ? (
                <PipelineKanban
                  stages={stages}
                  byStage={byStage}
                  fmt={fmt}
                  onOpenLead={(id) => router.push(`/crm/${id}`)}
                />
              ) : (
                <LeadsTable
                  leads={filtered}
                  fmt={fmt}
                  onOpenLead={(id) => router.push(`/crm/${id}`)}
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-[34rem]">
          <DialogHeader>
            <DialogTitle>Nieuwe lead</DialogTitle>
            <DialogDescription>
              Leg een commerciële kans vast. Je kunt later een klant of project
              koppelen.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-[0.75rem]">
            <div>
              <label className="text-[0.75rem] text-gray-primary">Onderwerp</label>
              <Input
                value={createForm.name}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder="bv. 50 zonnepanelen voor Acme"
                autoFocus
              />
            </div>
            <div>
              <label className="text-[0.75rem] text-gray-primary">
                Klant (uit Contacten)
              </label>
              <Many2One
                value={createForm.contactId}
                display={createForm.contactLabel}
                placeholder="Zoek of maak een contact..."
                fetchOptions={fetchContacts}
                onChange={(id, option) =>
                  setCreateForm((f) => ({
                    ...f,
                    contactId: id,
                    contactLabel: option?.label ?? null,
                    // Auto-fill the denormalized display names from the picked contact
                    contactName: option?.label ?? f.contactName,
                    partnerName: f.partnerName,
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
            <div className="grid grid-cols-2 gap-[0.5rem]">
              <div>
                <label className="text-[0.75rem] text-gray-primary">
                  Contactpersoon (vrije tekst)
                </label>
                <Input
                  value={createForm.contactName}
                  onChange={(e) =>
                    setCreateForm((f) => ({
                      ...f,
                      contactName: e.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <label className="text-[0.75rem] text-gray-primary">
                  Bedrijf (vrije tekst)
                </label>
                <Input
                  value={createForm.partnerName}
                  onChange={(e) =>
                    setCreateForm((f) => ({
                      ...f,
                      partnerName: e.target.value,
                    }))
                  }
                />
              </div>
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
                />
              </div>
              <div>
                <label className="text-[0.75rem] text-gray-primary">
                  Verwacht (€)
                </label>
                <Input
                  type="number"
                  value={createForm.expectedRevenue}
                  onChange={(e) =>
                    setCreateForm((f) => ({
                      ...f,
                      expectedRevenue: e.target.value,
                    }))
                  }
                  placeholder="0"
                />
              </div>
            </div>
            <div>
              <label className="text-[0.75rem] text-gray-primary">Stage</label>
              <Select
                value={createForm.stageId}
                onValueChange={(v) =>
                  setCreateForm((f) => ({ ...f, stageId: v }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Kies een stage" />
                </SelectTrigger>
                <SelectContent>
                  {stages.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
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
        <span className="text-[0.6875rem] tabular-nums">{count}</span>
      )}
    </button>
  );
}

function PipelineKanban({
  stages,
  byStage,
  fmt,
  onOpenLead,
}: {
  stages: CrmStage[];
  byStage: Map<string, CrmLead[]>;
  fmt: (n: number) => string;
  onOpenLead: (id: string) => void;
}) {
  return (
    <div className="flex gap-[0.75rem] overflow-x-auto pb-[1rem]">
      {stages.map((stage) => {
        const leads = byStage.get(stage.id) ?? [];
        const total = leads.reduce((s, l) => s + l.expectedRevenue, 0);
        return (
          <div
            key={stage.id}
            className="w-[16rem] shrink-0 bg-white border border-gray-third rounded-md flex flex-col"
          >
            <div className="p-[0.75rem] border-b">
              <div className="flex items-center gap-[0.375rem]">
                <span
                  className="h-[0.5rem] w-[0.5rem] rounded-full"
                  style={{ background: stage.color }}
                />
                <span className="font-semibold text-[0.875rem] text-[#212b36]">{stage.name}</span>
                <span className="ml-auto text-[0.6875rem] text-gray-primary tabular-nums">
                  {leads.length}
                </span>
              </div>
              <div className="text-[0.6875rem] text-gray-primary tabular-nums mt-[0.25rem]">
                {fmt(total)}
              </div>
            </div>
            <div className="flex-1 p-[0.5rem] space-y-[0.5rem] overflow-y-auto max-h-[60vh]">
              {leads.length === 0 ? (
                <p className="text-[0.6875rem] text-gray-primary text-center py-[1rem]">
                  Geen leads
                </p>
              ) : (
                leads.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onOpenLead(l.id)}
                    className="w-full text-left border border-gray-third rounded-md bg-white hover:border-primary p-[0.625rem]"
                  >
                    <div className="font-medium text-[0.8125rem] line-clamp-2 text-[#212b36]">
                      {l.name}
                    </div>
                    {l.partnerName && (
                      <div className="text-[0.6875rem] text-gray-primary truncate mt-[0.125rem]">
                        {l.partnerName}
                      </div>
                    )}
                    <div className="flex items-center justify-between text-[0.6875rem] mt-[0.5rem] pt-[0.375rem] border-t">
                      <span className="text-primary tabular-nums font-medium">
                        {fmt(l.expectedRevenue)}
                      </span>
                      <span className="text-gray-primary">
                        {l.probability}%
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function LeadsTable({
  leads,
  fmt,
  onOpenLead,
}: {
  leads: CrmLead[];
  fmt: (n: number) => string;
  onOpenLead: (id: string) => void;
}) {
  if (leads.length === 0) {
    return (
      <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
        <Pin className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />
        <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">
          Geen leads in deze view.
        </p>
      </div>
    );
  }
  return (
    <div className="border border-gray-third rounded-md bg-white overflow-hidden">
      <table className="w-full text-[0.875rem]">
        <thead className="bg-[#f6f5fd] text-gray-primary text-[0.75rem]">
          <tr>
            <th className="text-left p-[0.75rem]">Onderwerp</th>
            <th className="text-left p-[0.75rem] hidden md:table-cell">Klant</th>
            <th className="text-left p-[0.75rem] hidden lg:table-cell">Stage</th>
            <th className="text-right p-[0.75rem]">Verwacht</th>
            <th className="text-right p-[0.75rem] hidden md:table-cell">Kans</th>
            <th className="text-left p-[0.75rem] hidden lg:table-cell">
              Bijgewerkt
            </th>
          </tr>
        </thead>
        <tbody>
          {leads.map((l) => (
            <tr
              key={l.id}
              className="border-t hover:bg-white-hover cursor-pointer"
              onClick={() => onOpenLead(l.id)}
            >
              <td className="p-[0.75rem]">
                <div className="font-medium text-[#212b36]">{l.name}</div>
                {l.contactName && (
                  <div className="text-[0.6875rem] text-gray-primary">
                    {l.contactName}
                  </div>
                )}
              </td>
              <td className="p-[0.75rem] hidden md:table-cell text-gray-primary">
                {l.partnerName ?? '—'}
              </td>
              <td className="p-[0.75rem] hidden lg:table-cell">
                <span className="inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem] bg-[#f6f5fd] text-primary">
                  {l.stage?.name ?? '—'}
                </span>
              </td>
              <td className="p-[0.75rem] text-right tabular-nums font-medium">
                {fmt(l.expectedRevenue)}
              </td>
              <td className="p-[0.75rem] hidden md:table-cell text-right tabular-nums text-gray-primary">
                {l.probability}%
              </td>
              <td className="p-[0.75rem] hidden lg:table-cell text-[0.6875rem] text-gray-primary">
                {formatRelativeTime(l.updatedAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
