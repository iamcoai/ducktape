'use client';

/**
 * Facturen — myDrive style rebuild.
 *
 * Sidebar filters by status (draft/posted/paid/overdue/cancelled), main area
 * shows invoice cards / list with financial totals in sidebar widget.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  X,
  LayoutGrid,
  List as ListIcon,
  Receipt,
  FileText,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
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
import { Many2One, type Many2OneOption } from '@/components/ui/many2one';
import { cn } from '@/lib/utils';
import { formatRelativeTime } from '@/lib/knowledge/file-utils';

interface InvoiceRow {
  id: string;
  number: string;
  type: 'invoice' | 'bill' | 'credit_note';
  status: 'draft' | 'posted' | 'paid' | 'cancelled';
  date: string;
  dueDate: string | null;
  customerName: string;
  customerEmail: string | null;
  amountUntaxed: number;
  amountTax: number;
  amountTotal: number;
  currency: string;
  contactId: string | null;
  projectId: string | null;
  user: { id: string; name: string | null; email: string } | null;
  lines: Array<{ id: string; description: string; quantity: number; unitPrice: number }>;
  payments?: Array<{ id: string; amount: number }>;
  createdAt: string;
  updatedAt: string;
}

type ViewFilter = 'all' | 'draft' | 'posted' | 'paid' | 'overdue' | 'cancelled';

const STATUS_LABEL: Record<InvoiceRow['status'], string> = {
  draft: 'Concept',
  posted: 'Verstuurd',
  paid: 'Betaald',
  cancelled: 'Geannuleerd',
};

const STATUS_COLOR: Record<InvoiceRow['status'], string> = {
  draft: 'bg-gray-100 text-gray-700',
  posted: 'bg-blue-100 text-blue-700',
  paid: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
};

export default function InvoicesPage() {
  const router = useRouter();
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ViewFilter>('all');
  const [listView, setListView] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    customerName: '',
    customerEmail: '',
    dueDate: '',
    contactId: null as string | null,
    contactLabel: null as string | null,
    projectId: null as string | null,
    projectLabel: null as string | null,
    description: '',
    quantity: 1,
    unitPrice: 0,
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/invoices');
      if (res.ok) {
        const data = await res.json();
        setInvoices(Array.isArray(data) ? data : data.invoices ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const isOverdue = useCallback((inv: InvoiceRow) => {
    if (inv.status !== 'posted') return false;
    if (!inv.dueDate) return false;
    return new Date(inv.dueDate) < new Date();
  }, []);

  const filtered = useMemo(() => {
    let pool = invoices;
    if (view === 'draft') pool = pool.filter((i) => i.status === 'draft');
    if (view === 'posted') pool = pool.filter((i) => i.status === 'posted');
    if (view === 'paid') pool = pool.filter((i) => i.status === 'paid');
    if (view === 'cancelled') pool = pool.filter((i) => i.status === 'cancelled');
    if (view === 'overdue') pool = pool.filter(isOverdue);
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      pool = pool.filter(
        (i) =>
          i.number.toLowerCase().includes(q) ||
          i.customerName.toLowerCase().includes(q) ||
          (i.customerEmail ?? '').toLowerCase().includes(q)
      );
    }
    return pool;
  }, [invoices, view, searchQuery, isOverdue]);

  const counts = useMemo(() => {
    const c = { all: invoices.length, draft: 0, posted: 0, paid: 0, overdue: 0, cancelled: 0 };
    for (const i of invoices) {
      if (i.status === 'draft') c.draft++;
      if (i.status === 'posted') c.posted++;
      if (i.status === 'paid') c.paid++;
      if (i.status === 'cancelled') c.cancelled++;
      if (isOverdue(i)) c.overdue++;
    }
    return c;
  }, [invoices, isOverdue]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, i) => {
        acc.total += i.amountTotal;
        if (i.status === 'paid') acc.paid += i.amountTotal;
        if (i.status === 'posted') acc.outstanding += i.amountTotal;
        return acc;
      },
      { total: 0, paid: 0, outstanding: 0 }
    );
  }, [filtered]);

  const fetchContacts = useCallback(async (q: string): Promise<Many2OneOption[]> => {
    const res = await fetch(`/api/contacts?isCustomer=true&limit=20${q ? `&search=${encodeURIComponent(q)}` : ''}`);
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data) ? data : data.contacts ?? [];
    return list.map((c: { id: string; name: string; email?: string | null; isCompany?: boolean }) => ({
      id: c.id,
      label: c.name,
      hint: c.email ?? undefined,
      secondary: c.isCompany ? 'Bedrijf' : 'Persoon',
    }));
  }, []);

  const fetchProjects = useCallback(async (q: string): Promise<Many2OneOption[]> => {
    const res = await fetch(`/api/projects?limit=20${q ? `&search=${encodeURIComponent(q)}` : ''}`);
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data) ? data : data.projects ?? [];
    return list.map((p: { id: string; name: string; prefix: string; status: string }) => ({
      id: p.id,
      label: p.name,
      hint: p.prefix,
      secondary: p.status,
    }));
  }, []);

  function nav(target: ViewFilter) {
    setView(target);
    setSearchQuery('');
  }

  function openCreate() {
    setCreateForm({
      customerName: '',
      customerEmail: '',
      dueDate: '',
      contactId: null,
      contactLabel: null,
      projectId: null,
      projectLabel: null,
      description: '',
      quantity: 1,
      unitPrice: 0,
    });
    setCreateError(null);
    setCreateOpen(true);
  }

  async function submitCreate() {
    if (!createForm.customerName.trim() && !createForm.contactLabel) {
      setCreateError('Kies een klant of typ een naam.');
      return;
    }
    if (!createForm.description.trim()) {
      setCreateError('Voeg tenminste 1 regel toe.');
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const payload = {
        customerName: createForm.customerName || createForm.contactLabel || '',
        customerEmail: createForm.customerEmail || undefined,
        dueDate: createForm.dueDate || undefined,
        contactId: createForm.contactId,
        projectId: createForm.projectId,
        lines: [
          {
            description: createForm.description,
            quantity: createForm.quantity,
            unitPrice: createForm.unitPrice,
            taxPercent: 21,
          },
        ],
      };
      const res = await fetch('/api/invoices', {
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
      if (body.id) router.push(`/invoices/${body.id}`);
    } finally {
      setCreating(false);
    }
  }

  const title = useMemo(() => {
    if (view === 'all') return 'Alle Facturen';
    if (view === 'overdue') return 'Vervallen';
    return STATUS_LABEL[view as InvoiceRow['status']];
  }, [view]);

  const fmt = (n: number) => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(n);

  return (
    <div className="flex h-full bg-[#fafbfd]">
      <aside className="w-[15rem] shrink-0 border-r bg-white p-[1rem] flex flex-col">
        <button type="button" onClick={openCreate} className="flex items-center justify-center bg-primary hover:bg-primary/90 rounded-md px-[0.5rem] py-[0.625rem] text-white font-medium text-[0.875rem] transition-colors">
          <Plus className="h-[1rem] w-[1rem] mr-[0.25rem]" />NIEUW
        </button>
        <nav className="mt-[1.5rem] flex flex-col gap-[0.25rem]">
          <SidebarLink icon={<Receipt className="h-[1.125rem] w-[1.125rem]" />} label="Alle" active={view === 'all'} count={counts.all} onClick={() => nav('all')} />
          <SidebarLink icon={<FileText className="h-[1.125rem] w-[1.125rem]" />} label="Concept" active={view === 'draft'} count={counts.draft} onClick={() => nav('draft')} />
          <SidebarLink icon={<Clock className="h-[1.125rem] w-[1.125rem]" />} label="Verstuurd" active={view === 'posted'} count={counts.posted} onClick={() => nav('posted')} />
          <SidebarLink icon={<AlertTriangle className="h-[1.125rem] w-[1.125rem]" />} label="Vervallen" active={view === 'overdue'} count={counts.overdue} onClick={() => nav('overdue')} destructive />
          <SidebarLink icon={<CheckCircle2 className="h-[1.125rem] w-[1.125rem]" />} label="Betaald" active={view === 'paid'} count={counts.paid} onClick={() => nav('paid')} />
          <SidebarLink icon={<XCircle className="h-[1.125rem] w-[1.125rem]" />} label="Geannuleerd" active={view === 'cancelled'} count={counts.cancelled} onClick={() => nav('cancelled')} />
        </nav>

        <div className="mt-[1.25rem]">
          <div className="text-[0.625rem] uppercase font-semibold text-gray-primary px-[0.625rem] mb-[0.25rem] tracking-wide">Financieel</div>
          <div className="px-[0.625rem] py-[0.5rem] rounded-md bg-[#f6f5fd] space-y-[0.25rem]">
            <div>
              <div className="text-[0.6875rem] text-gray-primary">Totaal in view</div>
              <div className="text-[0.9375rem] font-semibold tabular-nums text-[#212b36]">{fmt(totals.total)}</div>
            </div>
            <div>
              <div className="text-[0.6875rem] text-gray-primary">Betaald</div>
              <div className="text-[0.8125rem] font-medium tabular-nums text-green-600">{fmt(totals.paid)}</div>
            </div>
            <div>
              <div className="text-[0.6875rem] text-gray-primary">Openstaand</div>
              <div className="text-[0.8125rem] font-medium tabular-nums text-amber-600">{fmt(totals.outstanding)}</div>
            </div>
          </div>
        </div>

        <div className="mt-auto text-[0.6875rem] text-gray-primary">
          <p className="m-0">{counts.all} facturen</p>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="border-b bg-white px-[1.5rem] py-[0.75rem] flex items-center gap-[1rem]">
          <div className="relative flex-1 max-w-[28rem]">
            <Search className="absolute left-[0.75rem] top-1/2 -translate-y-1/2 h-[1rem] w-[1rem] text-gray-primary" />
            <Input type="text" placeholder={`Zoeken in ${title.toLowerCase()}...`} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-[2.25rem] h-[2.25rem] bg-[#f6f5fd] border-0" />
            {searchQuery && <button type="button" onClick={() => setSearchQuery('')} className="absolute right-[0.75rem] top-1/2 -translate-y-1/2 text-gray-primary hover:text-foreground"><X className="h-[0.875rem] w-[0.875rem]" /></button>}
          </div>
          <div className="flex items-center gap-[0.5rem] ml-auto">
            <button type="button" onClick={() => setListView(false)} className={cn('p-[0.375rem] rounded-md', !listView ? 'text-primary bg-primary/10' : 'text-gray-primary')}><LayoutGrid className="h-[1rem] w-[1rem]" /></button>
            <button type="button" onClick={() => setListView(true)} className={cn('p-[0.375rem] rounded-md', listView ? 'text-primary bg-primary/10' : 'text-gray-primary')}><ListIcon className="h-[1rem] w-[1rem]" /></button>
          </div>
        </div>

        <div className="flex-1 overflow-auto px-[1.5rem] py-[1rem]">
          <div className="flex items-center justify-between mb-[1rem]">
            <h2 className="text-xl font-medium m-0 text-[#212b36]">{title}</h2>
            <span className="text-[0.75rem] text-gray-primary">{filtered.length} factu{filtered.length !== 1 ? 'ren' : 'ur'} · {fmt(totals.total)}</span>
          </div>

          {loading ? (
            <p className="text-center py-[3rem] text-gray-primary text-[0.875rem]">Laden...</p>
          ) : filtered.length === 0 ? (
            <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
              <Receipt className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />
              <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">{searchQuery ? 'Geen facturen gevonden.' : 'Nog geen facturen in deze view.'}</p>
            </div>
          ) : !listView ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-[1rem]">
              {filtered.map((i) => <InvoiceCard key={i.id} invoice={i} onOpen={() => router.push(`/invoices/${i.id}`)} fmt={fmt} overdue={isOverdue(i)} />)}
            </div>
          ) : (
            <div className="border border-gray-third rounded-md bg-white overflow-hidden">
              <table className="w-full text-[0.875rem]">
                <thead className="bg-[#f6f5fd] text-gray-primary text-[0.75rem]">
                  <tr>
                    <th className="text-left p-[0.75rem]">Nummer</th>
                    <th className="text-left p-[0.75rem] hidden md:table-cell">Klant</th>
                    <th className="text-left p-[0.75rem] hidden lg:table-cell">Datum</th>
                    <th className="text-left p-[0.75rem] hidden lg:table-cell">Vervalt</th>
                    <th className="text-left p-[0.75rem]">Status</th>
                    <th className="text-right p-[0.75rem]">Bedrag</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((i) => (
                    <tr key={i.id} className="border-t hover:bg-white-hover cursor-pointer" onClick={() => router.push(`/invoices/${i.id}`)}>
                      <td className="p-[0.75rem] font-medium text-[#212b36]">{i.number}</td>
                      <td className="p-[0.75rem] hidden md:table-cell text-gray-primary">{i.customerName}</td>
                      <td className="p-[0.75rem] hidden lg:table-cell text-gray-primary tabular-nums">{new Date(i.date).toLocaleDateString('nl-NL')}</td>
                      <td className={cn('p-[0.75rem] hidden lg:table-cell tabular-nums', isOverdue(i) ? 'text-red-600 font-medium' : 'text-gray-primary')}>{i.dueDate ? new Date(i.dueDate).toLocaleDateString('nl-NL') : '—'}</td>
                      <td className="p-[0.75rem]"><span className={cn('inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem]', STATUS_COLOR[i.status])}>{STATUS_LABEL[i.status]}</span></td>
                      <td className="p-[0.75rem] text-right tabular-nums font-medium text-[#212b36]">{fmt(i.amountTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-[34rem]">
          <DialogHeader>
            <DialogTitle>Nieuwe factuur</DialogTitle>
            <DialogDescription>Maak een factuur. Koppel optioneel aan klant en project.</DialogDescription>
          </DialogHeader>
          <div className="space-y-[0.75rem]">
            <div>
              <label className="text-[0.75rem] text-gray-primary">Klant</label>
              <Many2One
                value={createForm.contactId}
                display={createForm.contactLabel}
                placeholder="Zoek een klant uit Contacten..."
                fetchOptions={fetchContacts}
                onChange={(id, option) => setCreateForm((f) => ({ ...f, contactId: id, contactLabel: option?.label ?? null, customerName: option?.label ?? f.customerName }))}
                quickCreate={{
                  label: (q) => `+ Nieuw contact "${q}"`,
                  onCreate: async (q) => {
                    const res = await fetch('/api/contacts', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ name: q, type: 'person', isCustomer: true }),
                    });
                    if (!res.ok) return null;
                    const c = await res.json();
                    return { id: c.id, label: c.name };
                  },
                }}
              />
            </div>
            <div>
              <label className="text-[0.75rem] text-gray-primary">Project (optioneel)</label>
              <Many2One
                value={createForm.projectId}
                display={createForm.projectLabel}
                placeholder="Koppel aan een project..."
                fetchOptions={fetchProjects}
                onChange={(id, option) => setCreateForm((f) => ({ ...f, projectId: id, projectLabel: option?.label ?? null }))}
              />
            </div>
            <div>
              <label className="text-[0.75rem] text-gray-primary">Vervaldatum (optioneel)</label>
              <Input type="date" value={createForm.dueDate} onChange={(e) => setCreateForm((f) => ({ ...f, dueDate: e.target.value }))} />
            </div>
            <div className="border-t pt-[0.75rem]">
              <div className="text-[0.75rem] text-gray-primary mb-[0.5rem]">Eerste factuurregel</div>
              <Input value={createForm.description} onChange={(e) => setCreateForm((f) => ({ ...f, description: e.target.value }))} placeholder="Omschrijving" />
              <div className="grid grid-cols-2 gap-[0.5rem] mt-[0.5rem]">
                <div>
                  <label className="text-[0.6875rem] text-gray-primary">Aantal</label>
                  <Input type="number" min="1" value={createForm.quantity} onChange={(e) => setCreateForm((f) => ({ ...f, quantity: Number(e.target.value) }))} />
                </div>
                <div>
                  <label className="text-[0.6875rem] text-gray-primary">Prijs</label>
                  <Input type="number" min="0" step="0.01" value={createForm.unitPrice} onChange={(e) => setCreateForm((f) => ({ ...f, unitPrice: Number(e.target.value) }))} />
                </div>
              </div>
            </div>
            {createError && <div className="text-[0.75rem] text-destructive">{createError}</div>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Annuleren</Button>
            <Button onClick={submitCreate} disabled={creating}>{creating ? 'Aanmaken…' : 'Aanmaken'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SidebarLink({ icon, label, active, count, onClick, destructive }: { icon: React.ReactNode; label: string; active: boolean; count?: number; onClick: () => void; destructive?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cn('flex items-center gap-[0.625rem] px-[0.625rem] py-[0.5rem] rounded-md text-[0.875rem] transition-colors text-left', active ? (destructive ? 'text-red-500 bg-red-50' : 'text-primary bg-[#f6f5fd]') : 'text-gray-primary hover:bg-[#f6f5fd]')}>
      {icon}
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-[0.6875rem] tabular-nums">{count}</span>}
    </button>
  );
}

function InvoiceCard({ invoice, onOpen, fmt, overdue }: { invoice: InvoiceRow; onOpen: () => void; fmt: (n: number) => string; overdue: boolean }) {
  return (
    <button type="button" onClick={onOpen} className={cn('text-left border rounded-md bg-white p-[1rem] hover:border-primary transition-colors flex flex-col gap-[0.5rem]', overdue ? 'border-red-300' : 'border-gray-third')}>
      <div className="flex items-start justify-between gap-[0.5rem]">
        <span className="text-[0.875rem] font-bold text-primary tabular-nums">{invoice.number}</span>
        <span className={cn('inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem]', STATUS_COLOR[invoice.status])}>{STATUS_LABEL[invoice.status]}</span>
      </div>
      <div>
        <div className="text-[0.875rem] font-medium text-[#212b36] line-clamp-1">{invoice.customerName}</div>
        <div className="text-[0.6875rem] text-gray-primary line-clamp-1">{invoice.customerEmail ?? '—'}</div>
      </div>
      <div className="flex items-center justify-between text-[0.6875rem] text-gray-primary mt-auto pt-[0.5rem] border-t">
        <span>{invoice.lines.length} regel{invoice.lines.length !== 1 ? 's' : ''}</span>
        <span className="text-[#212b36] font-semibold tabular-nums">{fmt(invoice.amountTotal)}</span>
      </div>
      <div className="flex items-center justify-between text-[0.625rem]">
        <span className="text-gray-primary">{new Date(invoice.date).toLocaleDateString('nl-NL')}</span>
        {invoice.dueDate && (
          <span className={cn(overdue ? 'text-red-600 font-medium' : 'text-gray-primary')}>
            {overdue ? 'Vervallen ' : 'Vervalt '}{new Date(invoice.dueDate).toLocaleDateString('nl-NL')}
          </span>
        )}
      </div>
      <div className="text-[0.625rem] text-gray-primary flex items-center justify-end gap-[0.125rem]">
        {formatRelativeTime(invoice.updatedAt)}
        <ChevronRight className="h-[0.625rem] w-[0.625rem]" />
      </div>
    </button>
  );
}
