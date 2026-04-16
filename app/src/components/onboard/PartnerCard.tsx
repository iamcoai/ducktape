'use client';

import Image from 'next/image';
import { Forward, Play } from 'lucide-react';
import type { Founder } from '@/lib/onboard/team';

export function PartnerCard({
  founder,
  typed,
  auto,
  onToggleAuto,
  onSkip,
  revealedIndex,
  total,
}: {
  founder: Founder;
  typed: string;
  auto: boolean;
  onToggleAuto: () => void;
  onSkip: () => void;
  revealedIndex: number;
  total: number;
}) {
  const { color } = founder;
  return (
    <div
      className="relative flex flex-col overflow-hidden rounded-[0.5rem] border border-zinc-200 bg-white p-[1.25rem] shadow-[0_0.75rem_2rem_rgba(24,24,27,0.06)] backdrop-blur"
      style={{
        background: `
          radial-gradient(circle at top, ${color.dominant}14, transparent 70%),
          #FFFFFF
        `,
      }}
    >
      {/* Circle portrait */}
      <div className="flex flex-col items-center">
        <div
          className="relative h-[11rem] w-[11rem]"
          style={{ color: color.dominant }}
        >
          <div
            className="onboard-pulse absolute inset-[-0.75rem] rounded-full"
            style={{
              background: `radial-gradient(circle, ${color.accent}33 0%, transparent 70%)`,
            }}
          />
          <div
            className="onboard-ring relative h-full w-full overflow-hidden rounded-full border-[2px]"
            style={{ borderColor: color.dominant }}
          >
            <Image
              src={`/api/team-image/${founder.id}`}
              alt={founder.name}
              fill
              sizes="12rem"
              className="object-cover object-top"
            />
          </div>
        </div>
        <div className="onboard-display mt-[0.875rem] text-[1.75rem] leading-none text-zinc-900">
          {founder.name}
        </div>
        <div
          className="onboard-mono mt-[0.25rem] text-[0.625rem] uppercase tracking-[0.3em]"
          style={{ color: color.dominant }}
        >
          {founder.role}
        </div>
      </div>

      {/* Dialogue box */}
      <div
        className="mt-[1rem] rounded-[0.25rem] border p-[0.875rem]"
        style={{
          borderColor: `${color.dominant}33`,
          background: `${color.dominant}0A`,
        }}
      >
        <div
          className="onboard-mono mb-[0.375rem] text-[0.5625rem] uppercase tracking-[0.3em]"
          style={{ color: color.dominant }}
        >
          ▶ {founder.name} spreekt
        </div>
        <p className="onboard-caret min-h-[3.5rem] text-[0.875rem] leading-[1.55] text-zinc-800">
          {typed}
        </p>
      </div>

      {/* Progress */}
      <div className="mt-[1rem]">
        <div className="flex items-center justify-between">
          <span className="onboard-mono text-[0.625rem] uppercase tracking-[0.3em] text-zinc-500">
            Team reveal
          </span>
          <span className="onboard-mono text-[0.75rem] text-zinc-700">
            {Math.min(revealedIndex, total)}/{total}
          </span>
        </div>
        <div className="mt-[0.375rem] h-[0.25rem] overflow-hidden rounded-full bg-zinc-200">
          <div
            className="h-full transition-all duration-500"
            style={{
              width: `${Math.min(100, (revealedIndex / total) * 100)}%`,
              background: `linear-gradient(90deg, ${color.dominant}, ${color.secondary})`,
            }}
          />
        </div>
      </div>

      {/* Controls */}
      <div className="mt-[1rem] flex items-center gap-[0.5rem]">
        <button
          type="button"
          onClick={onToggleAuto}
          className="flex flex-1 items-center justify-center gap-[0.375rem] rounded-[0.25rem] border border-zinc-300 bg-white py-[0.5rem] text-[0.6875rem] uppercase tracking-[0.2em] text-zinc-700 transition hover:border-zinc-400 hover:text-zinc-900"
        >
          <Play className="h-[0.75rem] w-[0.75rem]" />
          {auto ? 'Auto' : 'Hervat'}
        </button>
        <button
          type="button"
          onClick={onSkip}
          className="flex flex-1 items-center justify-center gap-[0.375rem] rounded-[0.25rem] border border-zinc-300 bg-white py-[0.5rem] text-[0.6875rem] uppercase tracking-[0.2em] text-zinc-700 transition hover:border-zinc-400 hover:text-zinc-900"
        >
          <Forward className="h-[0.75rem] w-[0.75rem]" />
          Overslaan
        </button>
      </div>
    </div>
  );
}
