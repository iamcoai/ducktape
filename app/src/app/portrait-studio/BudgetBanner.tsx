'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Wallet } from 'lucide-react';

function cents(n: number | undefined): string {
  if (n === undefined) return '€ 0,00';
  return `€ ${(n / 100).toFixed(2)}`;
}

export function BudgetBanner() {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const qc = useQueryClient();

  const budget = useQuery({
    queryKey: ['budget'],
    queryFn: async () => {
      const res = await fetch('/api/portrait-studio/budget');
      if (!res.ok) throw new Error('budget');
      return res.json() as Promise<{
        date: string;
        spentCents: number;
        capCents: number;
        breakdownByProvider: Record<string, number>;
      }>;
    },
    refetchInterval: 15_000,
  });

  const patch = useMutation({
    mutationFn: async (capCents: number) => {
      const res = await fetch('/api/portrait-studio/budget', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ capCents }),
      });
      if (!res.ok) throw new Error('patch');
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['budget'] });
      setEditing(false);
    },
  });

  const spent = budget.data?.spentCents ?? 0;
  const cap = budget.data?.capCents ?? 5000;
  const pct = cap > 0 ? Math.min(100, Math.round((spent / cap) * 100)) : 0;
  const color = pct >= 90 ? '#dc2626' : pct >= 70 ? '#ea580c' : '#16a34a';

  return (
    <div className="relative flex-shrink-0 w-[14rem] rounded-[0.75rem] border border-slate-200 bg-white/80 backdrop-blur-sm p-[0.75rem_1rem]">
      <div className="flex items-center gap-[0.375rem] text-slate-500 text-[0.75rem]">
        <Wallet className="h-[0.875rem] w-[0.875rem]" />
        <span className="sf-label">Budget vandaag</span>
      </div>
      <div className="mt-[0.25rem] flex items-baseline gap-[0.25rem]">
        <span className="text-[1.125rem] font-semibold text-slate-900">{cents(spent)}</span>
        <span className="text-[0.8125rem] text-slate-400">/ {cents(cap)}</span>
      </div>
      <div
        className="mt-[0.375rem] h-[0.375rem] bg-slate-100 rounded-full overflow-hidden"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full" style={{ width: `${pct}%`, backgroundColor: color, transition: 'width 300ms' }} />
      </div>
      {Object.entries(budget.data?.breakdownByProvider ?? {}).length > 0 && (
        <div className="mt-[0.375rem] text-[0.6875rem] text-slate-500 flex flex-wrap gap-[0.375rem]">
          {Object.entries(budget.data!.breakdownByProvider).map(([prov, amount]) => (
            <span key={prov}>
              {prov}: {cents(amount as number)}
            </span>
          ))}
        </div>
      )}
      {!editing ? (
        <button
          type="button"
          onClick={() => {
            setEditing(true);
            setDraft(String((cap / 100).toFixed(2)));
          }}
          className="mt-[0.5rem] text-[0.6875rem] text-[#3BA7E0] hover:underline"
        >
          Pas cap aan
        </button>
      ) : (
        <div className="mt-[0.375rem] flex items-center gap-[0.25rem]">
          <input
            className="w-[5rem] border rounded px-[0.25rem] py-[0.125rem] text-[0.75rem]"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="50.00"
          />
          <button
            type="button"
            onClick={() => {
              const euros = parseFloat(draft);
              if (!Number.isNaN(euros) && euros >= 0) {
                patch.mutate(Math.round(euros * 100));
              }
            }}
            disabled={patch.isPending}
            className="text-[0.6875rem] px-[0.375rem] py-[0.125rem] bg-[#3BA7E0] text-white rounded"
          >
            OK
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="text-[0.6875rem] text-slate-500"
          >
            annuleer
          </button>
        </div>
      )}
    </div>
  );
}
