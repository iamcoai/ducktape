'use client';

import { useEffect, useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card,
  CardContent,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Plus,
  Search,
  Mail,
  Phone,
  Smartphone,
  Building2,
  User,
  MapPin,
  Globe,
  Pencil,
  Trash2,
  Loader2,
  LayoutGrid,
  LayoutList,
  Briefcase,
  Tag,
  Hash,
  FileText,
  Users,
  ChevronRight,
  X,
  TrendingUp,
  Receipt,
  ShoppingCart,
  DollarSign,
} from 'lucide-react';

/* ---------- Types (mirrors Odoo res.partner fields) ---------- */

interface ContactParent {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
}

interface ContactChild {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  jobTitle: string | null;
  type: string;
  isCompany: boolean;
  avatar: string | null;
  city: string | null;
  country: string | null;
}

interface Contact {
  id: string;
  name: string;
  type: 'person' | 'company';
  isCompany: boolean;
  title: string | null;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  website: string | null;
  street: string | null;
  street2: string | null;
  city: string | null;
  zip: string | null;
  state: string | null;
  country: string | null;
  vatNumber: string | null;
  companyRegistry: string | null;
  ref: string | null;
  isCustomer: boolean;
  isSupplier: boolean;
  tags: string;
  color: number;
  parentId: string | null;
  parent: ContactParent | null;
  children?: ContactChild[];
  notes: string | null;
  avatar: string | null;
  userId: string;
  active: boolean;
  activity?: ContactActivity;
  _count: { children: number };
  createdAt: string;
  updatedAt: string;
}

interface ContactActivity {
  leads: Array<{ id: string; name: string; stage: string; revenue: number; wonStatus: string }>;
  invoices: Array<{ id: string; number: string; amount: number; status: string }>;
  saleOrders: Array<{ id: string; number: string; amount: number; status: string }>;
  webOrders: Array<{ id: string; orderNumber: string; amount: number; status: string }>;
  posOrders: Array<{ id: string; number: string; amount: number; status: string }>;
}

interface ContactStats {
  total: number;
  customers: number;
  suppliers: number;
  companies: number;
  persons: number;
}

interface ContactForm {
  name: string;
  type: 'person' | 'company';
  title: string;
  jobTitle: string;
  email: string;
  phone: string;
  mobile: string;
  website: string;
  street: string;
  street2: string;
  city: string;
  zip: string;
  state: string;
  country: string;
  vatNumber: string;
  companyRegistry: string;
  ref: string;
  isCustomer: boolean;
  isSupplier: boolean;
  tags: string;
  parentId: string;
  notes: string;
}

const emptyForm: ContactForm = {
  name: '',
  type: 'person',
  title: '',
  jobTitle: '',
  email: '',
  phone: '',
  mobile: '',
  website: '',
  street: '',
  street2: '',
  city: '',
  zip: '',
  state: '',
  country: '',
  vatNumber: '',
  companyRegistry: '',
  ref: '',
  isCustomer: false,
  isSupplier: false,
  tags: '',
  parentId: '',
  notes: '',
};

/* ---------- Helpers ---------- */

/** Odoo-style avatar initials — first letters of first 2 words */
function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

/** Parse tags JSON string, fallback to comma-separated */
function parseTags(tags: string): string[] {
  if (!tags) return [];
  try {
    const parsed = JSON.parse(tags);
    if (Array.isArray(parsed)) return parsed.filter(Boolean);
  } catch {
    // Fall back to comma-separated
  }
  return tags.split(',').map(t => t.trim()).filter(Boolean);
}

/* Odoo-style color palette (from res.partner kanban) */
const TAG_COLORS = [
  'bg-blue-100 text-blue-800',
  'bg-green-100 text-green-800',
  'bg-yellow-100 text-yellow-800',
  'bg-red-100 text-red-800',
  'bg-purple-100 text-purple-800',
  'bg-pink-100 text-pink-800',
  'bg-indigo-100 text-indigo-800',
  'bg-teal-100 text-teal-800',
];

/* ---------- Main Page ---------- */

