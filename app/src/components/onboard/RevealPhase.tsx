'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { ArrowRight, RotateCcw, Users } from 'lucide-react';
import { SPECIALISTS, type Founder } from '@/lib/onboard/team';
import { PartnerCard } from './PartnerCard';
import { SpecialistCard } from './SpecialistCard';
import { SpotlightModal } from './SpotlightModal';

export function RevealPhase({
  founder,
  onReset,
  onComplete,
}: {
  founder: Founder;
  onReset: () => void;
  onComplete?: () => void;
}) {
  const [revealedIndex, setRevealedIndex] = useState(0);
  const [spotlight, setSpotlight] = useState<(typeof SPECIALISTS)[number] | null>(null);
  const [autoPlaying, setAutoPlaying] = useState(true);
  const [typedLine, setTypedLine] = useState('');
  const typingRef = useRef<NodeJS.Timeout | null>(null);

  const currentLine = useMemo(() => {
    if (revealedIndex === 0) return founder.intro;
    const spec = SPECIALISTS[revealedIndex - 1];
    return spec ? `${spec.name} — ${spec.intro}` : '';
  }, [revealedIndex, founder.intro]);

  const TYPING_MS_PER_CHAR = 45;
  const READ_PAUSE_MS = 2200;

  // Typewriter
  useEffect(() => {
    if (typingRef.current) clearInterval(typingRef.current);
    setTypedLine('');
    if (!currentLine) return;
    let i = 0;
    typingRef.current = setInterval(() => {
      i += 1;
      setTypedLine(currentLine.slice(0, i));
      if (i >= currentLine.length) {
        if (typingRef.current) clearInterval(typingRef.current);
      }
    }, TYPING_MS_PER_CHAR);
    return () => {
      if (typingRef.current) clearInterval(typingRef.current);
    };
  }, [currentLine]);

  // Auto-advance — wait for typewriter + read pause
  useEffect(() => {
    if (!autoPlaying) return;
    if (revealedIndex > SPECIALISTS.length) return;
    const typingMs = currentLine.length * TYPING_MS_PER_CHAR;
    const delay = typingMs + READ_PAUSE_MS;
    const id = setTimeout(() => {
      setRevealedIndex((i) => Math.min(i + 1, SPECIALISTS.length));
    }, delay);
    return () => clearTimeout(id);
  }, [revealedIndex, autoPlaying, currentLine]);

  const allRevealed = revealedIndex >= SPECIALISTS.length;

  return (
    <div className="relative mx-auto max-w-[92rem] px-[2rem] pb-[3rem] pt-[2rem]">
      <div className="grid grid-cols-1 gap-[1.5rem] lg:grid-cols-[22rem_1fr]">
        {/* Left: chosen partner */}
        <PartnerCard
          founder={founder}
          typed={typedLine}
          auto={autoPlaying}
          onToggleAuto={() => setAutoPlaying((a) => !a)}
          onSkip={() => {
            setAutoPlaying(false);
            setRevealedIndex(SPECIALISTS.length);
          }}
          revealedIndex={revealedIndex}
          total={SPECIALISTS.length}
        />

        {/* Right: team grid */}
        <div className="flex min-h-[40rem] flex-col">
          <div className="mb-[1rem] flex items-baseline justify-between">
            <div>
              <span className="onboard-mono text-[0.6875rem] uppercase tracking-[0.4em] text-zinc-500">
                Stap 02 · Jouw AI team
              </span>
              <h2 className="onboard-display mt-[0.25rem] text-[1.625rem] leading-none text-zinc-900 md:text-[2rem]">
                Het team dat {founder.name} voor je aanstuurt
              </h2>
            </div>
            <div className="onboard-mono text-[0.75rem] text-zinc-500">
              {Math.min(revealedIndex, SPECIALISTS.length)} / {SPECIALISTS.length}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-[0.875rem] md:grid-cols-3 xl:grid-cols-4">
            {SPECIALISTS.map((spec, idx) => (
              <SpecialistCard
                key={spec.id}
                spec={spec}
                index={idx}
                revealed={revealedIndex > idx}
                active={revealedIndex === idx + 1}
                onClick={() => setSpotlight(spec)}
              />
            ))}
          </div>

          {/* Bottom actions */}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-[1rem] pt-[1.75rem]">
            <div className="flex items-center gap-[0.625rem]">
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-[0.375rem] rounded-[0.25rem] border border-zinc-300 bg-white px-[0.875rem] py-[0.5rem] text-[0.75rem] uppercase tracking-[0.2em] text-zinc-600 transition hover:border-zinc-400 hover:text-zinc-900"
              >
                <RotateCcw className="h-[0.8125rem] w-[0.8125rem]" />
                Andere Co-Founder
              </button>
            </div>

            <button
              type="button"
              disabled={!allRevealed}
              onClick={() => onComplete?.()}
              className="group flex items-center gap-[0.625rem] rounded-[0.25rem] border px-[1.125rem] py-[0.75rem] text-[0.8125rem] uppercase tracking-[0.2em] text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              style={{
                borderColor: founder.color.dominant,
                background: `linear-gradient(90deg, ${founder.color.dominant} 0%, ${founder.color.secondary} 100%)`,
              }}
            >
              <Users className="h-[0.9375rem] w-[0.9375rem]" />
              {allRevealed ? 'Start met je AI team' : 'Team wordt voorgesteld…'}
              <ArrowRight className="h-[0.9375rem] w-[0.9375rem] transition group-enabled:group-hover:translate-x-[0.25rem]" />
            </button>
          </div>
        </div>
      </div>

      {spotlight && (
        <SpotlightModal spec={spotlight} onClose={() => setSpotlight(null)} founder={founder} />
      )}
    </div>
  );
}
