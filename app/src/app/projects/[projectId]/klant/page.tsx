'use client';

/**
 * /projects/[projectId]/klant — Customer + invoices + sale orders.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Briefcase, FileText, Mail, Phone, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Many2One, type Many2OneOption } from '@/components/ui/many2one';

interface ProjectDetail {
  id: string;
  name: string;
  contactId: string | null;
  contact: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    isCompany: boolean;
  } | null;
  crmLeadId: string | null;
  crmLead: { id: string; name: string } | null;
}

interface InvoiceResponse {
  invoices: Array<{
    id: string;
    number: string;
    status: string;
    date: string;
    amountTotal: number;
    customerName: string;
  }>;
  totals: { total: number; paid: number; outstanding: number };
}

interface SalesResponse {
  orders: Array<{
    id: string;
    number: string;
    status: string;
    dateOrder: string;
    amountTotal: number;
    customerName: string;
  }>;
  totals: { total: number; confirmed: number };
}

export default function ProjectKlantPage() {
  const params = useParams();
  const projectId = params.projectId as string;
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [invoices, setInvoices] = useState<InvoiceResponse | null>(null);
  const [sales, setSales] = useState<SalesResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, iRes, sRes] = await Promise.all([
        fetch(`/api/projects/${projectId}`),
        fetch(`/api/projects/${projectId}/invoices`),
        fetch(`/api/projects/${projectId}/sales`),
      ]);
      if (pRes.ok) setProject(await pRes.json());
      if (iRes.ok) setInvoices(await iRes.json());
      if (sRes.ok) setSales(await sRes.json());
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const fetchContacts = useCallback(
    async (q: string): Promise<Many2OneOption[]> => {
      const res = await fetch(
        `/api/contacts?isCustomer=true&limit=20${q ? `&search=${encodeURIComponent(q)}` : ''}`
      );
      if (!res.ok) return [];
      const data = await res.json();
      const list = Array.isArray(data) ? data : data.contacts ?? [];
      return list.map(
        (c: { id: string; name: string; email?: string | null; isCompany?: boolean }) => ({
          id: c.id,
          label: c.name,
          hint: c.email ?? undefined,
          secondary: c.isCompany ? 'Bedrijf' : 'Persoon',
        })
      );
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

  async function updateLink(patch: { contactId?: string | null; crmLeadId?: string | null }) {
    await fetch(`/api/projects/${projectId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    await fetchAll();
  }

  const fmt = (n: number) =>
    new Intl.NumberFormat('nl-NL', {
      style: 'currency',
      currency: 'EUR',
    }).format(n);

  return (
    <div className="h-full overflow-auto px-[1.5rem] py-[1.25rem]">
      <div className="mb-[1rem]">
        <h2 className="text-xl font-semibold m-0">Klant & financiën</h2>
        <p className="text-[0.8125rem] text-gray-primary m-0 mt-[0.125rem]">
          Klantgegevens, facturen en verkooporders gekoppeld aan dit project.
        </p>
      </div>

      {loading ? (
        <p className="text-[0.875rem] text-gray-primary py-[2rem] text-center">
          Laden…
        </p>
      ) : (
        <>
          {/* Customer + lead picker card */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-[1rem] mb-[1.25rem]">
            <div className="border border-gray-third rounded-md bg-white p-[1rem]">
              <div className="flex items-center justify-between mb-[0.625rem]">
                <div className="text-[0.6875rem] text-gray-primary uppercase tracking-wide">
                  Klant
                </div>
                {project?.contact && (
                  <a
                    href={`/contacts/${project.contact.id}`}
                    className="text-[0.625rem] text-primary hover:underline"
                  >
                    Open →
                  </a>
                )}
              </div>
              <Many2One
                value={project?.contactId ?? null}
                display={project?.contact?.name ?? null}
                placeholder="Kies een klant uit Contacten..."
                fetchOptions={fetchContacts}
                onChange={(id) => updateLink({ contactId: id })}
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
              {project?.contact && (
                <div className="flex flex-col gap-[0.25rem] mt-[0.75rem] text-[0.75rem] text-gray-primary">
                  {project.contact.email && (
                    <span className="inline-flex items-center gap-[0.375rem]">
                      <Mail className="h-[0.75rem] w-[0.75rem]" />
                      {project.contact.email}
                    </span>
                  )}
                  {project.contact.phone && (
                    <span className="inline-flex items-center gap-[0.375rem]">
                      <Phone className="h-[0.75rem] w-[0.75rem]" />
                      {project.contact.phone}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="border border-gray-third rounded-md bg-white p-[1rem]">
              <div className="flex items-center justify-between mb-[0.625rem]">
                <div className="text-[0.6875rem] text-gray-primary uppercase tracking-wide">
                  Commerciële oorsprong (CRM lead)
                </div>
                {project?.crmLead && (
                  <a
                    href={`/crm/${project.crmLead.id}`}
                    className="text-[0.625rem] text-primary hover:underline"
                  >
                    Open →
                  </a>
                )}
              </div>
              <Many2One
                value={project?.crmLeadId ?? null}
                display={project?.crmLead?.name ?? null}
                placeholder="Kies een lead uit CRM..."
                fetchOptions={fetchCrmLeads}
                onChange={(id) => updateLink({ crmLeadId: id })}
              />
              {project?.crmLead && (
                <div className="text-[0.75rem] text-gray-primary mt-[0.75rem] inline-flex items-center gap-[0.375rem]">
                  <TrendingUp className="h-[0.75rem] w-[0.75rem]" />
                  {project.crmLead.name}
                </div>
              )}
            </div>
          </div>

          {/* Financial summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-[1rem] mb-[1.25rem]">
            <SummaryStat
              label="Facturen totaal"
              value={fmt(invoices?.totals.total ?? 0)}
            />
            <SummaryStat
              label="Betaald"
              value={fmt(invoices?.totals.paid ?? 0)}
              good
            />
            <SummaryStat
              label="Open"
              value={fmt(invoices?.totals.outstanding ?? 0)}
              warn
            />
            <SummaryStat
              label="Sales orders"
              value={fmt(sales?.totals.confirmed ?? 0)}
            />
          </div>

          {/* Invoices */}
          <FinancialTable
            title="Facturen"
            empty="Geen facturen gekoppeld aan dit project."
            rows={invoices?.invoices ?? []}
            renderRow={(inv) => (
              <tr key={inv.id} className="border-t hover:bg-white-hover">
                <td className="p-[0.75rem] font-medium">{inv.number}</td>
                <td className="p-[0.75rem] text-gray-primary tabular-nums">
                  {new Date(inv.date).toLocaleDateString('nl-NL')}
                </td>
                <td className="p-[0.75rem] text-gray-primary">
                  {inv.customerName}
                </td>
                <td className="p-[0.75rem]">
                  <StatusPill status={inv.status} />
                </td>
                <td className="p-[0.75rem] text-right tabular-nums font-medium">
                  {fmt(inv.amountTotal)}
                </td>
              </tr>
            )}
          />

          <div className="h-[1.25rem]" />

          {/* Sale Orders */}
          <FinancialTable
            title="Sales orders"
            empty="Geen verkooporders gekoppeld aan dit project."
            rows={sales?.orders ?? []}
            renderRow={(o) => (
              <tr key={o.id} className="border-t hover:bg-white-hover">
                <td className="p-[0.75rem] font-medium">{o.number}</td>
                <td className="p-[0.75rem] text-gray-primary tabular-nums">
                  {new Date(o.dateOrder).toLocaleDateString('nl-NL')}
                </td>
                <td className="p-[0.75rem] text-gray-primary">
                  {o.customerName}
                </td>
                <td className="p-[0.75rem]">
                  <StatusPill status={o.status} />
                </td>
                <td className="p-[0.75rem] text-right tabular-nums font-medium">
                  {fmt(o.amountTotal)}
                </td>
              </tr>
            )}
          />
        </>
      )}
    </div>
  );
}

