'use client';

/**
 * Contact detail — Drive style header + tabs.
 *
 * Tabs: Overzicht / Projecten / Leads / Verkoop / Facturen / Notities
 *
 * Every tab pulls data from /api/contacts/[id]/related in a single call.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  User as UserIcon,
  Briefcase,
  TrendingUp,
  ShoppingCart,
  Receipt,
  StickyNote,
  Mail,
  Phone,
  Building2,
  MapPin,
  Globe,
  Trophy,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatRelativeTime } from '@/lib/knowledge/file-utils';

interface ContactDetail {
  id: string;
  name: string;
  type: string;
  isCompany: boolean;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  website: string | null;
  street: string | null;
  street2: string | null;
  city: string | null;
  zip: string | null;
  country: string | null;
  vatNumber: string | null;
  companyRegistry: string | null;
  ref: string | null;
  notes: string | null;
  isCustomer: boolean;
  isSupplier: boolean;
  active: boolean;
  parent?: { id: string; name: string } | null;
}

interface RelatedResponse {
  contact: ContactDetail;
  projects: Array<{
    id: string;
    name: string;
    prefix: string;
    color: string;
    status: string;
    description: string | null;
    updatedAt: string;
  }>;
  crmLeads: Array<{
    id: string;
    name: string;
    expectedRevenue: number;
    probability: number;
    stage: { id: string; name: string; color: string; isWon: boolean };
    updatedAt: string;
  }>;
  invoices: Array<{
    id: string;
    number: string;
    status: string;
    date: string;
    amountTotal: number;
    project: { id: string; name: string; prefix: string } | null;
  }>;
  saleOrders: Array<{
    id: string;
    number: string;
    status: string;
    dateOrder: string;
    amountTotal: number;
    project: { id: string; name: string; prefix: string } | null;
  }>;
  totals: {
    projects: number;
    crmLeads: number;
    invoices: number;
    saleOrders: number;
    invoiceTotal: number;
    invoicePaid: number;
    invoiceOutstanding: number;
    saleTotal: number;
    leadPipelineValue: number;
  };
}

type Tab = 'overzicht' | 'projecten' | 'leads' | 'verkoop' | 'facturen' | 'notities';

const TABS: Array<{ key: Tab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'overzicht', label: 'Overzicht', icon: UserIcon },
  { key: 'projecten', label: 'Projecten', icon: Briefcase },
  { key: 'leads', label: 'CRM Leads', icon: TrendingUp },
  { key: 'verkoop', label: 'Verkoop', icon: ShoppingCart },
  { key: 'facturen', label: 'Facturen', icon: Receipt },
  { key: 'notities', label: 'Notities', icon: StickyNote },
];

export default function ContactDetailPage() {
  const params = useParams();
  const router = useRouter();
  const contactId = params.contactId as string;
  const [data, setData] = useState<RelatedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('overzicht');

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/contacts/${contactId}/related`);
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [contactId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const initials = useMemo(() => {
    if (!data?.contact) return '';
    return data.contact.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase();
  }, [data]);

  const fmt = (n: number) =>
    new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(n);

  const c = data?.contact;

  return (
    <div className="flex flex-col h-full bg-[#fafbfd]">
      {/* Header */}
      <div className="border-b bg-white px-[1.5rem] py-[1rem] flex items-center gap-[1rem]">
        <button type="button" onClick={() => router.push('/contacts')} className="text-gray-primary hover:text-foreground">
          <ArrowLeft className="h-[1.125rem] w-[1.125rem]" />
        </button>
        {c ? (
          <>
            <span
              className={cn(
                'h-[2.75rem] w-[2.75rem] flex items-center justify-center text-white font-bold shrink-0',
                c.isCompany ? 'rounded-md' : 'rounded-full'
              )}
              style={{ background: '#3c85ee' }}
            >
              {c.isCompany ? <Building2 className="h-[1.25rem] w-[1.25rem]" /> : initials}
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-[1rem] font-semibold truncate text-[#212b36]">{c.name}</div>
              <div className="flex items-center gap-[0.625rem] text-[0.75rem] text-gray-primary">
                {c.jobTitle && <span>{c.jobTitle}</span>}
                {c.parent && (
                  <span className="inline-flex items-center gap-[0.25rem]">
                    <Building2 className="h-[0.75rem] w-[0.75rem]" />
                    {c.parent.name}
                  </span>
                )}
                {c.email && (
                  <span className="inline-flex items-center gap-[0.25rem]">
                    <Mail className="h-[0.75rem] w-[0.75rem]" />
                    {c.email}
                  </span>
                )}
              </div>
            </div>
            <div className="flex gap-[0.25rem]">
              {c.isCustomer && (
                <span className="inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem] bg-green-100 text-green-700">
                  Klant
                </span>
              )}
              {c.isSupplier && (
                <span className="inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem] bg-blue-100 text-blue-700">
                  Leverancier
                </span>
              )}
            </div>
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
            const count =
              t.key === 'projecten'
                ? data?.totals.projects
                : t.key === 'leads'
                  ? data?.totals.crmLeads
                  : t.key === 'verkoop'
                    ? data?.totals.saleOrders
                    : t.key === 'facturen'
                      ? data?.totals.invoices
                      : undefined;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  'flex items-center gap-[0.375rem] px-[0.75rem] py-[0.375rem] rounded-md text-[0.8125rem] font-medium transition-colors whitespace-nowrap',
                  isActive ? 'bg-[#f6f5fd] text-primary' : 'text-gray-primary hover:bg-[#f6f5fd] hover:text-[#212b36]'
                )}
              >
                <Icon className="h-[0.875rem] w-[0.875rem]" />
                {t.label}
                {count !== undefined && count > 0 && (
                  <span className="text-[0.625rem] tabular-nums">({count})</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto px-[1.5rem] py-[1.25rem]">
        {loading && <p className="text-[0.875rem] text-gray-primary py-[2rem] text-center">Laden…</p>}

        {!loading && c && tab === 'overzicht' && <OverzichtTab contact={c} totals={data!.totals} fmt={fmt} />}

        {!loading && tab === 'projecten' && (
          <RelatedGrid
            empty={{ icon: <Briefcase className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />, text: 'Geen projecten voor dit contact.' }}
            items={data?.projects ?? []}
            render={(p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => router.push(`/projects/${p.id}`)}
                className="text-left border border-gray-third rounded-md bg-white p-[1rem] hover:border-primary flex flex-col gap-[0.5rem]"
              >
                <div className="flex items-start justify-between gap-[0.5rem]">
                  <span className="h-[2rem] w-[2rem] rounded-md flex items-center justify-center text-white text-[0.6875rem] font-bold" style={{ background: p.color }}>{p.prefix}</span>
                  <StatusPill status={p.status.toLowerCase()} />
                </div>
                <div className="font-medium text-[0.875rem] text-[#212b36] line-clamp-1">{p.name}</div>
                {p.description && <p className="text-[0.75rem] text-gray-primary line-clamp-2 m-0">{p.description}</p>}
                <div className="text-[0.6875rem] text-gray-primary mt-auto pt-[0.5rem] border-t flex items-center justify-between">
                  <span>{formatRelativeTime(p.updatedAt)}</span>
                  <ChevronRight className="h-[0.75rem] w-[0.75rem]" />
                </div>
              </button>
            )}
          />
        )}

        {!loading && tab === 'leads' && (
          <RelatedGrid
            empty={{ icon: <TrendingUp className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />, text: 'Geen CRM leads voor dit contact.' }}
            items={data?.crmLeads ?? []}
            render={(l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => router.push(`/crm/${l.id}`)}
                className="text-left border border-gray-third rounded-md bg-white p-[1rem] hover:border-primary flex flex-col gap-[0.5rem]"
              >
                <div className="flex items-start justify-between gap-[0.5rem]">
                  <span className="h-[2rem] w-[2rem] rounded-md flex items-center justify-center text-white" style={{ background: l.stage.color }}>
                    {l.stage.isWon ? <Trophy className="h-[1rem] w-[1rem]" /> : <TrendingUp className="h-[1rem] w-[1rem]" />}
                  </span>
                  <span className="inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem]" style={{ background: l.stage.color + '20', color: l.stage.color }}>{l.stage.name}</span>
                </div>
                <div className="font-medium text-[0.875rem] text-[#212b36] line-clamp-1">{l.name}</div>
                <div className="text-[0.6875rem] text-gray-primary mt-auto pt-[0.5rem] border-t flex items-center justify-between">
                  <span className="text-primary tabular-nums font-medium">{fmt(l.expectedRevenue)}</span>
                  <span>{l.probability}%</span>
                </div>
              </button>
            )}
          />
        )}

        {!loading && tab === 'verkoop' && (
          <RelatedTable
            empty={{ icon: <ShoppingCart className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />, text: 'Geen verkooporders voor dit contact.' }}
            headers={['Nr', 'Datum', 'Project', 'Status', 'Bedrag']}
            rows={data?.saleOrders ?? []}
            renderRow={(o) => (
              <tr key={o.id} className="border-t hover:bg-white-hover cursor-pointer" onClick={() => router.push(`/sales/${o.id}`)}>
                <td className="p-[0.75rem] font-medium text-[#212b36]">{o.number}</td>
                <td className="p-[0.75rem] text-gray-primary tabular-nums">{new Date(o.dateOrder).toLocaleDateString('nl-NL')}</td>
                <td className="p-[0.75rem] text-gray-primary">{o.project?.name ?? '—'}</td>
                <td className="p-[0.75rem]"><StatusPill status={o.status} /></td>
                <td className="p-[0.75rem] text-right tabular-nums font-medium text-[#212b36]">{fmt(o.amountTotal)}</td>
              </tr>
            )}
          />
        )}

        {!loading && tab === 'facturen' && (
          <>
            <div className="grid grid-cols-3 gap-[1rem] mb-[1.25rem]">
              <SummaryStat label="Totaal" value={fmt(data?.totals.invoiceTotal ?? 0)} />
              <SummaryStat label="Betaald" value={fmt(data?.totals.invoicePaid ?? 0)} good />
              <SummaryStat label="Openstaand" value={fmt(data?.totals.invoiceOutstanding ?? 0)} warn />
            </div>
            <RelatedTable
              empty={{ icon: <Receipt className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />, text: 'Geen facturen voor dit contact.' }}
              headers={['Nr', 'Datum', 'Project', 'Status', 'Bedrag']}
              rows={data?.invoices ?? []}
              renderRow={(inv) => (
                <tr key={inv.id} className="border-t hover:bg-white-hover cursor-pointer" onClick={() => router.push(`/invoices/${inv.id}`)}>
                  <td className="p-[0.75rem] font-medium text-[#212b36]">{inv.number}</td>
                  <td className="p-[0.75rem] text-gray-primary tabular-nums">{new Date(inv.date).toLocaleDateString('nl-NL')}</td>
                  <td className="p-[0.75rem] text-gray-primary">{inv.project?.name ?? '—'}</td>
                  <td className="p-[0.75rem]"><StatusPill status={inv.status} /></td>
                  <td className="p-[0.75rem] text-right tabular-nums font-medium text-[#212b36]">{fmt(inv.amountTotal)}</td>
                </tr>
              )}
            />
          </>
        )}

        {!loading && tab === 'notities' && (
          <div className="border border-gray-third rounded-md bg-white p-[1.25rem] max-w-[48rem]">
            {c?.notes ? (
              <p className="text-[0.8125rem] text-[#212b36] whitespace-pre-wrap m-0">{c.notes}</p>
            ) : (
              <p className="text-[0.75rem] text-gray-primary m-0">Geen notities.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Tab helpers ---------- */

function OverzichtTab({
  contact,
  totals,
  fmt,
}: {
  contact: ContactDetail;
  totals: RelatedResponse['totals'];
  fmt: (n: number) => string;
}) {
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-[0.75rem] mb-[1.25rem]">
        <SummaryStat label="Projecten" value={totals.projects} />
        <SummaryStat label="Leads" value={totals.crmLeads} />
        <SummaryStat label="Sales orders" value={totals.saleOrders} />
        <SummaryStat label="Facturen" value={totals.invoices} />
        <SummaryStat label="Pipeline" value={fmt(totals.leadPipelineValue)} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-[1rem]">
        <Card title="Contact" icon={<Mail className="h-[0.875rem] w-[0.875rem]" />}>
          <Field label="Email" value={contact.email} />
          <Field label="Telefoon" value={contact.phone} />
          <Field label="Mobiel" value={contact.mobile} />
          {contact.website && (
            <Field
              label="Website"
              value={contact.website}
              href={contact.website.startsWith('http') ? contact.website : `https://${contact.website}`}
            />
          )}
        </Card>
        <Card title="Adres" icon={<MapPin className="h-[0.875rem] w-[0.875rem]" />}>
          <Field label="Straat" value={contact.street} />
          <Field label="Straat 2" value={contact.street2} />
          <Field label="Plaats" value={[contact.zip, contact.city].filter(Boolean).join(' ') || null} />
          <Field label="Land" value={contact.country} />
        </Card>
        <Card title="Zakelijk" icon={<Building2 className="h-[0.875rem] w-[0.875rem]" />}>
          <Field label="BTW nummer" value={contact.vatNumber} />
          <Field label="KvK" value={contact.companyRegistry} />
          <Field label="Referentie" value={contact.ref} />
          <Field label="Type" value={contact.isCompany ? 'Bedrijf' : 'Persoon'} />
        </Card>
      </div>
    </>
  );
}

function RelatedGrid<T>({
  empty,
  items,
  render,
}: {
  empty: { icon: React.ReactNode; text: string };
  items: T[];
  render: (item: T) => React.ReactNode;
}) {
  if (items.length === 0) {
    return (
      <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
        {empty.icon}
        <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">{empty.text}</p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-[1rem]">
      {items.map(render)}
    </div>
  );
}

function RelatedTable<T>({
  empty,
  headers,
  rows,
  renderRow,
}: {
  empty: { icon: React.ReactNode; text: string };
  headers: string[];
  rows: T[];
  renderRow: (row: T) => React.ReactNode;
}) {
  if (rows.length === 0) {
    return (
      <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
        {empty.icon}
        <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">{empty.text}</p>
      </div>
    );
  }
  return (
    <div className="border border-gray-third rounded-md bg-white overflow-hidden">
      <table className="w-full text-[0.875rem]">
        <thead className="bg-[#f6f5fd] text-gray-primary text-[0.75rem]">
          <tr>
            {headers.map((h, i) => (
              <th key={i} className={cn('p-[0.75rem]', i === headers.length - 1 ? 'text-right' : 'text-left')}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{rows.map(renderRow)}</tbody>
      </table>
    </div>
  );
}

function Card({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="border border-gray-third rounded-md bg-white p-[1rem]">
      <div className="flex items-center gap-[0.375rem] mb-[0.75rem]">
        <span className="text-gray-primary">{icon}</span>
        <h3 className="text-[0.8125rem] font-semibold m-0 text-[#212b36]">{title}</h3>
      </div>
      <div className="space-y-[0.5rem]">{children}</div>
    </div>
  );
}

function Field({ label, value, href }: { label: string; value: string | null; href?: string }) {
  return (
    <div>
      <div className="text-[0.6875rem] text-gray-primary uppercase tracking-wide">{label}</div>
      {value ? (
        href ? (
          <a href={href} target="_blank" rel="noreferrer" className="text-[0.875rem] text-primary hover:underline inline-flex items-center gap-[0.25rem]">
            {value} <Globe className="h-[0.625rem] w-[0.625rem]" />
          </a>
        ) : (
          <div className="text-[0.875rem] text-[#212b36]">{value}</div>
        )
      ) : (
        <div className="text-[0.875rem] text-gray-primary">—</div>
      )}
    </div>
  );
}

function SummaryStat({ label, value, good, warn }: { label: string; value: string | number; good?: boolean; warn?: boolean }) {
  return (
    <div className="border border-gray-third rounded-md bg-white p-[1rem]">
      <div className="text-[0.6875rem] text-gray-primary uppercase tracking-wide">{label}</div>
      <div className={cn('text-[1.125rem] font-semibold mt-[0.25rem] tabular-nums', good && 'text-green-600', warn && 'text-amber-600', !good && !warn && 'text-[#212b36]')}>{value}</div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const styles =
    status === 'paid' || status === 'done' || status === 'active'
      ? 'bg-green-100 text-green-700'
      : status === 'posted' || status === 'confirmed' || status === 'sent'
        ? 'bg-blue-100 text-blue-700'
        : status === 'cancelled' || status === 'archived'
          ? 'bg-red-100 text-red-700'
          : 'bg-gray-100 text-gray-700';
  return <span className={cn('inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem] capitalize', styles)}>{status}</span>;
}
