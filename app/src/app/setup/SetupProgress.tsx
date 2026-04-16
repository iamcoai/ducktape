'use client';

/**
 * Top progress bar for Phases 1, 3, 4, 5.
 * Phase 2 (cinematic) uses its own TopHud.
 */

import { Check } from 'lucide-react';

const PHASES = [
  { num: 1, label: 'Setup' },
  { num: 2, label: 'Team' },
  { num: 3, label: 'Scrape' },
  { num: 4, label: 'Team keuze' },
  { num: 5, label: 'Workspace' },
];

export function SetupProgress({ activePhase }: { activePhase: number }) {
  return (
    <div className="flex items-center justify-center gap-[0.5rem] py-[1.25rem]">
      {PHASES.map((phase, i) => {
        const isDone = phase.num < activePhase;
        const isActive = phase.num === activePhase;

        return (
          <div key={phase.num} className="flex items-center gap-[0.5rem]">
            <div className="flex items-center gap-[0.375rem]">
              <div
                className={`flex h-[1.75rem] w-[1.75rem] items-center justify-center rounded-full text-[0.6875rem] font-bold transition ${
                  isActive
                    ? 'bg-[var(--brand-primary)] text-white'
                    : isDone
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-zinc-100 text-zinc-400'
                }`}
              >
                {isDone ? <Check className="h-[0.75rem] w-[0.75rem]" /> : phase.num}
              </div>
              <span
                className={`hidden text-[0.6875rem] font-medium uppercase tracking-[0.1em] sm:inline ${
                  isActive ? 'text-zinc-900' : isDone ? 'text-emerald-700' : 'text-zinc-400'
                }`}
              >
                {phase.label}
              </span>
            </div>
            {i < PHASES.length - 1 && (
              <div
                className={`h-[0.125rem] w-[1.5rem] sm:w-[2rem] ${
                  isDone ? 'bg-emerald-300' : 'bg-zinc-200'
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
