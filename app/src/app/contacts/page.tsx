'use client';

/**
 * Contacten — myDrive style rebuild.
 *
 * Central res.partner-style entity: customers, suppliers, companies,
 * persons all in one list, with sidebar filters mirroring Odoo.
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
  User as UserIcon,
  Star,
  Truck,
  Archive,
  Mail,
  Phone,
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
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { formatRelativeTime } from '@/lib/knowledge/file-utils';

interface ContactRow {
  id: string;
  name: string;
  type: 'person' | 'company';
  isCompany: boolean;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  city: string | null;
  isCustomer: boolean;
  isSupplier: boolean;
  active: boolean;
  parent: { id: string; name: string } | null;
  _count?: { children: number };
  createdAt: string;
  updatedAt: string;
}

type ViewFilter =
  | 'all'
  | 'customers'
  | 'suppliers'
  | 'companies'
  | 'persons'
  | 'archived';

export default function ContactsPage() {
  const router = useRouter();
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ViewFilter>('all');
  const [listView, setListView] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    type: 'person' as 'person' | 'company',
    email: '',
    phone: '',
    jobTitle: '',
    city: '',
    isCustomer: true,
    isSupplier: false,
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/contacts?limit=500');
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.contacts ?? [];
        setContacts(list);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const filtered = useMemo(() => {
    let pool = contacts;
    if (view === 'customers') pool = pool.filter((c) => c.isCustomer);
    if (view === 'suppliers') pool = pool.filter((c) => c.isSupplier);
    if (view === 'companies') pool = pool.filter((c) => c.isCompany);
    if (view === 'persons') pool = pool.filter((c) => !c.isCompany);
    if (view === 'archived') pool = pool.filter((c) => !c.active);
    if (view !== 'archived') pool = pool.filter((c) => c.active);
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      pool = pool.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.email ?? '').toLowerCase().includes(q) ||
          (c.phone ?? '').toLowerCase().includes(q) ||
          (c.jobTitle ?? '').toLowerCase().includes(q) ||
          (c.city ?? '').toLowerCase().includes(q)
      );
    }
    return pool;
  }, [contacts, view, searchQuery]);

  const counts = useMemo(() => {
    const c = {
      all: contacts.filter((x) => x.active).length,
      customers: 0,
      suppliers: 0,
      companies: 0,
      persons: 0,
      archived: 0,
    };
    for (const x of contacts) {
      if (!x.active) {
        c.archived++;
        continue;
      }
      if (x.isCustomer) c.customers++;
      if (x.isSupplier) c.suppliers++;
      if (x.isCompany) c.companies++;
      else c.persons++;
    }
    return c;
  }, [contacts]);

  function nav(target: ViewFilter) {
    setView(target);
    setSearchQuery('');
  }

  function openCreate() {
    setCreateForm({
      name: '',
      type: 'person',
      email: '',
      phone: '',
      jobTitle: '',
      city: '',
      isCustomer: true,
      isSupplier: false,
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
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createForm),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCreateError(body.error ?? `HTTP ${res.status}`);
        return;
      }
      setCreateOpen(false);
      await fetchAll();
      if (body.id) router.push(`/contacts/${body.id}`);
    } finally {
      setCreating(false);
    }
  }

  const title = useMemo(() => {
    if (view === 'all') return 'Alle Contacten';
    if (view === 'customers') return 'Klanten';
    if (view === 'suppliers') return 'Leveranciers';
    if (view === 'companies') return 'Bedrijven';
    if (view === 'persons') return 'Personen';
    if (view === 'archived') return 'Gearchiveerd';
    return 'Contacten';
  }, [view]);

  return (
    <div className="flex h-full bg-[#fafbfd]">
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
          <SidebarLink icon={<UsersIcon className="h-[1.125rem] w-[1.125rem]" />} label="Alle" active={view === 'all'} count={counts.all} onClick={() => nav('all')} />
          <SidebarLink icon={<Star className="h-[1.125rem] w-[1.125rem]" />} label="Klanten" active={view === 'customers'} count={counts.customers} onClick={() => nav('customers')} />
          <SidebarLink icon={<Truck className="h-[1.125rem] w-[1.125rem]" />} label="Leveranciers" active={view === 'suppliers'} count={counts.suppliers} onClick={() => nav('suppliers')} />
          <SidebarLink icon={<Building2 className="h-[1.125rem] w-[1.125rem]" />} label="Bedrijven" active={view === 'companies'} count={counts.companies} onClick={() => nav('companies')} />
          <SidebarLink icon={<UserIcon className="h-[1.125rem] w-[1.125rem]" />} label="Personen" active={view === 'persons'} count={counts.persons} onClick={() => nav('persons')} />
          <SidebarLink icon={<Archive className="h-[1.125rem] w-[1.125rem]" />} label="Gearchiveerd" active={view === 'archived'} count={counts.archived} onClick={() => nav('archived')} />
        </nav>
        <div className="mt-auto text-[0.6875rem] text-gray-primary">
          <p className="m-0">{counts.all + counts.archived} totaal</p>
          <p className="m-0">{counts.customers} klanten</p>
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
            <button type="button" onClick={() => setListView(false)} className={cn('p-[0.375rem] rounded-md', !listView ? 'text-primary bg-primary/10' : 'text-gray-primary')} title="Raster"><LayoutGrid className="h-[1rem] w-[1rem]" /></button>
            <button type="button" onClick={() => setListView(true)} className={cn('p-[0.375rem] rounded-md', listView ? 'text-primary bg-primary/10' : 'text-gray-primary')} title="Lijst"><ListIcon className="h-[1rem] w-[1rem]" /></button>
          </div>
        </div>

        <div className="flex-1 overflow-auto px-[1.5rem] py-[1rem]">
          <div className="flex items-center justify-between mb-[1rem]">
            <h2 className="text-xl font-medium m-0 text-[#212b36]">{title}</h2>
            {filtered.length > 0 && (
              <span className="text-[0.75rem] text-gray-primary">{filtered.length} contact{filtered.length !== 1 ? 'en' : ''}</span>
            )}
          </div>

          {loading ? (
            <p className="text-center py-[3rem] text-gray-primary text-[0.875rem]">Laden...</p>
          ) : filtered.length === 0 ? (
            <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
              <UsersIcon className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />
              <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">{searchQuery ? 'Geen contacten gevonden.' : 'Nog geen contacten in deze view.'}</p>
            </div>
          ) : !listView ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-[1rem]">
              {filtered.map((c) => (
                <ContactCard key={c.id} contact={c} onOpen={() => router.push(`/contacts/${c.id}`)} />
              ))}
            </div>
          ) : (
            <table className="w-full text-[0.875rem]">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-[0.75rem] font-medium text-[#212b36]">Naam</th>
                  <th className="text-left p-[0.75rem] font-medium text-[#212b36] hidden md:table-cell">Email</th>
                  <th className="text-left p-[0.75rem] font-medium text-[#212b36] hidden md:table-cell">Telefoon</th>
                  <th className="text-left p-[0.75rem] font-medium text-[#212b36] hidden lg:table-cell">Plaats</th>
                  <th className="text-left p-[0.75rem] font-medium text-[#212b36] hidden lg:table-cell">Type</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id} className="border-b hover:bg-white-hover cursor-pointer" onClick={() => router.push(`/contacts/${c.id}`)}>
                    <td className="p-[0.75rem]">
                      <div className="flex items-center gap-[0.5rem]">
                        <Avatar contact={c} size="sm" />
                        <div>
                          <div className="font-medium text-[#212b36]">{c.name}</div>
                          {c.parent && <div className="text-[0.6875rem] text-gray-primary">{c.parent.name}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="p-[0.75rem] hidden md:table-cell text-gray-primary">{c.email ?? '—'}</td>
                    <td className="p-[0.75rem] hidden md:table-cell text-gray-primary">{c.phone ?? c.mobile ?? '—'}</td>
                    <td className="p-[0.75rem] hidden lg:table-cell text-gray-primary">{c.city ?? '—'}</td>
                    <td className="p-[0.75rem] hidden lg:table-cell">
                      <div className="flex gap-[0.25rem]">
                        {c.isCustomer && <Pill color="green">Klant</Pill>}
                        {c.isSupplier && <Pill color="blue">Leverancier</Pill>}
                        {!c.isCustomer && !c.isSupplier && <Pill color="gray">Overig</Pill>}
                      </div>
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
            <DialogTitle>Nieuw contact</DialogTitle>
            <DialogDescription>Maak een nieuwe klant, leverancier, bedrijf of persoon aan.</DialogDescription>
          </DialogHeader>
          <div className="space-y-[0.75rem]">
            <div className="flex gap-[0.25rem] p-[0.25rem] bg-[#f6f5fd] rounded-md">
              <button type="button" onClick={() => setCreateForm((f) => ({ ...f, type: 'person' }))} className={cn('flex-1 px-[0.625rem] py-[0.375rem] rounded text-[0.8125rem] font-medium transition-colors', createForm.type === 'person' ? 'bg-white text-primary shadow-sm' : 'text-gray-primary')}>Persoon</button>
              <button type="button" onClick={() => setCreateForm((f) => ({ ...f, type: 'company' }))} className={cn('flex-1 px-[0.625rem] py-[0.375rem] rounded text-[0.8125rem] font-medium transition-colors', createForm.type === 'company' ? 'bg-white text-primary shadow-sm' : 'text-gray-primary')}>Bedrijf</button>
            </div>
            <div>
              <label className="text-[0.75rem] text-gray-primary">Naam</label>
              <Input value={createForm.name} onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))} placeholder={createForm.type === 'company' ? 'Bedrijfsnaam' : 'Volledige naam'} autoFocus />
            </div>
            <div className="grid grid-cols-2 gap-[0.5rem]">
              <div>
                <label className="text-[0.75rem] text-gray-primary">Email</label>
                <Input type="email" value={createForm.email} onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))} />
              </div>
              <div>
                <label className="text-[0.75rem] text-gray-primary">Telefoon</label>
                <Input value={createForm.phone} onChange={(e) => setCreateForm((f) => ({ ...f, phone: e.target.value }))} />
              </div>
            </div>
            {createForm.type === 'person' && (
              <div>
                <label className="text-[0.75rem] text-gray-primary">Functie</label>
                <Input value={createForm.jobTitle} onChange={(e) => setCreateForm((f) => ({ ...f, jobTitle: e.target.value }))} placeholder="bv. CTO" />
              </div>
            )}
            <div>
              <label className="text-[0.75rem] text-gray-primary">Plaats</label>
              <Input value={createForm.city} onChange={(e) => setCreateForm((f) => ({ ...f, city: e.target.value }))} />
            </div>
            <div className="flex items-center justify-between rounded-md border p-[0.625rem]">
              <div>
                <div className="text-[0.8125rem] font-medium text-[#212b36]">Klant</div>
                <div className="text-[0.6875rem] text-gray-primary">Kan facturen en projecten ontvangen</div>
              </div>
              <Switch checked={createForm.isCustomer} onCheckedChange={(v) => setCreateForm((f) => ({ ...f, isCustomer: v }))} />
            </div>
            <div className="flex items-center justify-between rounded-md border p-[0.625rem]">
              <div>
                <div className="text-[0.8125rem] font-medium text-[#212b36]">Leverancier</div>
                <div className="text-[0.6875rem] text-gray-primary">Kan inkoop-facturen ontvangen</div>
              </div>
              <Switch checked={createForm.isSupplier} onCheckedChange={(v) => setCreateForm((f) => ({ ...f, isSupplier: v }))} />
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

function Pill({ children, color }: { children: React.ReactNode; color: 'green' | 'blue' | 'gray' }) {
  const cls = {
    green: 'bg-green-100 text-green-700',
    blue: 'bg-blue-100 text-blue-700',
    gray: 'bg-gray-100 text-gray-700',
  }[color];
  return <span className={cn('inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem]', cls)}>{children}</span>;
}

function Avatar({ contact, size = 'md' }: { contact: Pick<ContactRow, 'name' | 'isCompany'>; size?: 'sm' | 'md' | 'lg' }) {
  const sizes = {
    sm: 'h-[2rem] w-[2rem] text-[0.6875rem]',
    md: 'h-[2.5rem] w-[2.5rem] text-[0.875rem]',
    lg: 'h-[3rem] w-[3rem] text-[1rem]',
  } as const;
  const initials = contact.name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  const colors = ['#3c85ee', '#10b981', '#f59e0b', '#a855f7', '#ef4444', '#0ea5e9', '#14b8a6'];
  const idx = contact.name.split('').reduce((s, c) => s + c.charCodeAt(0), 0) % colors.length;
  return (
    <span className={cn('inline-flex items-center justify-center rounded-full text-white font-semibold shrink-0', contact.isCompany && 'rounded-md', sizes[size])} style={{ background: colors[idx] }}>
      {contact.isCompany ? <Building2 className="h-[50%] w-[50%]" /> : initials}
    </span>
  );
}

function ContactCard({ contact, onOpen }: { contact: ContactRow; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="text-left border border-gray-third rounded-md bg-white p-[1rem] hover:border-primary transition-colors flex flex-col gap-[0.625rem]">
      <div className="flex items-start justify-between gap-[0.5rem]">
        <Avatar contact={contact} size="md" />
        <div className="flex gap-[0.25rem]">
          {contact.isCustomer && <Pill color="green">Klant</Pill>}
          {contact.isSupplier && <Pill color="blue">Leverancier</Pill>}
        </div>
      </div>
      <div>
        <div className="font-medium text-[0.9375rem] text-[#212b36] line-clamp-1">{contact.name}</div>
        {(contact.jobTitle || contact.parent?.name) && (
          <div className="text-[0.75rem] text-gray-primary line-clamp-1 mt-[0.125rem]">
            {contact.jobTitle}
            {contact.jobTitle && contact.parent?.name && ' · '}
            {contact.parent?.name}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-[0.25rem] text-[0.6875rem] text-gray-primary">
        {contact.email && (
          <span className="inline-flex items-center gap-[0.25rem] truncate">
            <Mail className="h-[0.75rem] w-[0.75rem] shrink-0" /><span className="truncate">{contact.email}</span>
          </span>
        )}
        {(contact.phone || contact.mobile) && (
          <span className="inline-flex items-center gap-[0.25rem]">
            <Phone className="h-[0.75rem] w-[0.75rem]" />{contact.phone ?? contact.mobile}
          </span>
        )}
      </div>
      <div className="flex items-center justify-between text-[0.6875rem] text-gray-primary mt-auto pt-[0.5rem] border-t">
        <span>{contact.city ?? (contact.isCompany ? 'Bedrijf' : 'Persoon')}</span>
        <span className="inline-flex items-center gap-[0.25rem]">{formatRelativeTime(contact.updatedAt)}<ChevronRight className="h-[0.75rem] w-[0.75rem]" /></span>
      </div>
    </button>
  );
}