export default function ContactsPage() {
  const queryClient = useQueryClient();

  // View state
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  // Dialog / Sheet state
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [form, setForm] = useState<ContactForm>({ ...emptyForm });

  // Data queries
  const { data: contactsData, isLoading } = useQuery({
    queryKey: ['contacts', searchQuery, typeFilter, roleFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchQuery) params.set('search', searchQuery);
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (roleFilter === 'customer') params.set('isCustomer', 'true');
      if (roleFilter === 'supplier') params.set('isSupplier', 'true');
      const res = await fetch(`/api/contacts?${params}`);
      if (!res.ok) throw new Error('Fout bij ophalen');
      return res.json() as Promise<{ contacts: Contact[]; total: number }>;
    },
  });

  const { data: stats } = useQuery({
    queryKey: ['contacts-stats'],
    queryFn: async () => {
      const res = await fetch('/api/contacts/stats');
      if (!res.ok) throw new Error('Fout bij ophalen stats');
      return res.json() as Promise<ContactStats>;
    },
  });

  const { data: companies } = useQuery({
    queryKey: ['contacts-companies'],
    queryFn: async () => {
      const res = await fetch('/api/contacts?type=company&limit=500');
      if (!res.ok) throw new Error('Fout');
      return (await res.json()).contacts as Contact[];
    },
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: async (data: ContactForm) => {
      const body = {
        ...data,
        tags: data.tags || undefined,
        parentId: data.parentId || undefined,
        title: data.title || undefined,
        jobTitle: data.jobTitle || undefined,
        email: data.email || undefined,
        phone: data.phone || undefined,
        mobile: data.mobile || undefined,
        website: data.website || undefined,
        street: data.street || undefined,
        street2: data.street2 || undefined,
        city: data.city || undefined,
        zip: data.zip || undefined,
        state: data.state || undefined,
        country: data.country || undefined,
        vatNumber: data.vatNumber || undefined,
        companyRegistry: data.companyRegistry || undefined,
        ref: data.ref || undefined,
        notes: data.notes || undefined,
      };
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Fout');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      queryClient.invalidateQueries({ queryKey: ['contacts-stats'] });
      queryClient.invalidateQueries({ queryKey: ['contacts-companies'] });
      setCreateOpen(false);
      setForm({ ...emptyForm });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<ContactForm> }) => {
      const body: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(data)) {
        if (typeof v === 'string' && v === '' && k !== 'name') {
          body[k] = null;
        } else {
          body[k] = v;
        }
      }
      const res = await fetch(`/api/contacts/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Fout');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      queryClient.invalidateQueries({ queryKey: ['contacts-stats'] });
      queryClient.invalidateQueries({ queryKey: ['contacts-companies'] });
      setEditOpen(false);
      if (selectedContact) {
        // Re-fetch the detail
        fetchContactDetail(selectedContact.id);
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/contacts/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Fout');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      queryClient.invalidateQueries({ queryKey: ['contacts-stats'] });
      setDetailOpen(false);
      setSelectedContact(null);
    },
  });

  // Fetch single contact detail
  const fetchContactDetail = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/contacts/${id}`);
      if (res.ok) {
        const contact = await res.json();
        setSelectedContact(contact);
      }
    } catch {
      // ignore
    }
  }, []);

  const openDetail = useCallback((contact: Contact) => {
    setDetailOpen(true);
    fetchContactDetail(contact.id);
  }, [fetchContactDetail]);

  const openEdit = useCallback((contact: Contact) => {
    setForm({
      name: contact.name,
      type: contact.type as 'person' | 'company',
      title: contact.title || '',
      jobTitle: contact.jobTitle || '',
      email: contact.email || '',
      phone: contact.phone || '',
      mobile: contact.mobile || '',
      website: contact.website || '',
      street: contact.street || '',
      street2: contact.street2 || '',
      city: contact.city || '',
      zip: contact.zip || '',
      state: contact.state || '',
      country: contact.country || '',
      vatNumber: contact.vatNumber || '',
      companyRegistry: contact.companyRegistry || '',
      ref: contact.ref || '',
      isCustomer: contact.isCustomer,
      isSupplier: contact.isSupplier,
      tags: contact.tags,
      parentId: contact.parentId || '',
      notes: contact.notes || '',
    });
    setEditOpen(true);
  }, []);

  const contacts = contactsData?.contacts ?? [];

  return (
    <div className="flex flex-col gap-[1.5rem] p-[1.5rem]">

      {/* ========== Header — Odoo action_contacts top bar ========== */}
      <div className="flex flex-col gap-[1rem] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[1.75rem] font-bold tracking-tight">Contacten</h1>
          <p className="text-[0.875rem] text-muted-foreground">
            Beheer je klanten, leveranciers en contactpersonen
          </p>
        </div>
        <Button onClick={() => { setForm({ ...emptyForm }); setCreateOpen(true); }}>
          <Plus className="mr-[0.5rem] h-[1rem] w-[1rem]" />
          Nieuw contact
        </Button>
      </div>

      {/* ========== Stats cards — Odoo action bar statistics ========== */}
      {stats && (
        <div className="grid grid-cols-2 gap-[0.75rem] sm:grid-cols-5">
          <StatCard label="Totaal" value={stats.total} icon={<Users className="h-[1rem] w-[1rem]" />} />
          <StatCard label="Klanten" value={stats.customers} icon={<User className="h-[1rem] w-[1rem]" />} />
          <StatCard label="Leveranciers" value={stats.suppliers} icon={<Building2 className="h-[1rem] w-[1rem]" />} />
          <StatCard label="Bedrijven" value={stats.companies} icon={<Building2 className="h-[1rem] w-[1rem]" />} />
          <StatCard label="Personen" value={stats.persons} icon={<User className="h-[1rem] w-[1rem]" />} />
        </div>
      )}

      {/* ========== Filters — Odoo view_res_partner_filter ========== */}
      <div className="flex flex-col gap-[0.75rem] sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-[0.75rem] top-1/2 h-[1rem] w-[1rem] -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Zoek op naam, e-mail, telefoon, referentie..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-[2.25rem]"
          />
        </div>

        {/* Odoo filter: Persons / Companies */}
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[10rem]">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle types</SelectItem>
            <SelectItem value="person">Personen</SelectItem>
            <SelectItem value="company">Bedrijven</SelectItem>
          </SelectContent>
        </Select>

        {/* Odoo filter: Customer / Supplier */}
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-[10rem]">
            <SelectValue placeholder="Rol" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle rollen</SelectItem>
            <SelectItem value="customer">Klanten</SelectItem>
            <SelectItem value="supplier">Leveranciers</SelectItem>
          </SelectContent>
        </Select>

        {/* View toggle — Odoo: list,kanban */}
        <div className="flex gap-[0.25rem] rounded-[var(--radius)] border p-[0.25rem]">
          <Button
            variant={viewMode === 'kanban' ? 'secondary' : 'ghost'}
            size="icon"
            className="h-[2rem] w-[2rem]"
            onClick={() => setViewMode('kanban')}
          >
            <LayoutGrid className="h-[1rem] w-[1rem]" />
          </Button>
          <Button
            variant={viewMode === 'list' ? 'secondary' : 'ghost'}
            size="icon"
            className="h-[2rem] w-[2rem]"
            onClick={() => setViewMode('list')}
          >
            <LayoutList className="h-[1rem] w-[1rem]" />
          </Button>
        </div>
      </div>

      {/* ========== Content ========== */}
      {isLoading ? (
        <div className="flex items-center justify-center py-[4rem]">
          <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
        </div>
      ) : contacts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-[4rem] text-center">
          <Users className="h-[3rem] w-[3rem] text-muted-foreground/50 mb-[1rem]" />
          <p className="text-[1.125rem] font-medium">Geen contacten gevonden</p>
          <p className="text-[0.875rem] text-muted-foreground mt-[0.25rem]">
            Maak je eerste contact aan om te beginnen
          </p>
        </div>
      ) : viewMode === 'kanban' ? (
        /* ===== Kanban / Card view — Odoo res_partner_kanban_view ===== */
        <div className="grid grid-cols-1 gap-[0.75rem] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {contacts.map((contact) => (
            <ContactCard key={contact.id} contact={contact} onClick={() => openDetail(contact)} />
          ))}
        </div>
      ) : (
        /* ===== List view — Odoo view_partner_tree ===== */
        <div className="rounded-[var(--radius)] border">
          <div className="overflow-x-auto">
            <table className="w-full text-[0.875rem]">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-[0.75rem] py-[0.625rem] text-left font-medium">Naam</th>
                  <th className="px-[0.75rem] py-[0.625rem] text-left font-medium hidden sm:table-cell">E-mail</th>
                  <th className="px-[0.75rem] py-[0.625rem] text-left font-medium hidden md:table-cell">Telefoon</th>
                  <th className="px-[0.75rem] py-[0.625rem] text-left font-medium hidden lg:table-cell">Plaats</th>
                  <th className="px-[0.75rem] py-[0.625rem] text-left font-medium hidden lg:table-cell">Land</th>
                  <th className="px-[0.75rem] py-[0.625rem] text-left font-medium hidden xl:table-cell">Tags</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((contact) => (
                  <tr
                    key={contact.id}
                    className="border-b last:border-0 hover:bg-muted/30 cursor-pointer transition-colors"
                    onClick={() => openDetail(contact)}
                  >
                    {/* Odoo: avatar + complete_name */}
                    <td className="px-[0.75rem] py-[0.5rem]">
                      <div className="flex items-center gap-[0.625rem]">
                        <Avatar name={contact.name} isCompany={contact.isCompany} />
                        <div className="min-w-0">
                          <div className="font-medium truncate">{contact.name}</div>
                          {contact.parent && (
                            <div className="text-[0.75rem] text-muted-foreground truncate">
                              {contact.parent.name}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-[0.75rem] py-[0.5rem] hidden sm:table-cell text-muted-foreground truncate max-w-[12rem]">
                      {contact.email || '-'}
                    </td>
                    <td className="px-[0.75rem] py-[0.5rem] hidden md:table-cell text-muted-foreground">
                      {contact.phone || '-'}
                    </td>
                    <td className="px-[0.75rem] py-[0.5rem] hidden lg:table-cell text-muted-foreground">
                      {contact.city || '-'}
                    </td>
                    <td className="px-[0.75rem] py-[0.5rem] hidden lg:table-cell text-muted-foreground">
                      {contact.country || '-'}
                    </td>
                    <td className="px-[0.75rem] py-[0.5rem] hidden xl:table-cell">
                      <div className="flex gap-[0.25rem] flex-wrap">
                        {parseTags(contact.tags).slice(0, 3).map((tag, i) => (
                          <Badge key={tag} variant="outline" className={`text-[0.625rem] ${TAG_COLORS[i % TAG_COLORS.length]}`}>
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========== Create Dialog — Odoo view_partner_form (create mode) ========== */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-[40rem] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nieuw contact</DialogTitle>
            <DialogDescription>
              Voeg een nieuw contact toe aan je adresboek
            </DialogDescription>
          </DialogHeader>
          <ContactFormFields
            form={form}
            setForm={setForm}
            companies={companies ?? []}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Annuleren
            </Button>
            <Button
              onClick={() => createMutation.mutate(form)}
              disabled={!form.name || createMutation.isPending}
            >
              {createMutation.isPending && <Loader2 className="mr-[0.5rem] h-[1rem] w-[1rem] animate-spin" />}
              Opslaan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========== Edit Dialog ========== */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-[40rem] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Contact bewerken</DialogTitle>
            <DialogDescription>
              Pas de gegevens van dit contact aan
            </DialogDescription>
          </DialogHeader>
          <ContactFormFields
            form={form}
            setForm={setForm}
            companies={companies ?? []}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Annuleren
            </Button>
            <Button
              onClick={() => {
                if (selectedContact) {
                  updateMutation.mutate({ id: selectedContact.id, data: form });
                }
              }}
              disabled={!form.name || updateMutation.isPending}
            >
              {updateMutation.isPending && <Loader2 className="mr-[0.5rem] h-[1rem] w-[1rem] animate-spin" />}
              Opslaan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========== Detail Sheet — Odoo view_partner_form (read mode) ========== */}
      <Sheet open={detailOpen} onOpenChange={setDetailOpen}>
        <SheetContent className="w-full sm:max-w-[32rem] overflow-y-auto p-0">
          {selectedContact && (
            <ContactDetailPanel
              contact={selectedContact}
              onEdit={() => openEdit(selectedContact)}
              onDelete={() => {
                if (confirm('Weet je zeker dat je dit contact wilt archiveren?')) {
                  deleteMutation.mutate(selectedContact.id);
                }
              }}
              onChildClick={(child) => fetchContactDetail(child.id)}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

/* ========================================================================
   Sub-components
   ======================================================================== */

/* ---------- Avatar (Odoo-style initials with company/person icon) ---------- */
function Avatar({ name, isCompany, className = '' }: { name: string; isCompany: boolean; className?: string }) {
  return (
    <div
      className={`flex h-[2.25rem] w-[2.25rem] shrink-0 items-center justify-center rounded-[var(--radius)] text-[0.75rem] font-semibold ${
        isCompany
          ? 'bg-blue-100 text-blue-700'
          : 'bg-primary/10 text-primary'
      } ${className}`}
    >
      {isCompany ? (
        <Building2 className="h-[1rem] w-[1rem]" />
      ) : (
        getInitials(name)
      )}
    </div>
  );
}

/* ---------- Stat Card ---------- */
function StatCard({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-[0.75rem] p-[0.75rem]">
        <div className="rounded-[var(--radius)] bg-muted p-[0.5rem]">
          {icon}
        </div>
        <div>
          <div className="text-[1.25rem] font-bold leading-none">{value}</div>
          <div className="text-[0.75rem] text-muted-foreground">{label}</div>
        </div>
      </CardContent>
    </Card>
  );
}

/* ---------- Contact Card — Odoo res_partner_kanban_view layout ---------- */
function ContactCard({ contact, onClick }: { contact: Contact; onClick: () => void }) {
  const tags = parseTags(contact.tags);

  return (
    <Card
      className="cursor-pointer transition-all hover:shadow-md hover:border-primary/30"
      onClick={onClick}
    >
      <CardContent className="p-[1rem]">
        {/* Top row: avatar + name — Odoo kanban aside + main */}
        <div className="flex gap-[0.75rem]">
          <Avatar name={contact.name} isCompany={contact.isCompany} className="h-[3rem] w-[3rem] text-[1rem]" />
          <div className="min-w-0 flex-1">
            {/* Odoo: complete_name fw-bold fs-5 */}
            <div className="font-bold text-[0.9375rem] truncate">{contact.name}</div>
            {/* Odoo: parent company name below person name */}
            {contact.parent && (
              <div className="text-[0.75rem] text-muted-foreground truncate">
                {contact.parent.name}
              </div>
            )}
            {/* Odoo: function (job position) */}
            {contact.jobTitle && !contact.isCompany && (
              <div className="text-[0.75rem] text-muted-foreground flex items-center gap-[0.25rem] mt-[0.125rem]">
                <Briefcase className="h-[0.625rem] w-[0.625rem]" />
                <span className="truncate">{contact.jobTitle}</span>
              </div>
            )}
          </div>
        </div>

        {/* Info rows — Odoo kanban: email, phone, location */}
        <div className="mt-[0.75rem] space-y-[0.25rem] text-[0.8125rem]">
          {contact.email && (
            <div className="flex items-center gap-[0.5rem] text-muted-foreground truncate">
              <Mail className="h-[0.75rem] w-[0.75rem] text-primary shrink-0" />
              <span className="truncate">{contact.email}</span>
            </div>
          )}
          {contact.phone && (
            <div className="flex items-center gap-[0.5rem] text-muted-foreground">
              <Phone className="h-[0.75rem] w-[0.75rem] text-primary shrink-0" />
              <span>{contact.phone}</span>
            </div>
          )}
          {(contact.city || contact.country) && (
            <div className="flex items-center gap-[0.5rem] text-muted-foreground">
              <MapPin className="h-[0.75rem] w-[0.75rem] text-primary shrink-0" />
              <span className="truncate">
                {[contact.city, contact.country].filter(Boolean).join(', ')}
              </span>
            </div>
          )}
        </div>

        {/* Footer — Odoo: category_id tags + badges */}
        {(tags.length > 0 || contact.isCustomer || contact.isSupplier) && (
          <div className="mt-[0.75rem] flex flex-wrap gap-[0.25rem]">
            {contact.isCustomer && (
              <Badge variant="outline" className="text-[0.625rem] bg-green-50 text-green-700 border-green-200">
                Klant
              </Badge>
            )}
            {contact.isSupplier && (
              <Badge variant="outline" className="text-[0.625rem] bg-orange-50 text-orange-700 border-orange-200">
                Leverancier
              </Badge>
            )}
            {tags.slice(0, 3).map((tag, i) => (
              <Badge key={tag} variant="outline" className={`text-[0.625rem] ${TAG_COLORS[i % TAG_COLORS.length]}`}>
                {tag}
              </Badge>
            ))}
            {contact._count.children > 0 && (
              <Badge variant="outline" className="text-[0.625rem]">
                {contact._count.children} {contact._count.children === 1 ? 'contact' : 'contacten'}
              </Badge>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ---------- Detail Panel — Odoo view_partner_form layout ---------- */
function ContactDetailPanel({
  contact,
  onEdit,
  onDelete,
  onChildClick,
}: {
  contact: Contact;
  onEdit: () => void;
  onDelete: () => void;
  onChildClick: (child: ContactChild) => void;
}) {
  const tags = parseTags(contact.tags);

  return (
    <div className="flex flex-col h-full">
      {/* Header — Odoo sheet header: image + company_type + name */}
      <div className="p-[1.5rem] border-b">
        <SheetHeader className="mb-[1rem]">
          <SheetTitle className="sr-only">Contact details</SheetTitle>
        </SheetHeader>

        <div className="flex gap-[1rem]">
          {/* Odoo: image_1920 with 130x130 avatar */}
          <Avatar
            name={contact.name}
            isCompany={contact.isCompany}
            className="h-[5rem] w-[5rem] text-[1.5rem] rounded-[0.5rem]"
          />
          <div className="flex-1 min-w-0">
            {/* Odoo: company_type radio */}
            <Badge variant="outline" className="text-[0.625rem] mb-[0.375rem]">
              {contact.isCompany ? 'Bedrijf' : 'Persoon'}
            </Badge>
            {/* Odoo: name h1 */}
            <h2 className="text-[1.25rem] font-bold leading-tight truncate">{contact.name}</h2>
            {/* Odoo: email + phone with icons */}
            {contact.email && (
              <div className="flex items-center gap-[0.375rem] text-[0.8125rem] text-muted-foreground mt-[0.25rem]">
                <Mail className="h-[0.75rem] w-[0.75rem] text-primary" />
                <a href={`mailto:${contact.email}`} className="hover:underline truncate">{contact.email}</a>
              </div>
            )}
            {contact.phone && (
              <div className="flex items-center gap-[0.375rem] text-[0.8125rem] text-muted-foreground">
                <Phone className="h-[0.75rem] w-[0.75rem] text-primary" />
                <a href={`tel:${contact.phone}`} className="hover:underline">{contact.phone}</a>
              </div>
            )}
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex gap-[0.5rem] mt-[1rem]">
          <Button variant="outline" size="sm" onClick={onEdit}>
            <Pencil className="mr-[0.375rem] h-[0.75rem] w-[0.75rem]" />
            Bewerken
          </Button>
          <Button variant="outline" size="sm" className="text-destructive" onClick={onDelete}>
            <Trash2 className="mr-[0.375rem] h-[0.75rem] w-[0.75rem]" />
            Archiveren
          </Button>
        </div>
      </div>

      {/* Body — Odoo notebook tabs */}
      <ScrollArea className="flex-1">
        <Tabs defaultValue="info" className="p-[1.5rem]">
          <TabsList className="mb-[1rem] flex-wrap h-auto gap-[0.25rem]">
            <TabsTrigger value="info">Gegevens</TabsTrigger>
            <TabsTrigger value="activity">
              Activiteit
              {contact.activity && (contact.activity.leads.length + contact.activity.invoices.length + contact.activity.saleOrders.length + contact.activity.webOrders.length + contact.activity.posOrders.length) > 0 && (
                <Badge variant="secondary" className="ml-[0.375rem] text-[0.625rem] px-[0.375rem] py-0 min-w-[1.25rem] h-[1.125rem]">
                  {contact.activity.leads.length + contact.activity.invoices.length + contact.activity.saleOrders.length + contact.activity.webOrders.length + contact.activity.posOrders.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="contacts">
              Contacten {contact.children && contact.children.length > 0 && `(${contact.children.length})`}
            </TabsTrigger>
            <TabsTrigger value="notes">Notities</TabsTrigger>
          </TabsList>

          {/* ===== Tab 1: Info — Odoo form group layout ===== */}
          <TabsContent value="info" className="space-y-[1rem]">
            {/* Left column — Odoo form left group */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[1rem]">
              <div className="space-y-[0.75rem]">
                {/* Odoo: parent_id (Company) */}
                {contact.parent && (
                  <DetailRow icon={<Building2 />} label="Bedrijf" value={contact.parent.name} />
                )}
                {/* Odoo: function (Job Position) */}
                {contact.jobTitle && !contact.isCompany && (
                  <DetailRow icon={<Briefcase />} label="Functie" value={contact.jobTitle} />
                )}
                {/* Odoo: title */}
                {contact.title && (
                  <DetailRow icon={<User />} label="Aanhef" value={contact.title} />
                )}
                {/* Odoo: mobile */}
                {contact.mobile && (
                  <DetailRow icon={<Smartphone />} label="Mobiel" value={contact.mobile} />
                )}
                {/* Odoo: website */}
                {contact.website && (
                  <DetailRow
                    icon={<Globe />}
                    label="Website"
                    value={
                      <a
                        href={contact.website.startsWith('http') ? contact.website : `https://${contact.website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline"
                      >
                        {contact.website}
                      </a>
                    }
                  />
                )}
              </div>

              {/* Right column — address + business */}
              <div className="space-y-[0.75rem]">
                {/* Odoo: address block (o_address_format) */}
                {(contact.street || contact.city || contact.country) && (
                  <div className="space-y-[0.125rem]">
                    <div className="flex items-start gap-[0.5rem]">
                      <MapPin className="h-[0.875rem] w-[0.875rem] text-muted-foreground mt-[0.125rem] shrink-0" />
                      <div className="text-[0.8125rem]">
                        <span className="text-[0.75rem] text-muted-foreground block mb-[0.125rem]">Adres</span>
                        {contact.street && <div>{contact.street}</div>}
                        {contact.street2 && <div>{contact.street2}</div>}
                        <div>
                          {[contact.zip, contact.city].filter(Boolean).join(' ')}
                        </div>
                        {contact.state && <div>{contact.state}</div>}
                        {contact.country && <div>{contact.country}</div>}
                      </div>
                    </div>
                  </div>
                )}
                {/* Odoo: vat */}
                {contact.vatNumber && (
                  <DetailRow icon={<Hash />} label="BTW-nummer" value={contact.vatNumber} />
                )}
                {/* Odoo: company_registry */}
                {contact.companyRegistry && (
                  <DetailRow icon={<Hash />} label="KvK-nummer" value={contact.companyRegistry} />
                )}
                {/* Odoo: ref */}
                {contact.ref && (
                  <DetailRow icon={<Hash />} label="Referentie" value={contact.ref} />
                )}
              </div>
            </div>

            <Separator />

            {/* Tags — Odoo: category_id */}
            <div>
              <span className="text-[0.75rem] font-medium text-muted-foreground block mb-[0.375rem]">
                Tags en classificatie
              </span>
              <div className="flex flex-wrap gap-[0.375rem]">
                {contact.isCustomer && (
                  <Badge className="bg-green-100 text-green-800 border-green-200">Klant</Badge>
                )}
                {contact.isSupplier && (
                  <Badge className="bg-orange-100 text-orange-800 border-orange-200">Leverancier</Badge>
                )}
                {tags.map((tag, i) => (
                  <Badge key={tag} variant="outline" className={TAG_COLORS[i % TAG_COLORS.length]}>
                    {tag}
                  </Badge>
                ))}
                {!contact.isCustomer && !contact.isSupplier && tags.length === 0 && (
                  <span className="text-[0.8125rem] text-muted-foreground">Geen tags</span>
                )}
              </div>
            </div>
          </TabsContent>

          {/* ===== Tab 2: Activity — 360-view across all apps ===== */}
          <TabsContent value="activity" className="space-y-[1rem]">
            {contact.activity ? (
              <>
                {/* CRM Leads */}
                {contact.activity.leads.length > 0 && (
                  <ActivitySection
                    title="CRM Leads"
                    icon={<TrendingUp className="h-[0.875rem] w-[0.875rem]" />}
                    count={contact.activity.leads.length}
                  >
                    {contact.activity.leads.map((lead) => (
                      <div key={lead.id} className="flex items-center justify-between py-[0.5rem] px-[0.75rem] rounded-[var(--radius)] hover:bg-muted/30">
                        <div className="min-w-0 flex-1">
                          <div className="text-[0.8125rem] font-medium truncate">{lead.name}</div>
                          <div className="text-[0.75rem] text-muted-foreground">{lead.stage}</div>
                        </div>
                        <div className="flex items-center gap-[0.5rem] shrink-0">
                          {lead.revenue > 0 && (
                            <span className="text-[0.75rem] font-medium">
                              {new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(lead.revenue)}
                            </span>
                          )}
                          <Badge
                            variant="outline"
                            className={`text-[0.625rem] ${
                              lead.wonStatus === 'won' ? 'bg-green-50 text-green-700 border-green-200' :
                              lead.wonStatus === 'lost' ? 'bg-red-50 text-red-700 border-red-200' :
                              'bg-blue-50 text-blue-700 border-blue-200'
                            }`}
                          >
                            {lead.wonStatus === 'won' ? 'Gewonnen' : lead.wonStatus === 'lost' ? 'Verloren' : 'Open'}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </ActivitySection>
                )}

                {/* Facturen */}
                {contact.activity.invoices.length > 0 && (
                  <ActivitySection
                    title="Facturen"
                    icon={<Receipt className="h-[0.875rem] w-[0.875rem]" />}
                    count={contact.activity.invoices.length}
                  >
                    {contact.activity.invoices.map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between py-[0.5rem] px-[0.75rem] rounded-[var(--radius)] hover:bg-muted/30">
                        <span className="text-[0.8125rem] font-medium">{inv.number}</span>
                        <div className="flex items-center gap-[0.5rem]">
                          <span className="text-[0.75rem] font-medium">
                            {new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(inv.amount)}
                          </span>
                          <Badge
                            variant="outline"
                            className={`text-[0.625rem] ${
                              inv.status === 'paid' ? 'bg-green-50 text-green-700 border-green-200' :
                              inv.status === 'posted' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                              inv.status === 'cancelled' ? 'bg-red-50 text-red-700 border-red-200' :
                              'bg-yellow-50 text-yellow-700 border-yellow-200'
                            }`}
                          >
                            {inv.status === 'paid' ? 'Betaald' : inv.status === 'posted' ? 'Verstuurd' : inv.status === 'cancelled' ? 'Geannuleerd' : 'Concept'}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </ActivitySection>
                )}

                {/* Verkoop */}
                {contact.activity.saleOrders.length > 0 && (
                  <ActivitySection
                    title="Verkooporders"
                    icon={<ShoppingCart className="h-[0.875rem] w-[0.875rem]" />}
                    count={contact.activity.saleOrders.length}
                  >
                    {contact.activity.saleOrders.map((order) => (
                      <div key={order.id} className="flex items-center justify-between py-[0.5rem] px-[0.75rem] rounded-[var(--radius)] hover:bg-muted/30">
                        <span className="text-[0.8125rem] font-medium">{order.number}</span>
                        <div className="flex items-center gap-[0.5rem]">
                          <span className="text-[0.75rem] font-medium">
                            {new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(order.amount)}
                          </span>
                          <Badge
                            variant="outline"
                            className={`text-[0.625rem] ${
                              order.status === 'done' ? 'bg-green-50 text-green-700 border-green-200' :
                              order.status === 'confirmed' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                              order.status === 'cancelled' ? 'bg-red-50 text-red-700 border-red-200' :
                              'bg-yellow-50 text-yellow-700 border-yellow-200'
                            }`}
                          >
                            {order.status === 'done' ? 'Afgerond' : order.status === 'confirmed' ? 'Bevestigd' : order.status === 'cancelled' ? 'Geannuleerd' : 'Offerte'}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </ActivitySection>
                )}

                {/* Web Bestellingen */}
                {contact.activity.webOrders.length > 0 && (
                  <ActivitySection
                    title="Webshop Bestellingen"
                    icon={<Globe className="h-[0.875rem] w-[0.875rem]" />}
                    count={contact.activity.webOrders.length}
                  >
                    {contact.activity.webOrders.map((order) => (
                      <div key={order.id} className="flex items-center justify-between py-[0.5rem] px-[0.75rem] rounded-[var(--radius)] hover:bg-muted/30">
                        <span className="text-[0.8125rem] font-medium">{order.orderNumber}</span>
                        <div className="flex items-center gap-[0.5rem]">
                          <span className="text-[0.75rem] font-medium">
                            {new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(order.amount)}
                          </span>
                          <Badge variant="outline" className="text-[0.625rem]">
                            {order.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </ActivitySection>
                )}

                {/* POS Orders */}
                {contact.activity.posOrders.length > 0 && (
                  <ActivitySection
                    title="Kassa Bestellingen"
                    icon={<DollarSign className="h-[0.875rem] w-[0.875rem]" />}
                    count={contact.activity.posOrders.length}
                  >
                    {contact.activity.posOrders.map((order) => (
                      <div key={order.id} className="flex items-center justify-between py-[0.5rem] px-[0.75rem] rounded-[var(--radius)] hover:bg-muted/30">
                        <span className="text-[0.8125rem] font-medium">{order.number}</span>
                        <div className="flex items-center gap-[0.5rem]">
                          <span className="text-[0.75rem] font-medium">
                            {new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(order.amount)}
                          </span>
                          <Badge variant="outline" className="text-[0.625rem]">
                            {order.status === 'paid' ? 'Betaald' : order.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </ActivitySection>
                )}

                {/* Empty state */}
                {contact.activity.leads.length === 0 &&
                 contact.activity.invoices.length === 0 &&
                 contact.activity.saleOrders.length === 0 &&
                 contact.activity.webOrders.length === 0 &&
                 contact.activity.posOrders.length === 0 && (
                  <div className="flex flex-col items-center py-[2rem] text-center">
                    <FileText className="h-[2rem] w-[2rem] text-muted-foreground/50 mb-[0.5rem]" />
                    <p className="text-[0.875rem] text-muted-foreground">
                      Nog geen gekoppelde leads, facturen of bestellingen
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center justify-center py-[2rem]">
                <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
              </div>
            )}
          </TabsContent>

          {/* ===== Tab 3: Contacts — Odoo child_ids kanban ===== */}
          <TabsContent value="contacts">
            {contact.children && contact.children.length > 0 ? (
              <div className="space-y-[0.5rem]">
                {contact.children.map((child) => (
                  <div
                    key={child.id}
                    className="flex items-center gap-[0.75rem] p-[0.75rem] rounded-[var(--radius)] border hover:bg-muted/30 cursor-pointer transition-colors"
                    onClick={() => onChildClick(child)}
                  >
                    {/* Odoo child kanban: aside avatar + main info */}
                    <Avatar name={child.name} isCompany={child.isCompany} />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-[0.875rem] truncate">{child.name}</div>
                      {child.jobTitle && (
                        <div className="text-[0.75rem] text-muted-foreground flex items-center gap-[0.25rem]">
                          <Briefcase className="h-[0.625rem] w-[0.625rem]" />
                          {child.jobTitle}
                        </div>
                      )}
                      <div className="flex gap-[0.75rem] text-[0.75rem] text-muted-foreground mt-[0.125rem]">
                        {child.email && (
                          <span className="flex items-center gap-[0.25rem] truncate">
                            <Mail className="h-[0.625rem] w-[0.625rem]" />
                            {child.email}
                          </span>
                        )}
                        {child.phone && (
                          <span className="flex items-center gap-[0.25rem]">
                            <Phone className="h-[0.625rem] w-[0.625rem]" />
                            {child.phone}
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="h-[1rem] w-[1rem] text-muted-foreground shrink-0" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center py-[2rem] text-center">
                <Users className="h-[2rem] w-[2rem] text-muted-foreground/50 mb-[0.5rem]" />
                <p className="text-[0.875rem] text-muted-foreground">
                  {contact.isCompany
                    ? 'Geen contactpersonen gekoppeld aan dit bedrijf'
                    : 'Alleen bedrijven kunnen contactpersonen hebben'
                  }
                </p>
              </div>
            )}
          </TabsContent>

          {/* ===== Tab 3: Notes — Odoo internal_notes tab ===== */}
          <TabsContent value="notes">
            {contact.notes ? (
              <div className="prose prose-sm max-w-none text-[0.875rem]">
                <pre className="whitespace-pre-wrap font-sans">{contact.notes}</pre>
              </div>
            ) : (
              <p className="text-[0.875rem] text-muted-foreground">Geen notities</p>
            )}
          </TabsContent>
        </Tabs>
      </ScrollArea>
    </div>
  );
}

/* ---------- Detail Row — reusable field display ---------- */
function DetailRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-[0.5rem]">
      <span className="h-[0.875rem] w-[0.875rem] text-muted-foreground mt-[0.125rem] shrink-0 [&>svg]:h-full [&>svg]:w-full">
        {icon}
      </span>
      <div className="text-[0.8125rem]">
        <span className="text-[0.75rem] text-muted-foreground block">{label}</span>
        <span>{value}</span>
      </div>
    </div>
  );
}

/* ---------- Activity Section — collapsible group for contact 360-view ---------- */
function ActivitySection({
  title,
  icon,
  count,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-[var(--radius)] border">
      <div className="flex items-center gap-[0.5rem] px-[0.75rem] py-[0.5rem] bg-muted/30 border-b">
        {icon}
        <span className="text-[0.8125rem] font-medium flex-1">{title}</span>
        <Badge variant="secondary" className="text-[0.625rem] px-[0.375rem] py-0 min-w-[1.25rem] h-[1.125rem]">
          {count}
        </Badge>
      </div>
      <div className="divide-y">
        {children}
      </div>
    </div>
  );
}

/* ---------- Contact Form — Odoo view_partner_form (edit mode) ---------- */
function ContactFormFields({
  form,
  setForm,
  companies,
}: {
  form: ContactForm;
  setForm: (f: ContactForm) => void;
  companies: Contact[];
}) {
  const update = (field: keyof ContactForm, value: string | boolean) => {
    setForm({ ...form, [field]: value });
  };

  return (
    <div className="space-y-[1.25rem]">
      {/* Odoo: company_type radio */}
      <div>
        <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">Type</label>
        <div className="flex gap-[0.5rem]">
          <Button
            type="button"
            variant={form.type === 'person' ? 'default' : 'outline'}
            size="sm"
            onClick={() => update('type', 'person')}
          >
            <User className="mr-[0.375rem] h-[0.75rem] w-[0.75rem]" />
            Persoon
          </Button>
          <Button
            type="button"
            variant={form.type === 'company' ? 'default' : 'outline'}
            size="sm"
            onClick={() => update('type', 'company')}
          >
            <Building2 className="mr-[0.375rem] h-[0.75rem] w-[0.75rem]" />
            Bedrijf
          </Button>
        </div>
      </div>

      {/* Odoo: name — h1 field */}
      <div>
        <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">
          Naam <span className="text-destructive">*</span>
        </label>
        <Input
          value={form.name}
          onChange={(e) => update('name', e.target.value)}
          placeholder={form.type === 'company' ? 'bijv. Solarif BV' : 'bijv. Jan de Vries'}
          autoFocus
        />
      </div>

      {/* Odoo: parent_id (only for persons) */}
      {form.type === 'person' && (
        <div>
          <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">Bedrijf</label>
          <Select value={form.parentId || 'none'} onValueChange={(v) => update('parentId', v === 'none' ? '' : v)}>
            <SelectTrigger>
              <SelectValue placeholder="Selecteer bedrijf..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Geen bedrijf</SelectItem>
              {companies.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Odoo: function + title (only for persons) */}
      {form.type === 'person' && (
        <div className="grid grid-cols-2 gap-[0.75rem]">
          <div>
            <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">Functie</label>
            <Input
              value={form.jobTitle}
              onChange={(e) => update('jobTitle', e.target.value)}
              placeholder="bijv. Sales Director"
            />
          </div>
          <div>
            <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">Aanhef</label>
            <Select value={form.title || 'none'} onValueChange={(v) => update('title', v === 'none' ? '' : v)}>
              <SelectTrigger>
                <SelectValue placeholder="Aanhef" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Geen</SelectItem>
                <SelectItem value="Dhr.">Dhr.</SelectItem>
                <SelectItem value="Mevr.">Mevr.</SelectItem>
                <SelectItem value="Dr.">Dr.</SelectItem>
                <SelectItem value="Prof.">Prof.</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* Odoo: email + phone + mobile */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-[0.75rem]">
        <div>
          <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">E-mail</label>
          <Input
            type="email"
            value={form.email}
            onChange={(e) => update('email', e.target.value)}
            placeholder="naam@bedrijf.nl"
          />
        </div>
        <div>
          <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">Telefoon</label>
          <Input
            value={form.phone}
            onChange={(e) => update('phone', e.target.value)}
            placeholder="+31 20 1234567"
          />
        </div>
        <div>
          <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">Mobiel</label>
          <Input
            value={form.mobile}
            onChange={(e) => update('mobile', e.target.value)}
            placeholder="+31 6 12345678"
          />
        </div>
        <div>
          <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">Website</label>
          <Input
            value={form.website}
            onChange={(e) => update('website', e.target.value)}
            placeholder="https://www.voorbeeld.nl"
          />
        </div>
      </div>

      {/* Odoo: Address block (o_address_format) */}
      <div>
        <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">Adres</label>
        <div className="space-y-[0.5rem]">
          <Input
            value={form.street}
            onChange={(e) => update('street', e.target.value)}
            placeholder="Straat..."
          />
          <Input
            value={form.street2}
            onChange={(e) => update('street2', e.target.value)}
            placeholder="Straat 2..."
          />
          <div className="grid grid-cols-3 gap-[0.5rem]">
            <Input
              value={form.zip}
              onChange={(e) => update('zip', e.target.value)}
              placeholder="Postcode"
            />
            <Input
              value={form.city}
              onChange={(e) => update('city', e.target.value)}
              placeholder="Plaats"
              className="col-span-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-[0.5rem]">
            <Input
              value={form.state}
              onChange={(e) => update('state', e.target.value)}
              placeholder="Provincie"
            />
            <Input
              value={form.country}
              onChange={(e) => update('country', e.target.value)}
              placeholder="Land"
            />
          </div>
        </div>
      </div>

      {/* Odoo: vat + company_registry (Sales & Purchase tab) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-[0.75rem]">
        <div>
          <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">BTW-nummer</label>
          <Input
            value={form.vatNumber}
            onChange={(e) => update('vatNumber', e.target.value)}
            placeholder="bijv. NL123456789B01"
          />
        </div>
        <div>
          <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">KvK-nummer</label>
          <Input
            value={form.companyRegistry}
            onChange={(e) => update('companyRegistry', e.target.value)}
            placeholder="bijv. 12345678"
          />
        </div>
      </div>

      {/* Odoo: ref (Misc section) */}
      <div>
        <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">Referentie</label>
        <Input
          value={form.ref}
          onChange={(e) => update('ref', e.target.value)}
          placeholder="Interne referentie"
        />
      </div>

      {/* Odoo: category_id + customer/supplier */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-[0.75rem]">
        <div>
          <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">
            Tags <span className="text-[0.75rem] text-muted-foreground">(kommagescheiden)</span>
          </label>
          <Input
            value={form.tags}
            onChange={(e) => update('tags', e.target.value)}
            placeholder='bijv. VIP, B2B, Consulting'
          />
        </div>
        <div className="space-y-[0.5rem]">
          <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">Classificatie</label>
          <div className="flex gap-[0.75rem]">
            <label className="flex items-center gap-[0.375rem] text-[0.8125rem] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isCustomer}
                onChange={(e) => update('isCustomer', e.target.checked)}
                className="rounded"
              />
              Klant
            </label>
            <label className="flex items-center gap-[0.375rem] text-[0.8125rem] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isSupplier}
                onChange={(e) => update('isSupplier', e.target.checked)}
                className="rounded"
              />
              Leverancier
            </label>
          </div>
        </div>
      </div>

      {/* Odoo: Notes tab */}
      <div>
        <label className="text-[0.8125rem] font-medium block mb-[0.375rem]">Notities</label>
        <Textarea
          value={form.notes}
          onChange={(e) => update('notes', e.target.value)}
          placeholder="Interne notities..."
          rows={3}
        />
      </div>
    </div>
  );
}
