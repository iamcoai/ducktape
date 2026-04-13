'use client';

/**
 * /projects/[projectId]/uren — TimeEntry overview + quick log form.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Plus, Trash2, Clock, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { formatRelativeTime } from '@/lib/knowledge/file-utils';

interface TimesheetResponse {
  rows: Array<{
    id: string;
    employeeId: string;
    date: string;
    hours: number;
    description: string | null;
    status: 'draft' | 'submitted' | 'approved' | 'rejected';
    employee: { id: string; name: string };
    task?: { id: string; title: string; taskNumber: string | null } | null;
  }>;
  byEmployee: Array<{
    employeeId: string;
    employeeName: string;
    totalHours: number;
    allocatedHoursWeekly: number;
  }>;
  totals: { hours: number; count: number };
}

interface TeamRow {
  employee: { id: string; name: string };
}

export default function ProjectTimesheetsPage() {
  const params = useParams();
  const projectId = params.projectId as string;
  const [data, setData] = useState<TimesheetResponse | null>(null);
  const [team, setTeam] = useState<TeamRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [logOpen, setLogOpen] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    date: new Date().toISOString().slice(0, 10),
    hours: 1,
    description: '',
  });

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [tsRes, teamRes] = await Promise.all([
        fetch(`/api/projects/${projectId}/timesheets`),
        fetch(`/api/projects/${projectId}/team`),
      ]);
      if (tsRes.ok) setData(await tsRes.json());
      if (teamRes.ok) setTeam(await teamRes.json());
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  async function logHours() {
    if (!form.employeeId || !form.hours) return;
    await fetch('/api/time-entries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        projectId,
        status: 'submitted',
      }),
    });
    setLogOpen(false);
    setForm({
      employeeId: '',
      date: new Date().toISOString().slice(0, 10),
      hours: 1,
      description: '',
    });
    await fetchAll();
  }

  async function approve(id: string) {
    await fetch(`/api/time-entries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'approved' }),
    });
    await fetchAll();
  }

  async function deleteEntry(id: string) {
    await fetch(`/api/time-entries/${id}`, { method: 'DELETE' });
    await fetchAll();
  }

  return (
    <div className="h-full overflow-auto px-[1.5rem] py-[1.25rem]">
      <div className="flex items-center justify-between mb-[1rem]">
        <div>
          <h2 className="text-xl font-semibold m-0">Urenregistratie</h2>
          <p className="text-[0.8125rem] text-gray-primary m-0 mt-[0.125rem]">
            Geboekte uren per medewerker met goedkeur-flow.
          </p>
        </div>
        <Button onClick={() => setLogOpen(true)} disabled={team.length === 0}>
          <Plus className="h-[0.875rem] w-[0.875rem] mr-[0.25rem]" />
          Uren loggen
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-[1rem] mb-[1.25rem]">
        <SummaryStat label="Totaal uren" value={data?.totals.hours.toFixed(1) ?? '—'} />
        <SummaryStat label="Aantal entries" value={data?.totals.count ?? 0} />
        <SummaryStat
          label="Wachten op goedkeuring"
          value={
            data?.rows.filter((r) => r.status === 'submitted').length ?? 0
          }
        />
      </div>

      {/* Per employee summary */}
      {data && data.byEmployee.length > 0 && (
        <div className="mb-[1.5rem]">
          <h3 className="text-[0.875rem] font-semibold mb-[0.5rem]">
            Per medewerker
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[0.75rem]">
            {data.byEmployee.map((b) => {
              const target = b.allocatedHoursWeekly;
              const pct = target ? Math.min(100, (b.totalHours / target) * 100) : 0;
              return (
                <div
                  key={b.employeeId}
                  className="border border-gray-third rounded-md bg-white p-[0.875rem]"
                >
                  <div className="flex items-center justify-between mb-[0.5rem]">
                    <div className="text-[0.875rem] font-medium">
                      {b.employeeName}
                    </div>
                    <div className="text-[0.75rem] text-gray-primary tabular-nums">
                      {b.totalHours.toFixed(1)} u
                      {target > 0 && (
                        <span className="text-gray-primary">
                          {' '}
                          / {target} u
                        </span>
                      )}
                    </div>
                  </div>
                  {target > 0 && (
                    <div className="h-[0.375rem] bg-gray-third rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Entries table */}
      {loading ? (
        <p className="text-[0.875rem] text-gray-primary py-[2rem] text-center">
          Laden…
        </p>
      ) : !data || data.rows.length === 0 ? (
        <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
          <Clock className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />
          <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">
            Nog geen uren geboekt. Klik op <strong>Uren loggen</strong>.
          </p>
        </div>
      ) : (
        <div className="border border-gray-third rounded-md bg-white overflow-hidden">
          <table className="w-full text-[0.875rem]">
            <thead className="bg-[#f6f5fd] text-gray-primary text-[0.75rem]">
              <tr>
                <th className="text-left p-[0.75rem]">Datum</th>
                <th className="text-left p-[0.75rem]">Medewerker</th>
                <th className="text-left p-[0.75rem] hidden md:table-cell">
                  Beschrijving
                </th>
                <th className="text-right p-[0.75rem]">Uren</th>
                <th className="text-left p-[0.75rem]">Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.id} className="border-t hover:bg-white-hover">
                  <td className="p-[0.75rem] text-gray-primary tabular-nums">
                    {new Date(r.date).toLocaleDateString('nl-NL')}
                  </td>
                  <td className="p-[0.75rem] font-medium">
                    {r.employee.name}
                  </td>
                  <td className="p-[0.75rem] hidden md:table-cell text-gray-primary">
                    {r.description ?? '—'}
                  </td>
                  <td className="p-[0.75rem] text-right tabular-nums">
                    {r.hours.toFixed(2)}
                  </td>
                  <td className="p-[0.75rem]">
                    <span
                      className={cn(
                        'inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem] capitalize',
                        r.status === 'approved'
                          ? 'bg-green-100 text-green-700'
                          : r.status === 'rejected'
                            ? 'bg-red-100 text-red-700'
                            : r.status === 'submitted'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-gray-100 text-gray-700'
                      )}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="p-[0.5rem] text-right whitespace-nowrap">
                    {r.status === 'submitted' && (
                      <button
                        type="button"
                        onClick={() => approve(r.id)}
                        className="text-green-600 hover:text-green-700 mr-[0.25rem] p-[0.25rem]"
                        title="Goedkeuren"
                      >
                        <CheckCircle2 className="h-[0.875rem] w-[0.875rem]" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteEntry(r.id)}
                      className="text-gray-primary hover:text-destructive p-[0.25rem]"
                      title="Verwijderen"
                    >
                      <Trash2 className="h-[0.875rem] w-[0.875rem]" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Log dialog */}
      <Dialog open={logOpen} onOpenChange={setLogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Uren loggen</DialogTitle>
            <DialogDescription>
              Kies een medewerker, datum en aantal uren.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-[0.75rem]">
            <div>
              <label className="text-[0.75rem] text-gray-primary">Medewerker</label>
              <Select
                value={form.employeeId}
                onValueChange={(v) => setForm((f) => ({ ...f, employeeId: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Kies een medewerker" />
                </SelectTrigger>
                <SelectContent>
                  {team.map((t) => (
                    <SelectItem key={t.employee.id} value={t.employee.id}>
                      {t.employee.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {team.length === 0 && (
                <p className="text-[0.6875rem] text-gray-primary mt-[0.25rem]">
                  Voeg eerst een medewerker toe via het Team tabblad.
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-[0.5rem]">
              <div>
                <label className="text-[0.75rem] text-gray-primary">Datum</label>
                <Input
                  type="date"
                  value={form.date}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, date: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="text-[0.75rem] text-gray-primary">Uren</label>
                <Input
                  type="number"
                  min="0.25"
                  max="24"
                  step="0.25"
                  value={form.hours}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, hours: Number(e.target.value) }))
                  }
                />
              </div>
            </div>
            <div>
              <label className="text-[0.75rem] text-gray-primary">
                Beschrijving (optioneel)
              </label>
              <Input
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
                placeholder="Wat heb je gedaan?"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLogOpen(false)}>
              Annuleren
            </Button>
            <Button onClick={logHours} disabled={!form.employeeId || !form.hours}>
              Opslaan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SummaryStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border border-gray-third rounded-md bg-white p-[1rem]">
      <div className="text-[0.6875rem] text-gray-primary uppercase tracking-wide">
        {label}
      </div>
      <div className="text-[1.25rem] font-semibold mt-[0.25rem] tabular-nums">
        {value}
      </div>
    </div>
  );
}
