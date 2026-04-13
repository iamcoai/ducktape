'use client';

/**
 * /projects/[projectId]/team — Employee capacity matrix.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Plus, Trash2, Users as UsersIcon } from 'lucide-react';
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

interface ProjectTeamRow {
  id: string;
  role: 'lead' | 'senior' | 'member' | 'support';
  allocatedHoursWeekly: number;
  capacityPercent: number;
  startDate: string;
  endDate: string | null;
  notes: string | null;
  employee: {
    id: string;
    name: string;
    email: string | null;
    jobTitle: string | null;
    avatar: string | null;
    department: { id: string; name: string } | null;
  };
}

interface EmployeeRow {
  id: string;
  name: string;
  jobTitle: string | null;
  email: string | null;
}

export default function ProjectTeamPage() {
  const params = useParams();
  const projectId = params.projectId as string;
  const [rows, setRows] = useState<ProjectTeamRow[]>([]);
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    role: 'member' as ProjectTeamRow['role'],
    allocatedHoursWeekly: 8,
    capacityPercent: 25,
    startDate: new Date().toISOString().slice(0, 10),
  });

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, eRes] = await Promise.all([
        fetch(`/api/projects/${projectId}/team`),
        fetch('/api/employees'),
      ]);
      if (tRes.ok) setRows(await tRes.json());
      if (eRes.ok) {
        const data = await eRes.json();
        setEmployees(Array.isArray(data) ? data : data.employees ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  async function addMember() {
    if (!form.employeeId) return;
    await fetch(`/api/projects/${projectId}/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    setPickerOpen(false);
    setForm({
      employeeId: '',
      role: 'member',
      allocatedHoursWeekly: 8,
      capacityPercent: 25,
      startDate: new Date().toISOString().slice(0, 10),
    });
    await fetchAll();
  }

  async function removeMember(id: string) {
    await fetch(`/api/projects/${projectId}/team?id=${id}`, {
      method: 'DELETE',
    });
    await fetchAll();
  }

  const linkedIds = new Set(rows.map((r) => r.employee.id));
  const availableEmployees = employees.filter((e) => !linkedIds.has(e.id));

  const totalAllocated = rows.reduce(
    (s, r) => s + r.allocatedHoursWeekly,
    0
  );

  return (
    <div className="h-full overflow-auto px-[1.5rem] py-[1.25rem]">
      <div className="flex items-center justify-between mb-[1rem]">
        <div>
          <h2 className="text-xl font-semibold m-0">Team & capaciteit</h2>
          <p className="text-[0.8125rem] text-gray-primary m-0 mt-[0.125rem]">
            Welke medewerkers zitten in dit project en hoeveel uur per week
            zijn ze ingepland.
          </p>
        </div>
        <Button onClick={() => setPickerOpen(true)} disabled={availableEmployees.length === 0}>
          <Plus className="h-[0.875rem] w-[0.875rem] mr-[0.25rem]" />
          Medewerker toevoegen
        </Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-[1rem] mb-[1.25rem]">
        <SummaryStat label="Teamleden" value={rows.length} />
        <SummaryStat label="Uren / week" value={totalAllocated.toFixed(1)} />
        <SummaryStat label="FTE equivalent" value={(totalAllocated / 40).toFixed(2)} />
      </div>

      {loading ? (
        <p className="text-[0.875rem] text-gray-primary py-[2rem] text-center">
          Laden…
        </p>
      ) : rows.length === 0 ? (
        <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
          <UsersIcon className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />
          <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">
            Geen teamleden. Voeg medewerkers toe en geef ze een capaciteit per week.
          </p>
        </div>
      ) : (
        <div className="border border-gray-third rounded-md bg-white overflow-hidden">
          <table className="w-full text-[0.875rem]">
            <thead className="bg-[#f6f5fd] text-gray-primary text-[0.75rem]">
              <tr>
                <th className="text-left p-[0.75rem]">Medewerker</th>
                <th className="text-left p-[0.75rem] hidden md:table-cell">Functie</th>
                <th className="text-left p-[0.75rem]">Rol</th>
                <th className="text-right p-[0.75rem]">Uren/week</th>
                <th className="text-right p-[0.75rem] hidden md:table-cell">Capaciteit</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t hover:bg-white-hover">
                  <td className="p-[0.75rem]">
                    <div className="font-medium">{r.employee.name}</div>
                    <div className="text-[0.6875rem] text-gray-primary">
                      {r.employee.email}
                    </div>
                  </td>
                  <td className="p-[0.75rem] hidden md:table-cell text-gray-primary">
                    {r.employee.jobTitle ?? '—'}
                  </td>
                  <td className="p-[0.75rem]">
                    <span
                      className={cn(
                        'inline-flex items-center px-[0.5rem] py-[0.125rem] rounded-full text-[0.6875rem] capitalize',
                        r.role === 'lead'
                          ? 'bg-amber-100 text-amber-700'
                          : r.role === 'senior'
                            ? 'bg-blue-100 text-blue-700'
                            : r.role === 'member'
                              ? 'bg-green-100 text-green-700'
                              : 'bg-gray-100 text-gray-700'
                      )}
                    >
                      {r.role}
                    </span>
                  </td>
                  <td className="p-[0.75rem] text-right tabular-nums">
                    {r.allocatedHoursWeekly} u
                  </td>
                  <td className="p-[0.75rem] hidden md:table-cell text-right tabular-nums text-gray-primary">
                    {r.capacityPercent}%
                  </td>
                  <td className="p-[0.5rem] text-right">
                    <button
                      type="button"
                      onClick={() => removeMember(r.id)}
                      className="text-gray-primary hover:text-destructive"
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

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Medewerker toevoegen</DialogTitle>
            <DialogDescription>
              Wijs een medewerker toe en geef de gewenste capaciteit per week.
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
                  {availableEmployees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.name}
                      {e.jobTitle ? ` — ${e.jobTitle}` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-[0.5rem]">
              <div>
                <label className="text-[0.75rem] text-gray-primary">Rol</label>
                <Select
                  value={form.role}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, role: v as ProjectTeamRow['role'] }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lead">Lead</SelectItem>
                    <SelectItem value="senior">Senior</SelectItem>
                    <SelectItem value="member">Member</SelectItem>
                    <SelectItem value="support">Support</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-[0.75rem] text-gray-primary">Startdatum</label>
                <Input
                  type="date"
                  value={form.startDate}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, startDate: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-[0.5rem]">
              <div>
                <label className="text-[0.75rem] text-gray-primary">
                  Uren / week
                </label>
                <Input
                  type="number"
                  min="0"
                  max="80"
                  value={form.allocatedHoursWeekly}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      allocatedHoursWeekly: Number(e.target.value),
                    }))
                  }
                />
              </div>
              <div>
                <label className="text-[0.75rem] text-gray-primary">
                  Capaciteit %
                </label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={form.capacityPercent}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      capacityPercent: Number(e.target.value),
                    }))
                  }
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPickerOpen(false)}>
              Annuleren
            </Button>
            <Button onClick={addMember} disabled={!form.employeeId}>
              Toevoegen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SummaryStat({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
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
