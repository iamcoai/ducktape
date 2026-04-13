'use client';

/**
 * Sales — myDrive style rebuild.
 *
 * Sidebar filters by status (Odoo sale.order state machine), main area
 * shows order cards / list. Cross-linked to Contact (Many2one) and
 * Project (via schema `projectId`).
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  X,
  LayoutGrid,
  List as ListIcon,
  ShoppingCart,
  FileText,
  Send,
  CheckCircle2,
  XCircle,
  Clock,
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

interface SaleOrderRow {
  id: string;
  number: string;
  status: 'draft' | 'sent' | 'confirmed' | 'cancelled' | 'done';
  dateOrder: string;
  validityDate: string | null;
  customerName: string;
  customerEmail: string | null;
  amountUntaxed: number;
  amountTax: number;
  amountTotal: number;
  currency: string;
  contactId: string | null;
  projectId: string | null;
  user: { id: string; name: string | null; email: string } | null;
  lines: Array<{ id: string; productName: string; quantity: number; unitPrice: number }>;
  createdAt: string;
  updatedAt: string;
}

type ViewFilter = 'all' | 'draft' | 'sent' | 'confirmed' | 'done' | 'cancelled';

const STATUS_LABEL: Record<SaleOrderRow['status'], string> = {
  draft: 'Concept',
  sent: 'Verstuurd',
  confirmed: 'Bevestigd',
  done: 'Afgerond',
  cancelled: 'Geannuleerd',
};

const STATUS_COLOR: Record<SaleOrderRow['status'], string> = {
  draft: 'bg-gray-100 text-gray-700',
  sent: 'bg-blue-100 text-blue-700',
  confirmed: 'bg-amber-100 text-amber-700',
  done: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
};

export default function SalesPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<SaleOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ViewFilter>('all');
  const [listView, setListView] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    customerName: '',
    customerEmail: '',
    clientOrderRef: '',
    contactId: null as string | null,
    contactLabel: null as string | null,
    projectId: null as string | null,
    projectLabel: null as string | null,
    productName: '',
    quantity: 1,
    unitPrice: 0,
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/sales');
      if (res.ok) {
        const data = await res.json();
        setOrders(Array.isArray(data) ? data : data.orders ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const filtered = useMemo(() => {
    let pool = orders;
    if (view !== 'all') pool = pool.filter((o) => o.status === view);
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      pool = pool.filter(
        (o) =>
          o.number.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          (o.customerEmail ?? '').toLowerCase().includes(q)
      );
    }
    return pool;
  }, [orders, view, searchQuery]);

  const counts = useMemo(() => {
    const c = { all: orders.length, draft: 0, sent: 0, confirmed: 0, done: 0, cancelled: 0 };
    for (const o of orders) c[o.status]++;
    return c;
  }, [orders]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, o) => {
        acc.total += o.amountTotal;
        if (o.status === 'confirmed' || o.status === 'done') acc.confirmed += o.amountTotal;
        return acc;
      },
      { total: 0, confirmed: 0 }
    );
  }, [filtered]);

  /* Many2one fetchers */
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
      clientOrderRef: '',
      contactId: null,
      contactLabel: null,
      projectId: null,
      projectLabel: null,
      productName: '',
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
    if (!createForm.productName.trim()) {
      setCreateError('Voeg tenminste 1 product toe.');
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const payload = {
        customerName: createForm.customerName || createForm.contactLabel || '',
        customerEmail: createForm.customerEmail || undefined,
        clientOrderRef: createForm.clientOrderRef || undefined,
        contactId: createForm.contactId,
        projectId: createForm.projectId,
        lines: [
          {
            productName: createForm.productName,
            quantity: createForm.quantity,
            unitPrice: createForm.unitPrice,
            taxPercent: 21,
            discount: 0,
          },
        ],
      };
      const res = await fetch('/api/sales', {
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
      if (body.id) router.push(`/sales/${body.id}`);
    } finally {
      setCreating(false);
    }
  }

  const title = useMemo(() => {
    if (view === 'all') return 'Alle Orders';
    return STATUS_LABEL[view as Exclude<ViewFilter, 'all'>];
  }, [view]);

  const fmt = (n: number) => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(n);

  return (
    <div className="flex h-full bg-[#fafbfd]">
      <aside className="w-[15rem] shrink-0 border-r bg-white p-[1rem] flex flex-col">
        <button type="button" onClick={openCreate} className="flex items-center justify-center bg-primary hover:bg-primary/90 rounded-md px-[0.5rem] py-[0.625rem] text-white font-medium text-[0.875rem] transition-colors">
          <Plus className="h-[1rem] w-[1rem] mr-[0.25rem]" />NIEUW
        </button>
        <nav className="mt-[1.5rem] flex flex-col gap-[0.25rem]">
          <SidebarLink icon={<ShoppingCart className="h-[1.125rem] w-[1.125rem]" />} label="Alle" active={view === 'all'} count={counts.all} onClick={() => nav('all')} />
          <SidebarLink icon={<FileText className="h-[1.125rem] w-[1.125rem]" />} label="Concept" active={view === 'draft'} count={counts.draft} onClick={() => nav('draft')} />
          <SidebarLink icon={<Send className="h-[1.125rem] w-[1.125rem]" />} label="Verstuurd" active={view === 'sent'} count={counts.sent} onClick={() => nav('sent')} />
          <SidebarLink icon={<Clock className="h-[1.125rem] w-[1.125rem]" />} label="Bevestigd" active={view === 'confirmed'} count={counts.confirmed} onClick={() => nav('confirmed')} />
          <SidebarLink icon={<CheckCircle2 className="h-[1.125rem] w-[1.125rem]" />} label="Afgerond" active={view === 'done'} count={counts.done} onClick={() => nav('done')} />
          <SidebarLink icon={<XCircle className="h-[1.125rem] w-[1.125rem]" />} label="Geannuleerd" active={view === 'cancelled'} count={counts.cancelled} onClick={() => nav('cancelled')} />
        </nav>

        <div className="mt-[1.25rem]">
          <div className="text-[0.625rem] uppercase font-semibold text-gray-primary px-[0.625rem] mb-[0.25rem] tracking-wide">Sales waarde</div>
          <div className="px-[0.625rem] py-[0.5rem] rounded-md bg-[#f6f5fd]">
            <div className="text-[0.6875rem] text-gray-primary">In view</div>
            <div className="text-[1rem] font-semibold tabular-nums text-[#212b36]">{fmt(totals.total)}</div>
            <div className="text-[0.6875rem] text-green-600 tabular-nums mt-[0.25rem]">Confirmed: {fmt(totals.confirmed)}</div>
          </div>
        </div>

        <div className="mt-auto text-[0.6875rem] text-gray-primary">
          <p className="m-0">{counts.all} orders</p>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="border-b bg-white px-[1.5rem] py-[0.75rem] flex items-center gap-[1rem]">
          <div className="relative flex-1 max-w-[28rem]">
            <Search className="absolute left-[0.75rem] top-1/2 -translate-y-1/2 h-[1rem] w-[1rem] text-gray-primary" />
            <Input type="text" placeholder={`Zoeken in ${title.toLowerCase()}...`} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-[2.25rem] h-[2.25rem] bg-[#f6f5fd] border-0" />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery('')} className="absolute right-[0.75rem] top-1/2 -translate-y-1/2 text-gray-primary hover:text-foreground">
                <X className="h-[0.875rem] w-[0.875rem]" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-[0.5rem] ml-auto">
            <button type="button" onClick={() => setListView(false)} className={cn('p-[0.375rem] rounded-md', !listView ? 'text-primary bg-primary/10' : 'text-gray-primary')}><LayoutGrid className="h-[1rem] w-[1rem]" /></button>
            <button type="button" onClick={() => setListView(true)} className={cn('p-[0.375rem] rounded-md', listView ? 'text-primary bg-primary/10' : 'text-gray-primary')}><ListIcon className="h-[1rem] w-[1rem]" /></button>
          </div>
        </div>

        <div className="flex-1 overflow-auto px-[1.5rem] py-[1rem]">
          <div className="flex items-center justify-between mb-[1rem]">
            <h2 className="text-xl font-medium m-0 text-[#212b36]">{title}</h2>
            <span className="text-[0.75rem] text-gray-primary">{filtered.length} order{filtered.length !== 1 ? 's' : ''} · {fmt(totals.total)}</span>
          </div>

          {loading ? (
            <p className="text-center py-[3rem] text-gray-primary text-[0.875rem]">Laden...</p>
          ) : filtered.length === 0 ? (
            <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
              <ShoppingCart className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />
              <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">{searchQuery ? 'Geen orders gevonden.' : 'Nog geen orders in deze view.'}</p>
            </div>
          ) : !listView ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-[1rem]">
              {filtered.map((o) => (
                <SaleCard key={o.id} order={o} onOpen={() => router.push(`/sales/${o.id}`)} fmt={fmt} />
              ))}
            </div>
          ) : (
            <div className="border border-gray-third rounded-md bg-white overflow-hidden">
              <table className="w-full text-[0.875rem]">
                <thead className="bg-[#f6f5fd] text-gray-primary text-[0.75rem]">
                  <tr>
                    <th className="text-left p-[0.75rem]">Nummer</th>
                    <th className="text-left p-[0.75rem] hidden md:table-cell">Klant</th>
                    <th className="text-left p-[0.75rem] hidden lg:table-cell">Datum</th>
                    <th className="text-left p-[0.75rem]">Status</th>
                    <th className="text-right p-[0.75rem]">Bedrag</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((o) => (
                    <tr key={o.id} className="border-t hover:bg-white-hover cursor-pointer" onClick={() => router.push(`/sales/${o.id}`)}>
                      <td className="p-[0.75rem] font-medium text-[#212b36]">{o.number}</td>
                      <td className="p-[0.75rem] hidden md:table-cell text-gray-primary">{o.customerName}</td>
                      <td className="p-[0.75rem] hidden lg:table-cell text-gray-primary tabular-nums">{new Date(o.dateOrder).toLocaleDateString('nl-NL')}</td>
                      <td className="p-[0.75rem]">
                        <span className={cn('inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem]', STATUS_COLOR[o.status])}>{STATUS_LABEL[o.status]}</span>
                      </td>
                      <td className="p-[0.75rem] text-right tabular-nums font-medium text-[#212b36]">{fmt(o.amountTotal)}</td>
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
            <DialogTitle>Nieuwe verkooporder</DialogTitle>
            <DialogDescription>Maak een verkooporder. Koppel optioneel aan klant en project.</DialogDescription>
          </DialogHeader>
          <div className="space-y-[0.75rem]">
            <div>
              <label className="text-[0.75rem] text-gray-primary">Klant</label>
              <Many2One
                value={createForm.contactId}
                display={createForm.contactLabel}
                placeholder="Zoek een klant uit Contacten..."
                fetchOptions={fetchContacts}
                onChange={(id, option) =>
                  setCreateForm((f) => ({
                    ...f,
                    contactId: id,
                    contactLabel: option?.label ?? null,
                    customerName: option?.label ?? f.customerName,
                  }))
                }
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
                onChange={(id, option) =>
                  setCreateForm((f) => ({
                    ...f,
                    projectId: id,
                    projectLabel: option?.label ?? null,
                  }))
                }
              />
            </div>
            <div>
              <label className="text-[0.75rem] text-gray-primary">Referentie (optioneel)</label>
              <Input value={createForm.clientOrderRef} onChange={(e) => setCreateForm((f) => ({ ...f, clientOrderRef: e.target.value }))} placeholder="PO-1234" />
            </div>
            <div className="border-t pt-[0.75rem]">
              <div className="text-[0.75rem] text-gray-primary mb-[0.5rem]">Eerste orderregel</div>
              <Input value={createForm.productName} onChange={(e) => setCreateForm((f) => ({ ...f, productName: e.target.value }))} placeholder="Productnaam" />
              <div className="grid grid-cols-2 gap-[0.5rem] mt-[0.5rem]">
                <div>
                  <label className="text-[0.6875rem] text-gray-primary">Aantal</label>
                  <Input type="number" min="1" value={createForm.quantity} onChange={(e) => setCreateForm((f) => ({ ...f, quantity: Number(e.target.value) }))} />
                </div>
                <div>
                  <label className="text-[0.6875rem] text-gray-primary">Prijs per stuk</label>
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

function SidebarLink({ icon, label, active, count, onClick }: { icon: React.ReactNode; label: string; active: boolean; count?: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn('flex items-center gap-[0.625rem] px-[0.625rem] py-[0.5rem] rounded-md text-[0.875rem] transition-colors text-left', active ? 'text-primary bg-[#f6f5fd]' : 'text-gray-primary hover:bg-[#f6f5fd]')}>
      {icon}
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-[0.6875rem] tabular-nums">{count}</span>}
    </button>
  );
}

function SaleCard({ order, onOpen, fmt }: { order: SaleOrderRow; onOpen: () => void; fmt: (n: number) => string }) {
  return (
    <button type="button" onClick={onOpen} className="text-left border border-gray-third rounded-md bg-white p-[1rem] hover:border-primary transition-colors flex flex-col gap-[0.5rem]">
      <div className="flex items-start justify-between gap-[0.5rem]">
        <span className="text-[0.875rem] font-bold text-primary tabular-nums">{order.number}</span>
        <span className={cn('inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem]', STATUS_COLOR[order.status])}>{STATUS_LABEL[order.status]}</span>
      </div>
      <div>
        <div className="text-[0.875rem] font-medium text-[#212b36] line-clamp-1">{order.customerName}</div>
        <div className="text-[0.6875rem] text-gray-primary line-clamp-1">{order.customerEmail ?? '—'}</div>
      </div>
      <div className="flex items-center justify-between text-[0.6875rem] text-gray-primary mt-auto pt-[0.5rem] border-t">
        <span>{order.lines.length} regel{order.lines.length !== 1 ? 's' : ''}</span>
        <span className="text-[#212b36] font-semibold tabular-nums">{fmt(order.amountTotal)}</span>
      </div>
      <div className="flex items-center justify-between text-[0.625rem] text-gray-primary">
        <span>{new Date(order.dateOrder).toLocaleDateString('nl-NL')}</span>
        <span className="inline-flex items-center gap-[0.125rem]">{formatRelativeTime(order.updatedAt)}<ChevronRight className="h-[0.625rem] w-[0.625rem]" /></span>
      </div>
    </button>
  );
}
