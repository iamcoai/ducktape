'use client';

/**
 * Sale order detail — Drive style header + tabs.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ShoppingCart,
  User as UserIcon,
  Briefcase,
  Receipt,
  FileText as LinesIcon,
  Send,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Many2One, type Many2OneOption } from '@/components/ui/many2one';
import { cn } from '@/lib/utils';
import { formatRelativeTime } from '@/lib/knowledge/file-utils';

interface SaleOrderDetail {
  id: string;
  number: string;
  status: 'draft' | 'sent' | 'confirmed' | 'cancelled' | 'done';
  dateOrder: string;
  validityDate: string | null;
  customerName: string;
  customerEmail: string | null;
  customerAddress: string | null;
  paymentTerms: string | null;
  notes: string | null;
  clientOrderRef: string | null;
  amountUntaxed: number;
  amountTax: number;
  amountTotal: number;
  currency: string;
  contactId: string | null;
  projectId: string | null;
  invoiceId: string | null;
  contact: { id: string; name: string; email: string | null; phone: string | null } | null;
  project: { id: string; name: string; prefix: string; color: string } | null;
  user: { id: string; name: string | null; email: string };
  lines: Array<{
    id: string;
    productName: string;
    description: string | null;
    quantity: number;
    unitPrice: number;
    taxPercent: number;
    discount: number;
    subtotal: number;
  }>;
  createdAt: string;
  updatedAt: string;
}

type Tab = 'overzicht' | 'regels' | 'klant' | 'project' | 'notities';

const TABS: Array<{ key: Tab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'overzicht', label: 'Overzicht', icon: ShoppingCart },
  { key: 'regels', label: 'Regels', icon: LinesIcon },
  { key: 'klant', label: 'Klant', icon: UserIcon },
  { key: 'project', label: 'Project', icon: Briefcase },
  { key: 'notities', label: 'Notities', icon: Receipt },
];

const STATUS_LABEL: Record<SaleOrderDetail['status'], string> = {
  draft: 'Concept',
  sent: 'Verstuurd',
  confirmed: 'Bevestigd',
  done: 'Afgerond',
  cancelled: 'Geannuleerd',
};

const STATUS_COLOR: Record<SaleOrderDetail['status'], string> = {
  draft: 'bg-gray-100 text-gray-700',
  sent: 'bg-blue-100 text-blue-700',
  confirmed: 'bg-amber-100 text-amber-700',
  done: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
};

export default function SaleOrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const orderId = params.orderId as string;
  const [order, setOrder] = useState<SaleOrderDetail | null>(null);
  const [tab, setTab] = useState<Tab>('overzicht');
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const fetchOrder = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/sales/${orderId}`);
      if (res.ok) setOrder(await res.json());
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const fetchContacts = useCallback(async (q: string): Promise<Many2OneOption[]> => {
    const res = await fetch(`/api/contacts?isCustomer=true&limit=20${q ? `&search=${encodeURIComponent(q)}` : ''}`);
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data) ? data : data.contacts ?? [];
    return list.map((c: { id: string; name: string; email?: string | null }) => ({
      id: c.id,
      label: c.name,
      hint: c.email ?? undefined,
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

  async function updateLink(patch: { contactId?: string | null; projectId?: string | null }) {
    await fetch(`/api/sales/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      // Status is required in the schema — include current status as no-op.
      body: JSON.stringify({ ...patch, customerName: order?.customerName }),
    });
    await fetchOrder();
  }

  async function changeStatus(newStatus: SaleOrderDetail['status']) {
    setActionMsg(null);
    const res = await fetch(`/api/sales/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: newStatus,
        customerName: order?.customerName,
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setActionMsg(body.error ?? `HTTP ${res.status}`);
      return;
    }
    await fetchOrder();
  }

  async function confirmAndCreateInvoice() {
    setActionMsg(null);
    const res = await fetch(`/api/sales/${orderId}/confirm`, { method: 'POST' });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setActionMsg(body.error ?? `HTTP ${res.status}`);
      return;
    }
    setActionMsg(`Order bevestigd — factuur ${body.invoice?.number ?? ''} aangemaakt`);
    await fetchOrder();
    if (body.invoice?.id) {
      setTimeout(() => router.push(`/invoices/${body.invoice.id}`), 1200);
    }
  }

  const fmt = (n: number) =>
    new Intl.NumberFormat('nl-NL', { style: 'currency', currency: order?.currency ?? 'EUR' }).format(n);

  const allowedTransitions = useMemo(() => {
    if (!order) return [];
    const map: Record<SaleOrderDetail['status'], SaleOrderDetail['status'][]> = {
      draft: ['sent', 'cancelled'],
      sent: ['confirmed', 'cancelled', 'draft'],
      confirmed: ['done', 'cancelled'],
      done: [],
      cancelled: ['draft'],
    };
    return map[order.status];
  }, [order]);

  return (
    <div className="flex flex-col h-full bg-[#fafbfd]">
      {/* Header */}
      <div className="border-b bg-white px-[1.5rem] py-[1rem] flex items-center gap-[1rem]">
        <button type="button" onClick={() => router.push('/sales')} className="text-gray-primary hover:text-foreground">
          <ArrowLeft className="h-[1.125rem] w-[1.125rem]" />
        </button>
        {order ? (
          <>
            <span className="h-[2.5rem] w-[2.5rem] rounded-md flex items-center justify-center text-white bg-primary shrink-0">
              <ShoppingCart className="h-[1.125rem] w-[1.125rem]" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-[1rem] font-semibold text-[#212b36] truncate">
                {order.number}
                {order.clientOrderRef && <span className="text-gray-primary font-normal ml-[0.5rem]">· {order.clientOrderRef}</span>}
              </div>
              <div className="flex items-center gap-[0.625rem] text-[0.75rem] text-gray-primary">
                <span className={cn('inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem]', STATUS_COLOR[order.status])}>{STATUS_LABEL[order.status]}</span>
                <span>{order.customerName}</span>
                {order.project && (
                  <span className="inline-flex items-center gap-[0.25rem]">
                    <Briefcase className="h-[0.75rem] w-[0.75rem]" />
                    {order.project.name}
                  </span>
                )}
                <span>{new Date(order.dateOrder).toLocaleDateString('nl-NL')}</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[1.125rem] font-semibold tabular-nums text-[#212b36]">{fmt(order.amountTotal)}</div>
              <div className="text-[0.6875rem] text-gray-primary">excl. BTW: {fmt(order.amountUntaxed)}</div>
            </div>
            {order.status === 'sent' && (
              <Button size="sm" onClick={confirmAndCreateInvoice}>
                <CheckCircle2 className="h-[0.875rem] w-[0.875rem] mr-[0.25rem]" />
                Bevestig + factuur
              </Button>
            )}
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
              <button key={t.key} type="button" onClick={() => setTab(t.key)} className={cn('flex items-center gap-[0.375rem] px-[0.75rem] py-[0.375rem] rounded-md text-[0.8125rem] font-medium transition-colors whitespace-nowrap', isActive ? 'bg-[#f6f5fd] text-primary' : 'text-gray-primary hover:bg-[#f6f5fd] hover:text-[#212b36]')}>
                <Icon className="h-[0.875rem] w-[0.875rem]" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-auto px-[1.5rem] py-[1.25rem]">
        {loading && <p className="text-center py-[2rem] text-gray-primary text-[0.875rem]">Laden…</p>}
        {actionMsg && (
          <div className="mb-[1rem] border border-primary/30 bg-primary/5 rounded-md px-[0.875rem] py-[0.5rem] text-[0.8125rem] text-primary">
            {actionMsg}
          </div>
        )}

        {!loading && order && tab === 'overzicht' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-[1rem]">
            <Card title="Totalen">
              <Field label="Subtotaal" value={fmt(order.amountUntaxed)} mono />
              <Field label="BTW" value={fmt(order.amountTax)} mono />
              <Field label="Totaal" value={fmt(order.amountTotal)} mono strong />
            </Card>
            <Card title="Status & acties">
              <div className="flex flex-col gap-[0.5rem]">
                {allowedTransitions.length === 0 && (
                  <p className="text-[0.75rem] text-gray-primary m-0">Geen verdere status-overgangen mogelijk.</p>
                )}
                {allowedTransitions.map((s) => (
                  <Button key={s} variant="outline" size="sm" className="justify-start" onClick={() => changeStatus(s)}>
                    {s === 'sent' && <Send className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />}
                    {s === 'confirmed' && <CheckCircle2 className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />}
                    {s === 'done' && <CheckCircle2 className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />}
                    {s === 'cancelled' && <XCircle className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />}
                    {s === 'draft' && <ArrowLeft className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />}
                    Zet naar {STATUS_LABEL[s]}
                  </Button>
                ))}
              </div>
            </Card>
            <Card title="Meta">
              <Field label="Referentie" value={order.clientOrderRef} />
              <Field label="Betaaltermijn" value={order.paymentTerms} />
              <Field label="Geldig tot" value={order.validityDate ? new Date(order.validityDate).toLocaleDateString('nl-NL') : null} />
              <Field label="Salesperson" value={order.user.name ?? order.user.email} />
              <Field label="Aangemaakt" value={formatRelativeTime(order.createdAt)} />
            </Card>
          </div>
        )}

        {!loading && order && tab === 'regels' && (
          <div className="border border-gray-third rounded-md bg-white overflow-hidden">
            <table className="w-full text-[0.875rem]">
              <thead className="bg-[#f6f5fd] text-gray-primary text-[0.75rem]">
                <tr>
                  <th className="text-left p-[0.75rem]">Product</th>
                  <th className="text-right p-[0.75rem]">Aantal</th>
                  <th className="text-right p-[0.75rem]">Prijs</th>
                  <th className="text-right p-[0.75rem] hidden md:table-cell">Korting</th>
                  <th className="text-right p-[0.75rem] hidden md:table-cell">BTW</th>
                  <th className="text-right p-[0.75rem]">Subtotaal</th>
                </tr>
              </thead>
              <tbody>
                {order.lines.map((l) => (
                  <tr key={l.id} className="border-t">
                    <td className="p-[0.75rem]">
                      <div className="font-medium text-[#212b36]">{l.productName}</div>
                      {l.description && <div className="text-[0.6875rem] text-gray-primary">{l.description}</div>}
                    </td>
                    <td className="p-[0.75rem] text-right tabular-nums text-gray-primary">{l.quantity}</td>
                    <td className="p-[0.75rem] text-right tabular-nums text-gray-primary">{fmt(l.unitPrice)}</td>
                    <td className="p-[0.75rem] text-right tabular-nums text-gray-primary hidden md:table-cell">{l.discount}%</td>
                    <td className="p-[0.75rem] text-right tabular-nums text-gray-primary hidden md:table-cell">{l.taxPercent}%</td>
                    <td className="p-[0.75rem] text-right tabular-nums font-medium text-[#212b36]">{fmt(l.subtotal)}</td>
                  </tr>
                ))}
                <tr className="border-t bg-[#f6f5fd] font-medium">
                  <td colSpan={5} className="p-[0.75rem] text-right text-[#212b36]">Totaal incl. BTW</td>
                  <td className="p-[0.75rem] text-right tabular-nums text-[#212b36]">{fmt(order.amountTotal)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {!loading && order && tab === 'klant' && (
          <div className="max-w-[36rem]">
            <Card title="Gekoppelde klant">
              <Many2One
                value={order.contactId}
                display={order.contact?.name ?? order.customerName}
                placeholder="Kies een contact uit Contacten..."
                fetchOptions={fetchContacts}
                onChange={(id) => updateLink({ contactId: id })}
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
              {order.contact && (
                <div className="mt-[0.75rem] space-y-[0.25rem] text-[0.8125rem] text-gray-primary">
                  <div>Email: <span className="text-[#212b36]">{order.contact.email ?? '—'}</span></div>
                  <div>Telefoon: <span className="text-[#212b36]">{order.contact.phone ?? '—'}</span></div>
                  <a href={`/contacts/${order.contact.id}`} className="text-primary text-[0.75rem] hover:underline inline-block mt-[0.25rem]">Open contact →</a>
                </div>
              )}
            </Card>
          </div>
        )}

        {!loading && order && tab === 'project' && (
          <div className="max-w-[36rem]">
            <Card title="Gekoppeld project">
              <Many2One
                value={order.projectId}
                display={order.project?.name ?? null}
                placeholder="Kies een project..."
                fetchOptions={fetchProjects}
                onChange={(id) => updateLink({ projectId: id })}
              />
              {order.project && (
                <div className="mt-[0.75rem]">
                  <a href={`/projects/${order.project.id}`} className="inline-flex items-center gap-[0.5rem] text-[0.8125rem]">
                    <span className="h-[1.5rem] w-[1.5rem] rounded text-white text-[0.625rem] font-bold flex items-center justify-center" style={{ background: order.project.color }}>{order.project.prefix}</span>
                    <span className="text-primary hover:underline">{order.project.name}</span>
                  </a>
                </div>
              )}
            </Card>
          </div>
        )}

        {!loading && order && tab === 'notities' && (
          <div className="max-w-[48rem] border border-gray-third rounded-md bg-white p-[1rem]">
            {order.notes ? (
              <p className="text-[0.8125rem] text-[#212b36] whitespace-pre-wrap m-0">{order.notes}</p>
            ) : (
              <p className="text-[0.75rem] text-gray-primary m-0">Geen notities.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border border-gray-third rounded-md bg-white p-[1rem]">
      <h3 className="text-[0.8125rem] font-semibold m-0 mb-[0.75rem] text-[#212b36]">{title}</h3>
      <div className="space-y-[0.5rem]">{children}</div>
    </div>
  );
}

function Field({ label, value, mono, strong }: { label: string; value: string | null; mono?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-[0.5rem]">
      <div className="text-[0.6875rem] text-gray-primary uppercase tracking-wide">{label}</div>
      <div className={cn('text-[0.875rem] text-[#212b36]', mono && 'tabular-nums', strong && 'font-semibold')}>{value ?? '—'}</div>
    </div>
  );
}
