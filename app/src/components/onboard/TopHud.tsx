'use client';

import Link from 'next/link';
import { ArrowLeft, Check, Radio, RotateCcw } from 'lucide-react';
import type { Founder } from '@/lib/onboard/team';

export interface HudStep {
  label: string;
  num: number;
}

export function TopHud({
  phase,
  founder,
  onReset,
  steps,
  activeIndex,
  doneIndices,
}: {
  phase: string;
  founder: Founder | null;
  onReset: () => void;
  steps: HudStep[];
  activeIndex: number;
  doneIndices: number[];
}) {
  const doneSet = new Set(doneIndices);

  return (
    <div className="relative z-20 flex items-center justify-between px-[2rem] pt-[1.5rem]">
      <div className="flex items-center gap-[0.75rem]">
        <Link
          href="/"
          className="group flex items-center gap-[0.5rem] rounded-[0.25rem] border border-zinc-200 bg-white/80 px-[0.75rem] py-[0.5rem] text-[0.75rem] uppercase tracking-[0.2em] text-zinc-600 backdrop-blur transition hover:border-zinc-400 hover:text-zinc-900"
        >
          <ArrowLeft className="h-[0.875rem] w-[0.875rem] transition group-hover:-translate-x-[0.125rem]" />
          Terug
        </Link>
        <span className="onboard-mono hidden text-[0.6875rem] uppercase tracking-[0.3em] text-zinc-400 md:inline">
          cocreators · onboarding
        </span>
      </div>

      <div className="flex items-center gap-[1rem]">
        {steps.map((step, i) => (
          <div key={step.label} className="flex items-center gap-[1rem]">
            {i > 0 && <div className="h-px w-[2rem] bg-zinc-300" />}
            <StepDot
              active={i === activeIndex}
              done={doneSet.has(i)}
              label={step.label}
              num={step.num}
            />
          </div>
        ))}
      </div>

      <div className="flex items-center gap-[0.75rem]">
        {founder && (
          <button
            type="button"
            onClick={onReset}
            className="group flex items-center gap-[0.5rem] rounded-[0.25rem] border border-zinc-200 bg-white/80 px-[0.75rem] py-[0.5rem] text-[0.75rem] uppercase tracking-[0.2em] text-zinc-600 backdrop-blur transition hover:border-zinc-400 hover:text-zinc-900"
          >
            <RotateCcw className="h-[0.875rem] w-[0.875rem]" />
            Reset
          </button>
        )}
        <span className="onboard-mono flex items-center gap-[0.35rem] rounded-[0.25rem] border border-zinc-200 bg-white/80 px-[0.625rem] py-[0.5rem] text-[0.6875rem] uppercase tracking-[0.25em] text-zinc-600 backdrop-blur">
          <Radio className="h-[0.75rem] w-[0.75rem] text-emerald-500" />
          live preview
        </span>
      </div>
    </div>
  );
}

function StepDot({
  active,
  done,
  label,
  num,
}: {
  active: boolean;
  done: boolean;
  label: string;
  num: number;
}) {
  return (
    <div className="flex items-center gap-[0.5rem]">
      <div
        className={`flex h-[1.5rem] w-[1.5rem] items-center justify-center rounded-full border text-[0.625rem] font-semibold transition ${
          active
            ? 'border-zinc-900 bg-zinc-900 text-white'
            : done
              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
              : 'border-zinc-300 bg-white text-zinc-400'
        }`}
      >
        {done ? <Check className="h-[0.75rem] w-[0.75rem]" /> : num}
      </div>
      <span
        className={`onboard-mono text-[0.6875rem] uppercase tracking-[0.2em] transition ${
          active ? 'text-zinc-900' : 'text-zinc-400'
        }`}
      >
        {label}
      </span>
    </div>
  );
}
