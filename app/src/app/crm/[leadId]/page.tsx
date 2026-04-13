'use client';

/**
 * CRM lead detail — Drive style header + tabs.
 *
 * Tabs: Overzicht / Activiteiten / Klant / Promote naar project
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  TrendingUp,
  Calendar,
  Mail,
  Phone,
  Building2,
  User as UserIcon,
  Briefcase,
  Trophy,
  Activity as ActivityIcon,
} from 'lucide-react';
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

interface CrmLeadDetail {
  id: string;
  name: string;
  type: string;
  priority: string;
  expectedRevenue: number;
  recurringRevenue: number;
  probability: number;
  contactName: string | null;
  partnerName: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  street: string | null;
  zip: string | null;
  country: string | null;
  description: string | null;
  stageId: string;
  stage: { id: string; name: string; color: string; isWon: boolean };
  contactId: string | null;
  contact: { id: string; name: string; email: string | null } | null;
  owner: { id: string; name: string | null; email: string } | null;
  projects?: Array<{ id: string; name: string; prefix: string; color: string }>;
  createdAt: string;
  updatedAt: string;
}

interface Activity {
  id: string;
  type: string;
  summary: string;
  notes: string | null;
  createdAt: string;
  user: { id: string; name: string | null; email: string };
}

interface Department {
  id: string;
  name: string;
}

type Tab = 'overzicht' | 'activiteiten' | 'klant' | 'promote';

const TABS: Array<{ key: Tab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'overzicht', label: 'Overzicht', icon: TrendingUp },
  { key: 'activiteiten', label: 'Activiteiten', icon: ActivityIcon },
  { key: 'klant', label: 'Klant', icon: UserIcon },
  { key: 'promote', label: 'Naar project', icon: Briefcase },
];

export default function CrmLeadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const leadId = params.leadId as string;
  const [lead, setLead] = useState<CrmLeadDetail | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [tab, setTab] = useState<Tab>('overzicht');
  const [loading, setLoading] = useState(true);

  // Promote form — either create a new project or attach to an existing one
  const [promoteMode, setPromoteMode] = useState<'create' | 'attach'>('create');
  const [promoteForm, setPromoteForm] = useState({
    name: '',
    prefix: '',
    departmentId: '',
  });
  const [attachProjectId, setAttachProjectId] = useState<string | null>(null);
  const [attachProjectLabel, setAttachProjectLabel] = useState<string | null>(null);
  const [promoting, setPromoting] = useState(false);
  const [promoteResult, setPromoteResult] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, aRes, dRes] = await Promise.all([
        fetch(`/api/crm/${leadId}`),
        fetch(`/api/crm/${leadId}/activities`),
        fetch('/api/departments'),
      ]);
      if (lRes.ok) {
        const data = await lRes.json();
        setLead(data);
        setPromoteForm((f) => ({
          ...f,
          name: data.name ?? '',
        }));
      }
      if (aRes.ok) {
        const data = await aRes.json();
        setActivities(Array.isArray(data) ? data : data.activities ?? []);
      }
      if (dRes.ok) {
        const data = await dRes.json();
        setDepartments(Array.isArray(data) ? data : data.departments ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  async function promote() {
    setPromoting(true);
    setPromoteResult(null);
    try {
      const payload =
        promoteMode === 'attach'
          ? { projectId: attachProjectId }
          : { ...promoteForm };
      if (promoteMode === 'attach' && !attachProjectId) {
        setPromoteResult('Kies een bestaand project.');
        return;
      }
      if (promoteMode === 'create' && !promoteForm.departmentId) {
        setPromoteResult('Kies een afdeling.');
        return;
      }
      const res = await fetch(`/api/crm/${leadId}/promote-to-project`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPromoteResult(body.error ?? `HTTP ${res.status}`);
        return;
      }
      const label =
        promoteMode === 'attach'
          ? `Gekoppeld aan: ${body.project?.name}`
          : `Project aangemaakt: ${body.project?.name}`;
      setPromoteResult(label);
      setTimeout(() => router.push(`/projects/${body.project.id}`), 800);
    } finally {
      setPromoting(false);
    }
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

  const fetchProjects = useCallback(
    async (q: string): Promise<Many2OneOption[]> => {
      const res = await fetch(
        `/api/projects?limit=20${q ? `&search=${encodeURIComponent(q)}` : ''}`
      );
      if (!res.ok) return [];
      const data = await res.json();
      const list = Array.isArray(data) ? data : data.projects ?? [];
      return list.map(
        (p: { id: string; name: string; prefix: string; status: string }) => ({
          id: p.id,
          label: p.name,
          hint: p.prefix,
          secondary: p.status,
        })
      );
    },
    []
  );

  async function updateLeadContact(contactId: string | null) {
    await fetch(`/api/crm/${leadId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contactId }),
    });
    await fetchAll();
  }

  const fmt = (n: number) =>
    new Intl.NumberFormat('nl-NL', {
      style: 'currency',
      currency: 'EUR',
    }).format(n);

  return (
    <div className="flex flex-col h-full bg-[#fafbfd]">
      {/* Header */}
      <div className="border-b bg-white px-[1.5rem] py-[1rem] flex items-center gap-[1rem]">
        <button
          type="button"
          onClick={() => router.push('/crm')}
          className="text-gray-primary hover:text-foreground"
        >
          <ArrowLeft className="h-[1.125rem] w-[1.125rem]" />
        </button>
        {lead ? (
          <>
            <span
              className="h-[2.5rem] w-[2.5rem] rounded-md flex items-center justify-center text-white shrink-0"
              style={{ background: lead.stage.color }}
            >
              <TrendingUp className="h-[1.125rem] w-[1.125rem]" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-[1rem] font-semibold truncate">
                {lead.name}
              </div>
              <div className="flex items-center gap-[0.625rem] text-[0.75rem] text-gray-primary">
                <span
                  className="inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem]"
                  style={{
                    background: lead.stage.color + '20',
                    color: lead.stage.color,
                  }}
                >
                  {lead.stage.name}
                </span>
                {lead.partnerName && (
                  <span className="inline-flex items-center gap-[0.25rem]">
                    <Building2 className="h-[0.75rem] w-[0.75rem]" />
                    {lead.partnerName}
                  </span>
                )}
                {lead.owner && (
                  <span className="inline-flex items-center gap-[0.25rem]">
                    Owner: {lead.owner.name ?? lead.owner.email}
                  </span>
                )}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[1.125rem] font-semibold tabular-nums">
                {fmt(lead.expectedRevenue)}
              </div>
              <div className="text-[0.6875rem] text-gray-primary">
                {lead.probability}% kans
              </div>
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
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  'flex items-center gap-[0.375rem] px-[0.75rem] py-[0.375rem] rounded-md text-[0.8125rem] font-medium transition-colors whitespace-nowrap',
                  isActive
                    ? 'bg-[#f6f5fd] text-primary'
                    : 'text-gray-primary hover:bg-[#f6f5fd] hover:text-foreground'
                )}
              >
                <Icon className="h-[0.875rem] w-[0.875rem]" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto px-[1.5rem] py-[1.25rem]">
        {loading && (
          <p className="text-[0.875rem] text-gray-primary py-[2rem] text-center">
            Laden…
          </p>
        )}

        {!loading && tab === 'overzicht' && lead && <OverzichtTab lead={lead} fmt={fmt} />}

        {!loading && tab === 'activiteiten' && (
          <ActiviteitenTab activities={activities} />
        )}

        {!loading && tab === 'klant' && lead && (
          <KlantTab
            lead={lead}
            onOpenContact={(id) => router.push(`/contacts/${id}`)}
            fetchContacts={fetchContacts}
            onPickContact={(id) => updateLeadContact(id)}
          />
        )}

        {!loading && tab === 'promote' && lead && (
          <div className="max-w-[36rem]">
            <div className="border border-gray-third rounded-md bg-white p-[1.5rem]">
              <h3 className="text-[1rem] font-semibold m-0 mb-[0.25rem] text-[#212b36]">
                Naar project
              </h3>
              <p className="text-[0.8125rem] text-gray-primary m-0 mb-[1rem]">
                Maak een nieuw project aan of koppel deze deal aan een bestaand
                project. De klant en lead-link worden automatisch overgenomen.
              </p>

              {/* Mode toggle */}
              <div className="flex gap-[0.25rem] p-[0.25rem] bg-[#f6f5fd] rounded-md mb-[1rem]">
                <button
                  type="button"
                  onClick={() => setPromoteMode('create')}
                  className={cn(
                    'flex-1 px-[0.625rem] py-[0.375rem] rounded text-[0.8125rem] font-medium transition-colors',
                    promoteMode === 'create'
                      ? 'bg-white text-primary shadow-sm'
                      : 'text-gray-primary hover:text-[#212b36]'
                  )}
                >
                  Nieuw project
                </button>
                <button
                  type="button"
                  onClick={() => setPromoteMode('attach')}
                  className={cn(
                    'flex-1 px-[0.625rem] py-[0.375rem] rounded text-[0.8125rem] font-medium transition-colors',
                    promoteMode === 'attach'
                      ? 'bg-white text-primary shadow-sm'
                      : 'text-gray-primary hover:text-[#212b36]'
                  )}
                >
                  Koppel aan bestaand
                </button>
              </div>

              <div className="space-y-[0.75rem]">
                {promoteMode === 'create' ? (
                  <>
                    <div>
                      <label className="text-[0.75rem] text-gray-primary">
                        Project naam
                      </label>
                      <Input
                        value={promoteForm.name}
                        onChange={(e) =>
                          setPromoteForm((f) => ({ ...f, name: e.target.value }))
                        }
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-[0.5rem]">
                      <div>
                        <label className="text-[0.75rem] text-gray-primary">
                          Prefix (max 6)
                        </label>
                        <Input
                          value={promoteForm.prefix}
                          onChange={(e) =>
                            setPromoteForm((f) => ({
                              ...f,
                              prefix: e.target.value.toUpperCase(),
                            }))
                          }
                          maxLength={6}
                          placeholder="auto"
                        />
                      </div>
                      <div>
                        <label className="text-[0.75rem] text-gray-primary">
                          Afdeling
                        </label>
                        <Select
                          value={promoteForm.departmentId}
                          onValueChange={(v) =>
                            setPromoteForm((f) => ({ ...f, departmentId: v }))
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Kies" />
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
                    </div>
                  </>
                ) : (
                  <div>
                    <label className="text-[0.75rem] text-gray-primary">
                      Bestaand project
                    </label>
                    <Many2One
                      value={attachProjectId}
                      display={attachProjectLabel}
                      placeholder="Zoek een project..."
                      fetchOptions={fetchProjects}
                      onChange={(id, option) => {
                        setAttachProjectId(id);
                        setAttachProjectLabel(option?.label ?? null);
                      }}
                    />
                  </div>
                )}

                <Button
                  onClick={promote}
                  disabled={
                    promoting ||
                    (promoteMode === 'create' && !promoteForm.departmentId) ||
                    (promoteMode === 'attach' && !attachProjectId)
                  }
                >
                  {promoting
                    ? 'Bezig…'
                    : promoteMode === 'create'
                      ? 'Project aanmaken'
                      : 'Koppel aan project'}
                </Button>
                {promoteResult && (
                  <div
                    className={cn(
                      'text-[0.8125rem] mt-[0.5rem]',
                      promoteResult.startsWith('Project aangemaakt') ||
                        promoteResult.startsWith('Gekoppeld')
                        ? 'text-green-600'
                        : 'text-destructive'
                    )}
                  >
                    {promoteResult}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function OverzichtTab({
  lead,
  fmt,
}: {
  lead: CrmLeadDetail;
  fmt: (n: number) => string;
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-[1rem]">
      <Card title="Deal" icon={<TrendingUp className="h-[0.875rem] w-[0.875rem]" />}>
        <Field label="Verwacht" value={fmt(lead.expectedRevenue)} mono />
        <Field
          label="Recurring"
          value={lead.recurringRevenue ? fmt(lead.recurringRevenue) + ' /mnd' : null}
          mono
        />
        <Field label="Win-kans" value={`${lead.probability}%`} mono />
        <Field label="Prioriteit" value={lead.priority} />
      </Card>
      <Card title="Contact" icon={<Mail className="h-[0.875rem] w-[0.875rem]" />}>
        <Field label="Naam" value={lead.contactName} />
        <Field label="Bedrijf" value={lead.partnerName} />
        <Field label="Email" value={lead.email} />
        <Field label="Telefoon" value={lead.phone} />
      </Card>
      <Card title="Locatie" icon={<Building2 className="h-[0.875rem] w-[0.875rem]" />}>
        <Field label="Adres" value={lead.street} />
        <Field
          label="Plaats"
          value={[lead.zip, lead.city].filter(Boolean).join(' ') || null}
        />
        <Field label="Land" value={lead.country} />
      </Card>
      {lead.description && (
        <Card
          title="Beschrijving"
          icon={<TrendingUp className="h-[0.875rem] w-[0.875rem]" />}
          className="lg:col-span-3"
        >
          <p className="text-[0.8125rem] text-gray-primary whitespace-pre-wrap m-0">
            {lead.description}
          </p>
        </Card>
      )}
    </div>
  );
}

function ActiviteitenTab({ activities }: { activities: Activity[] }) {
  if (activities.length === 0) {
    return (
      <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
        <ActivityIcon className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />
        <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">
          Nog geen activiteiten geregistreerd.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-[0.5rem]">
      {activities.map((a) => (
        <div
          key={a.id}
          className="border border-gray-third rounded-md bg-white p-[0.875rem]"
        >
          <div className="flex items-center justify-between">
            <span className="text-[0.8125rem] font-medium">{a.summary}</span>
            <span className="text-[0.6875rem] text-gray-primary">
              {formatRelativeTime(a.createdAt)}
            </span>
          </div>
          {a.notes && (
            <p className="text-[0.75rem] text-gray-primary mt-[0.25rem] m-0">
              {a.notes}
            </p>
          )}
          <p className="text-[0.625rem] text-gray-primary mt-[0.25rem] m-0">
            door {a.user.name ?? a.user.email}
          </p>
        </div>
      ))}
    </div>
  );
}

function KlantTab({
  lead,
  onOpenContact,
  fetchContacts,
  onPickContact,
}: {
  lead: CrmLeadDetail;
  onOpenContact: (id: string) => void;
  fetchContacts: (q: string) => Promise<Many2OneOption[]>;
  onPickContact: (id: string | null) => void;
}) {
  return (
    <div className="max-w-[36rem]">
      <div className="border border-gray-third rounded-md bg-white p-[1.25rem]">
        <div className="flex items-center justify-between mb-[0.625rem]">
          <div className="text-[0.6875rem] text-gray-primary uppercase tracking-wide">
            Gekoppeld contact
          </div>
          {lead.contact && (
            <button
              type="button"
              onClick={() => onOpenContact(lead.contact!.id)}
              className="text-[0.625rem] text-primary hover:underline"
            >
              Open contact →
            </button>
          )}
        </div>
        <Many2One
          value={lead.contactId ?? null}
          display={lead.contact?.name ?? null}
          placeholder="Kies een contact uit Contacten..."
          fetchOptions={fetchContacts}
          onChange={(id) => onPickContact(id)}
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
        {lead.contact && (
          <div className="mt-[1rem] space-y-[0.25rem] text-[0.8125rem] text-gray-primary">
            <div>
              <span className="text-gray-primary">Naam: </span>
              <span className="text-[#212b36]">{lead.contact.name}</span>
            </div>
            {lead.contact.email && (
              <div>
                <span className="text-gray-primary">Email: </span>
                <span className="text-[#212b36]">{lead.contact.email}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Card({
  title,
  icon,
  className,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'border border-gray-third rounded-md bg-white p-[1rem]',
        className
      )}
    >
      <div className="flex items-center gap-[0.375rem] mb-[0.75rem]">
        <span className="text-gray-primary">{icon}</span>
        <h3 className="text-[0.8125rem] font-semibold m-0">{title}</h3>
      </div>
      <div className="space-y-[0.5rem]">{children}</div>
    </div>
  );
}

function Field({
  label,
  value,
  mono,
}: {
  label: string;
  value: string | null;
  mono?: boolean;
}) {
  return (
    <div>
      <div className="text-[0.6875rem] text-gray-primary uppercase tracking-wide">
        {label}
      </div>
      <div className={cn('text-[0.875rem]', mono && 'tabular-nums')}>
        {value ?? '—'}
      </div>
    </div>
  );
}
