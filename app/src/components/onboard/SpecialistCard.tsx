'use client';

import Image from 'next/image';
import { Check, ChevronRight, Loader2 } from 'lucide-react';
import type { Specialist } from '@/lib/onboard/team';

export type SpecialistStatus = 'waiting' | 'analyzing' | 'completed' | 'skipped';

export function SpecialistCard({
  spec,
  index,
  revealed,
  active,
  onClick,
  status,
  completeness,
}: {
  spec: Specialist;
  index: number;
  revealed: boolean;
  active: boolean;
  onClick: () => void;
  status?: SpecialistStatus;
  completeness?: number;
}) {
  const { color } = spec;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative aspect-[3/4] overflow-hidden rounded-[0.375rem] border text-left transition-all duration-500"
      style={{
        borderColor: active ? color.dominant : '#E4E4E7',
        background: revealed ? '#FFFFFF' : '#F4F4F5',
        opacity: revealed ? 1 : 0.4,
        transform: revealed ? 'translateY(0)' : 'translateY(0.5rem)',
        transitionDelay: `${Math.max(0, (index - 5) * 20)}ms`,
        boxShadow: active
          ? `0 0 0 1px ${color.dominant}, 0 0.5rem 1.5rem ${color.dominant}33`
          : '0 0.25rem 0.75rem rgba(24,24,27,0.05)',
      }}
    >
      {/* Image */}
      <div className="absolute inset-0">
        {revealed && (
          <>
            <div className="relative h-full w-full">
              <Image
                src={`/api/team-image/${spec.id}`}
                alt={spec.name}
                fill
                sizes="(max-width:768px) 50vw, 20vw"
                className="object-cover object-top transition-transform duration-700 group-hover:scale-[1.05]"
              />
            </div>
            <div
              className="absolute inset-0 transition"
              style={{
                background: `linear-gradient(180deg, transparent 40%, ${color.dominant}DD 100%)`,
              }}
            />
            <div
              className="pointer-events-none absolute inset-0 opacity-0 transition group-hover:opacity-100"
              style={{
                background: `radial-gradient(circle at 60% 30%, ${color.accent}33 0%, transparent 60%)`,
              }}
            />
          </>
        )}
      </div>

      {/* Corner tag */}
      <div
        className="absolute left-[0.5rem] top-[0.5rem] flex items-center gap-[0.25rem] rounded-[0.125rem] border px-[0.3125rem] py-[0.1875rem] backdrop-blur"
        style={{
          borderColor: revealed ? color.accent : '#E4E4E7',
          background: 'rgba(255,255,255,0.88)',
          color: revealed ? color.dominant : '#A1A1AA',
        }}
      >
        <span className="onboard-mono text-[0.5625rem] uppercase tracking-[0.2em]">
          #{(index + 1).toString().padStart(2, '0')}
        </span>
      </div>

      {/* Status indicator (for Phase 3 analysis tracking) */}
      {status && revealed && (
        <div className="absolute right-[0.5rem] top-[0.5rem]">
          {status === 'analyzing' && (
            <div
              className="flex h-[1.5rem] w-[1.5rem] items-center justify-center rounded-full"
              style={{ background: color.dominant }}
            >
              <Loader2 className="h-[0.75rem] w-[0.75rem] animate-spin text-white" />
            </div>
          )}
          {status === 'completed' && (
            <div className="flex h-[1.5rem] w-[1.5rem] items-center justify-center rounded-full bg-emerald-500">
              <Check className="h-[0.75rem] w-[0.75rem] text-white" />
            </div>
          )}
          {status === 'skipped' && (
            <div className="flex h-[1.5rem] w-[1.5rem] items-center justify-center rounded-full bg-zinc-400">
              <span className="text-[0.5rem] font-bold text-white">—</span>
            </div>
          )}
        </div>
      )}

      {/* Active pulse (original behavior for reveal phase) */}
      {active && !status && (
        <div
          className="onboard-pulse absolute right-[0.5rem] top-[0.5rem] h-[0.625rem] w-[0.625rem] rounded-full"
          style={{ background: color.accent, boxShadow: `0 0 0.75rem ${color.accent}` }}
        />
      )}

      {/* Name plate */}
      <div className="absolute inset-x-0 bottom-0 p-[0.75rem] text-white">
        <div
          className="onboard-mono text-[0.5625rem] uppercase tracking-[0.3em]"
          style={{ color: revealed ? color.accent : '#A1A1AA' }}
        >
          {spec.role}
        </div>
        <div
          className="onboard-display text-[1.125rem] leading-tight"
          style={{ opacity: revealed ? 1 : 0.35, color: revealed ? '#fff' : '#52525B' }}
        >
          {revealed ? spec.name : '—'}
        </div>
        <div
          className="mt-[0.125rem] truncate text-[0.6875rem] italic text-white/85"
          style={{ opacity: revealed ? 1 : 0 }}
        >
          {status === 'completed' && completeness !== undefined
            ? `${Math.round(completeness * 100)}% compleet`
            : status === 'skipped'
              ? 'Overgeslagen'
              : spec.tagline}
        </div>
      </div>

      {/* Chevron on hover */}
      {revealed && (
        <div
          className="absolute right-[0.5rem] bottom-[0.5rem] translate-x-[0.4rem] opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100"
          style={{ color: color.accent }}
        >
          <ChevronRight className="h-[1rem] w-[1rem]" />
        </div>
      )}
    </button>
  );
}
