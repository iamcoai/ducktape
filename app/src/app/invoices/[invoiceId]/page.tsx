'use client';

/**
 * Invoice detail — Drive style header + tabs.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Receipt,
  User as UserIcon,
  Briefcase,
  FileText as LinesIcon,
  Wallet,
  Send,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Many2One, type Many2OneOption } from '@/components/ui/many2one';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { formatRelativeTime } from '@/lib/knowledge/file-utils';

interface InvoiceDetail {
  id: string;
  number: string;
  type: 'invoice' | 'bill' | 'credit_note';
  status: 'draft' | 'posted' | 'paid' | 'cancelled';
  date: string;
  dueDate: string | null;
  customerName: string;
  customerEmail: string | null;
  customerAddress: string | null;
  notes: string | null;
  amountUntaxed: number;
  amountTax: number;
  amountTotal: number;
  currency: string;
  contactId: string | null;
  projectId: string | null;
  contact: { id: string; name: string; email: string | null; phone: string | null } | null;
  project: { id: string; name: string; prefix: string; color: string } | null;
  user: { id: string; name: string | null; email: string };
  lines: Array<{
    id: string;
    description: string;
    quantity: number;
    unitPrice: number;
    taxPercent: number;
    subtotal: number;
  }>;
  payments: Array<{
    id: string;
    amount: number;
    date: string;
    method: string;
    reference: string | null;
    status: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

type Tab = 'overzicht' | 'regels' | 'klant' | 'project' | 'betalingen' | 'notities';

const TABS: Array<{ key: Tab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'overzicht', label: 'Overzicht', icon: Receipt },
  { key: 'regels', label: 'Regels', icon: LinesIcon },
  { key: 'klant', label: 'Klant', icon: UserIcon },
  { key: 'project', label: 'Project', icon: Briefcase },
  { key: 'betalingen', label: 'Betalingen', icon: Wallet },
  { key: 'notities', label: 'Notities', icon: Receipt },
];

const STATUS_LABEL: Record<InvoiceDetail['status'], string> = {
  draft: 'Concept',
  posted: 'Verstuurd',
  paid: 'Betaald',
  cancelled: 'Geannuleerd',
};

const STATUS_COLOR: Record<InvoiceDetail['status'], string> = {
  draft: 'bg-gray-100 text-gray-700',
  posted: 'bg-blue-100 text-blue-700',
  paid: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
};

export default function InvoiceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const invoiceId = params.invoiceId as string;
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [tab, setTab] = useState<Tab>('overzicht');
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Payment dialog
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({
    amount: 0,
    method: 'bank',
    reference: '',
    date: new Date().toISOString().slice(0, 10),
  });
  const [paying, setPaying] = useState(false);

  const fetchInvoice = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}`);
      if (res.ok) setInvoice(await res.json());
    } finally {
      setLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    fetchInvoice();
  }, [fetchInvoice]);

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
    await fetch(`/api/invoices/${invoiceId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...patch, customerName: invoice?.customerName }),
    });
    await fetchInvoice();
  }

  async function changeStatus(newStatus: InvoiceDetail['status']) {
    setActionMsg(null);
    const res = await fetch(`/api/invoices/${invoiceId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus, customerName: invoice?.customerName }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setActionMsg(body.error ?? `HTTP ${res.status}`);
      return;
    }
    await fetchInvoice();
  }

  async function recordPayment() {
    if (!invoice) return;
    setPaying(true);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payForm,
          amount: Number(payForm.amount),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionMsg(body.error ?? `HTTP ${res.status}`);
        return;
      }
      setPayOpen(false);
      await fetchInvoice();
    } finally {
      setPaying(false);
    }
  }

  function openPaymentDialog() {
    if (!invoice) return;
    const remaining = invoice.amountTotal - (invoice.payments?.reduce((s, p) => s + p.amount, 0) ?? 0);
    setPayForm({
      amount: Math.max(0, remaining),
      method: 'bank',
      reference: '',
      date: new Date().toISOString().slice(0, 10),
    });
    setPayOpen(true);
  }

  const fmt = (n: number) =>
    new Intl.NumberFormat('nl-NL', { style: 'currency', currency: invoice?.currency ?? 'EUR' }).format(n);

  const isOverdue = useMemo(() => {
    if (!invoice || invoice.status !== 'posted') return false;
    if (!invoice.dueDate) return false;
    return new Date(invoice.dueDate) < new Date();
  }, [invoice]);

  const paidAmount = useMemo(() => invoice?.payments?.reduce((s, p) => s + p.amount, 0) ?? 0, [invoice]);
  const remaining = useMemo(() => (invoice ? invoice.amountTotal - paidAmount : 0), [invoice, paidAmount]);

  const allowedTransitions = useMemo(() => {
    if (!invoice) return [];
    const map: Record<InvoiceDetail['status'], InvoiceDetail['status'][]> = {
      draft: ['posted', 'cancelled'],
      posted: ['paid', 'cancelled'],
      paid: [],
      cancelled: ['draft'],
    };
    return map[invoice.status];
  }, [invoice]);

  return (
    <div className="flex flex-col h-full bg-[#fafbfd]">
      {/* Header */}
      <div className="border-b bg-white px-[1.5rem] py-[1rem] flex items-center gap-[1rem]">
        <button type="button" onClick={() => router.push('/invoices')} className="text-gray-primary hover:text-foreground">
          <ArrowLeft className="h-[1.125rem] w-[1.125rem]" />
        </button>
        {invoice ? (
          <>
            <span className={cn('h-[2.5rem] w-[2.5rem] rounded-md flex items-center justify-center text-white shrink-0', isOverdue ? 'bg-red-500' : 'bg-primary')}>
              <Receipt className="h-[1.125rem] w-[1.125rem]" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-[1rem] font-semibold text-[#212b36] truncate">{invoice.number}</div>
              <div className="flex items-center gap-[0.625rem] text-[0.75rem] text-gray-primary">
                <span className={cn('inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem]', STATUS_COLOR[invoice.status])}>{STATUS_LABEL[invoice.status]}</span>
                {isOverdue && (
                  <span className="inline-flex items-center gap-[0.25rem] text-red-600 font-medium">
                    <AlertTriangle className="h-[0.75rem] w-[0.75rem]" />
                    Vervallen
                  </span>
                )}
                <span>{invoice.customerName}</span>
                {invoice.project && (
                  <span className="inline-flex items-center gap-[0.25rem]">
                    <Briefcase className="h-[0.75rem] w-[0.75rem]" />
                    {invoice.project.name}
                  </span>
                )}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[1.125rem] font-semibold tabular-nums text-[#212b36]">{fmt(invoice.amountTotal)}</div>
              <div className="text-[0.6875rem] text-gray-primary">
                Betaald: <span className="text-green-600">{fmt(paidAmount)}</span> · Open: <span className={cn(remaining > 0 && isOverdue ? 'text-red-600' : 'text-amber-600')}>{fmt(remaining)}</span>
              </div>
            </div>
            {invoice.status === 'posted' && remaining > 0 && (
              <Button size="sm" onClick={openPaymentDialog}>
                <Wallet className="h-[0.875rem] w-[0.875rem] mr-[0.25rem]" />
                Betaling registreren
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

        {!loading && invoice && tab === 'overzicht' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-[1rem]">
            <Card title="Totalen">
              <Field label="Subtotaal" value={fmt(invoice.amountUntaxed)} mono />
              <Field label="BTW" value={fmt(invoice.amountTax)} mono />
              <Field label="Totaal" value={fmt(invoice.amountTotal)} mono strong />
              <Field label="Betaald" value={fmt(paidAmount)} mono good />
              <Field label="Openstaand" value={fmt(remaining)} mono warn={remaining > 0} />
            </Card>
            <Card title="Status & acties">
              <div className="flex flex-col gap-[0.5rem]">
                {allowedTransitions.length === 0 && <p className="text-[0.75rem] text-gray-primary m-0">Geen verdere status-overgangen.</p>}
                {allowedTransitions.map((s) => (
                  <Button key={s} variant="outline" size="sm" className="justify-start" onClick={() => changeStatus(s)}>
                    {s === 'posted' && <Send className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />}
                    {s === 'paid' && <CheckCircle2 className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />}
                    {s === 'cancelled' && <XCircle className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />}
                    {s === 'draft' && <ArrowLeft className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />}
                    Zet naar {STATUS_LABEL[s]}
                  </Button>
                ))}
                {invoice.status === 'posted' && remaining > 0 && (
                  <Button size="sm" className="justify-start" onClick={openPaymentDialog}>
                    <Wallet className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />
                    Betaling registreren
                  </Button>
                )}
              </div>
            </Card>
            <Card title="Meta">
              <Field label="Datum" value={new Date(invoice.date).toLocaleDateString('nl-NL')} />
              <Field label="Vervaldatum" value={invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString('nl-NL') : null} />
              <Field label="Type" value={invoice.type} />
              <Field label="Salesperson" value={invoice.user.name ?? invoice.user.email} />
              <Field label="Aangemaakt" value={formatRelativeTime(invoice.createdAt)} />
            </Card>
          </div>
        )}

        {!loading && invoice && tab === 'regels' && (
          <div className="border border-gray-third rounded-md bg-white overflow-hidden">
            <table className="w-full text-[0.875rem]">
              <thead className="bg-[#f6f5fd] text-gray-primary text-[0.75rem]">
                <tr>
                  <th className="text-left p-[0.75rem]">Omschrijving</th>
                  <th className="text-right p-[0.75rem]">Aantal</th>
                  <th className="text-right p-[0.75rem]">Prijs</th>
                  <th className="text-right p-[0.75rem] hidden md:table-cell">BTW</th>
                  <th className="text-right p-[0.75rem]">Subtotaal</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lines.map((l) => (
                  <tr key={l.id} className="border-t">
                    <td className="p-[0.75rem] text-[#212b36]">{l.description}</td>
                    <td className="p-[0.75rem] text-right tabular-nums text-gray-primary">{l.quantity}</td>
                    <td className="p-[0.75rem] text-right tabular-nums text-gray-primary">{fmt(l.unitPrice)}</td>
                    <td className="p-[0.75rem] text-right tabular-nums text-gray-primary hidden md:table-cell">{l.taxPercent}%</td>
                    <td className="p-[0.75rem] text-right tabular-nums font-medium text-[#212b36]">{fmt(l.subtotal)}</td>
                  </tr>
                ))}
                <tr className="border-t bg-[#f6f5fd] font-medium">
                  <td colSpan={4} className="p-[0.75rem] text-right text-[#212b36]">Totaal incl. BTW</td>
                  <td className="p-[0.75rem] text-right tabular-nums text-[#212b36]">{fmt(invoice.amountTotal)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {!loading && invoice && tab === 'klant' && (
          <div className="max-w-[36rem]">
            <Card title="Gekoppelde klant">
              <Many2One
                value={invoice.contactId}
                display={invoice.contact?.name ?? invoice.customerName}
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
              {invoice.contact && (
                <div className="mt-[0.75rem] space-y-[0.25rem] text-[0.8125rem] text-gray-primary">
                  <div>Email: <span className="text-[#212b36]">{invoice.contact.email ?? '—'}</span></div>
                  <div>Telefoon: <span className="text-[#212b36]">{invoice.contact.phone ?? '—'}</span></div>
                  <a href={`/contacts/${invoice.contact.id}`} className="text-primary text-[0.75rem] hover:underline inline-block mt-[0.25rem]">Open contact →</a>
                </div>
              )}
            </Card>
          </div>
        )}

        {!loading && invoice && tab === 'project' && (
          <div className="max-w-[36rem]">
            <Card title="Gekoppeld project">
              <Many2One
                value={invoice.projectId}
                display={invoice.project?.name ?? null}
                placeholder="Kies een project..."
                fetchOptions={fetchProjects}
                onChange={(id) => updateLink({ projectId: id })}
              />
              {invoice.project && (
                <a href={`/projects/${invoice.project.id}`} className="mt-[0.75rem] inline-flex items-center gap-[0.5rem] text-[0.8125rem]">
                  <span className="h-[1.5rem] w-[1.5rem] rounded text-white text-[0.625rem] font-bold flex items-center justify-center" style={{ background: invoice.project.color }}>{invoice.project.prefix}</span>
                  <span className="text-primary hover:underline">{invoice.project.name}</span>
                </a>
              )}
            </Card>
          </div>
        )}

        {!loading && invoice && tab === 'betalingen' && (
          <>
            <div className="flex items-center justify-between mb-[1rem]">
              <h3 className="text-[0.9375rem] font-semibold m-0 text-[#212b36]">Betalingen</h3>
              {invoice.status === 'posted' && remaining > 0 && (
                <Button size="sm" onClick={openPaymentDialog}>
                  <Wallet className="h-[0.875rem] w-[0.875rem] mr-[0.25rem]" />
                  Nieuwe betaling
                </Button>
              )}
            </div>
            {invoice.payments.length === 0 ? (
              <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
                <Wallet className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />
                <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">Nog geen betalingen.</p>
              </div>
            ) : (
              <div className="border border-gray-third rounded-md bg-white overflow-hidden">
                <table className="w-full text-[0.875rem]">
                  <thead className="bg-[#f6f5fd] text-gray-primary text-[0.75rem]">
                    <tr>
                      <th className="text-left p-[0.75rem]">Datum</th>
                      <th className="text-left p-[0.75rem]">Methode</th>
                      <th className="text-left p-[0.75rem] hidden md:table-cell">Referentie</th>
                      <th className="text-left p-[0.75rem]">Status</th>
                      <th className="text-right p-[0.75rem]">Bedrag</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.payments.map((p) => (
                      <tr key={p.id} className="border-t">
                        <td className="p-[0.75rem] text-gray-primary tabular-nums">{new Date(p.date).toLocaleDateString('nl-NL')}</td>
                        <td className="p-[0.75rem] text-[#212b36] capitalize">{p.method}</td>
                        <td className="p-[0.75rem] text-gray-primary hidden md:table-cell">{p.reference ?? '—'}</td>
                        <td className="p-[0.75rem] capitalize text-gray-primary">{p.status}</td>
                        <td className="p-[0.75rem] text-right tabular-nums font-medium text-green-600">{fmt(p.amount)}</td>
                      </tr>
                    ))}
                    <tr className="border-t bg-[#f6f5fd] font-medium">
                      <td colSpan={4} className="p-[0.75rem] text-right text-[#212b36]">Totaal betaald</td>
                      <td className="p-[0.75rem] text-right tabular-nums text-green-600">{fmt(paidAmount)}</td>
                    </tr>
                    <tr className="font-medium">
                      <td colSpan={4} className="p-[0.75rem] text-right text-[#212b36]">Open</td>
                      <td className={cn('p-[0.75rem] text-right tabular-nums', remaining > 0 ? 'text-amber-600' : 'text-green-600')}>{fmt(remaining)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {!loading && invoice && tab === 'notities' && (
          <div className="max-w-[48rem] border border-gray-third rounded-md bg-white p-[1rem]">
            {invoice.notes ? (
              <p className="text-[0.8125rem] text-[#212b36] whitespace-pre-wrap m-0">{invoice.notes}</p>
            ) : (
              <p className="text-[0.75rem] text-gray-primary m-0">Geen notities.</p>
            )}
          </div>
        )}
      </div>

      {/* Payment dialog */}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Betaling registreren</DialogTitle>
            <DialogDescription>Leg een ontvangen betaling vast voor {invoice?.number}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-[0.75rem]">
            <div>
              <label className="text-[0.75rem] text-gray-primary">Bedrag</label>
              <Input type="number" min="0" step="0.01" value={payForm.amount} onChange={(e) => setPayForm((f) => ({ ...f, amount: Number(e.target.value) }))} />
            </div>
            <div className="grid grid-cols-2 gap-[0.5rem]">
              <div>
                <label className="text-[0.75rem] text-gray-primary">Methode</label>
                <select value={payForm.method} onChange={(e) => setPayForm((f) => ({ ...f, method: e.target.value }))} className="w-full px-[0.625rem] py-[0.5rem] text-[0.8125rem] border border-gray-third rounded-md bg-white text-[#212b36]">
                  <option value="bank">Bank</option>
                  <option value="cash">Contant</option>
                  <option value="online">Online</option>
                </select>
              </div>
              <div>
                <label className="text-[0.75rem] text-gray-primary">Datum</label>
                <Input type="date" value={payForm.date} onChange={(e) => setPayForm((f) => ({ ...f, date: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-[0.75rem] text-gray-primary">Referentie</label>
              <Input value={payForm.reference} onChange={(e) => setPayForm((f) => ({ ...f, reference: e.target.value }))} placeholder="Bankreferentie of IBAN" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayOpen(false)}>Annuleren</Button>
            <Button onClick={recordPayment} disabled={paying || payForm.amount <= 0}>{paying ? 'Opslaan…' : 'Registreren'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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

function Field({ label, value, mono, strong, good, warn }: { label: string; value: string | null; mono?: boolean; strong?: boolean; good?: boolean; warn?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-[0.5rem]">
      <div className="text-[0.6875rem] text-gray-primary uppercase tracking-wide">{label}</div>
      <div className={cn('text-[0.875rem]', mono && 'tabular-nums', strong && 'font-semibold', good && 'text-green-600', warn && 'text-amber-600', !good && !warn && 'text-[#212b36]')}>{value ?? '—'}</div>
    </div>
  );
}