function SummaryStat({
  label,
  value,
  good,
  warn,
}: {
  label: string;
  value: string;
  good?: boolean;
  warn?: boolean;
}) {
  return (
    <div className="border border-gray-third rounded-md bg-white p-[1rem]">
      <div className="text-[0.6875rem] text-gray-primary uppercase tracking-wide">
        {label}
      </div>
      <div
        className={cn(
          'text-[1rem] font-semibold mt-[0.25rem] tabular-nums',
          good && 'text-green-600',
          warn && 'text-amber-600'
        )}
      >
        {value}
      </div>
    </div>
  );
}

function FinancialTable<T>({
  title,
  empty,
  rows,
  renderRow,
}: {
  title: string;
  empty: string;
  rows: T[];
  renderRow: (row: T) => React.ReactNode;
}) {
  return (
    <div>
      <h3 className="text-[0.9375rem] font-semibold mb-[0.5rem] flex items-center gap-[0.375rem]">
        <FileText className="h-[1rem] w-[1rem] text-gray-primary" />
        {title}
      </h3>
      {rows.length === 0 ? (
        <div className="border border-dashed border-gray-third rounded-md py-[1.25rem] text-center text-[0.8125rem] text-gray-primary">
          {empty}
        </div>
      ) : (
        <div className="border border-gray-third rounded-md bg-white overflow-hidden">
          <table className="w-full text-[0.875rem]">
            <thead className="bg-[#f6f5fd] text-gray-primary text-[0.75rem]">
              <tr>
                <th className="text-left p-[0.75rem]">Nr</th>
                <th className="text-left p-[0.75rem]">Datum</th>
                <th className="text-left p-[0.75rem]">Klant</th>
                <th className="text-left p-[0.75rem]">Status</th>
                <th className="text-right p-[0.75rem]">Bedrag</th>
              </tr>
            </thead>
            <tbody>{rows.map(renderRow)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const styles =
    status === 'paid' || status === 'done'
      ? 'bg-green-100 text-green-700'
      : status === 'posted' || status === 'confirmed' || status === 'sent'
        ? 'bg-blue-100 text-blue-700'
        : status === 'cancelled'
          ? 'bg-red-100 text-red-700'
          : 'bg-gray-100 text-gray-700';
  return (
    <span
      className={cn(
        'inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem] capitalize',
        styles
      )}
    >
      {status}
    </span>
  );
}
