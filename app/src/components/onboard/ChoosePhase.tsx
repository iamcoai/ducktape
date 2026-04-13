'use client';

import { useEffect, useState } from 'react';
import { FOUNDERS } from '@/lib/onboard/team';
import { FounderCard } from './FounderCard';

export function ChoosePhase({
  onChoose,
  hoverSide,
  setHoverSide,
}: {
  onChoose: (id: string) => void;
  hoverSide: 'left' | 'right' | null;
  setHoverSide: (s: 'left' | 'right' | null) => void;
}) {
  const [alex, linn] = FOUNDERS;
  const leftDim = hoverSide === 'right';
  const rightDim = hoverSide === 'left';

  return (
    <div className="relative mx-auto max-w-[90rem] px-[2rem] pb-[1.25rem] pt-[1rem]">
      {/* Heading */}
      <div className="mb-[1rem] flex flex-col items-center text-center">
        <span className="onboard-mono mb-[0.375rem] text-[0.625rem] uppercase tracking-[0.4em] text-zinc-500">
          Stap 01 · Maak je keuze
        </span>
        <h1 className="onboard-display text-[1.75rem] leading-[1.05] text-zinc-900 md:text-[2.25rem]">
          Kies jouw{' '}
          <span className="relative inline-block">
            <span
              className="bg-gradient-to-r from-[#3BA7E0] via-[#8B5CF6] to-[#7ED957] bg-clip-text text-transparent"
              style={{ backgroundSize: '200% 100%' }}
            >
              AI Co-Founder
            </span>
          </span>
        </h1>
      </div>

      {/* Split screen */}
      <div
        className="relative grid grid-cols-1 gap-[1.5rem] md:grid-cols-2 md:gap-0"
        onMouseLeave={() => setHoverSide(null)}
      >
        {/* Diagonal divider */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-1/2 hidden -translate-x-1/2 md:block"
          style={{
            width: '0.0625rem',
            background: 'linear-gradient(180deg, transparent, rgba(24,24,27,0.18), transparent)',
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 hidden h-[3rem] w-[3rem] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-zinc-300 bg-white/95 shadow-[0_0.25rem_1rem_rgba(24,24,27,0.08)] backdrop-blur md:flex"
        >
          <span className="onboard-display text-[0.875rem] tracking-[0.1em] text-zinc-700">VS</span>
        </div>

        <FounderCard
          founder={alex}
          side="left"
          dimmed={leftDim}
          onHover={() => setHoverSide('left')}
          onChoose={() => onChoose(alex.id)}
        />
        <FounderCard
          founder={linn}
          side="right"
          dimmed={rightDim}
          onHover={() => setHoverSide('right')}
          onChoose={() => onChoose(linn.id)}
        />
      </div>

      {/* Keyboard hint */}
      <div className="onboard-mono mt-[0.75rem] flex items-center justify-center gap-[1rem] text-[0.625rem] uppercase tracking-[0.25em] text-zinc-500">
        <span className="flex items-center gap-[0.375rem]">
          <kbd className="rounded-[0.1875rem] border border-zinc-300 bg-white px-[0.4rem] py-[0.1rem] text-zinc-700">
            ←
          </kbd>
          Alex
        </span>
        <span>/</span>
        <span className="flex items-center gap-[0.375rem]">
          Linn
          <kbd className="rounded-[0.1875rem] border border-zinc-300 bg-white px-[0.4rem] py-[0.1rem] text-zinc-700">
            →
          </kbd>
        </span>
        <span className="mx-[0.5rem] text-zinc-300">·</span>
        <span className="flex items-center gap-[0.375rem]">
          <kbd className="rounded-[0.1875rem] border border-zinc-300 bg-white px-[0.4rem] py-[0.1rem] text-zinc-700">
            enter
          </kbd>
          bevestig
        </span>
      </div>

      <KeyboardControls
        onLeft={() => onChoose(alex.id)}
        onRight={() => onChoose(linn.id)}
      />
    </div>
  );
}

function KeyboardControls({
  onLeft,
  onRight,
}: {
  onLeft: () => void;
  onRight: () => void;
}) {
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft') onLeft();
      if (e.key === 'ArrowRight') onRight();
    }
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [onLeft, onRight]);
  return null;
}
