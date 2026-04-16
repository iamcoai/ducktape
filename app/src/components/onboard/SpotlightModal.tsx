'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import type { Founder, Specialist } from '@/lib/onboard/team';

export function SpotlightModal({
  spec,
  founder,
  onClose,
}: {
  spec: Specialist;
  founder: Founder;
  onClose: () => void;
}) {
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [onClose]);

  const { color } = spec;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] flex items-center justify-center p-[2rem]"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-zinc-900/35 backdrop-blur-[3px]" />
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-[61] grid max-h-[90vh] w-full max-w-[58rem] grid-cols-1 overflow-hidden rounded-[0.5rem] border bg-white shadow-[0_2.5rem_5rem_rgba(24,24,27,0.25)] md:grid-cols-[1.1fr_1fr]"
        style={{
          borderColor: `${color.dominant}55`,
          background: `
            radial-gradient(ellipse at top left, ${color.dominant}1A, transparent 60%),
            radial-gradient(ellipse at bottom right, ${color.secondary}14, transparent 70%),
            #FFFFFF
          `,
        }}
      >
        {/* Image column */}
        <div className="relative aspect-square md:aspect-auto">
          <Image
            src={`/api/team-image/${spec.id}`}
            alt={spec.name}
            fill
            sizes="(max-width: 768px) 100vw, 30rem"
            className="object-cover object-top"
          />
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(180deg, transparent 40%, ${color.dominant}CC 90%)`,
            }}
          />
          {/* Corner frames */}
          <div className="absolute left-[1rem] top-[1rem] h-[1.5rem] w-[1.5rem] border-l-2 border-t-2" style={{ borderColor: color.accent }} />
          <div className="absolute right-[1rem] top-[1rem] h-[1.5rem] w-[1.5rem] border-r-2 border-t-2" style={{ borderColor: color.accent }} />
          <div className="absolute left-[1rem] bottom-[1rem] h-[1.5rem] w-[1.5rem] border-b-2 border-l-2" style={{ borderColor: color.accent }} />
          <div className="absolute right-[1rem] bottom-[1rem] h-[1.5rem] w-[1.5rem] border-b-2 border-r-2" style={{ borderColor: color.accent }} />
          <div className="absolute inset-x-0 bottom-0 p-[1.25rem] text-white">
            <div
              className="onboard-mono text-[0.625rem] uppercase tracking-[0.3em]"
              style={{ color: color.accent }}
            >
              {spec.role} · {spec.experience}
            </div>
            <div className="onboard-display mt-[0.125rem] text-[2.25rem] leading-none">
              {spec.name}
            </div>
            <div className="text-[0.875rem] italic text-white/80">&ldquo;{spec.title}&rdquo;</div>
          </div>
        </div>

        {/* Bio column */}
        <div className="flex flex-col justify-between bg-white p-[1.5rem]">
          <div className="space-y-[1.25rem] overflow-y-auto pr-[0.25rem]">
            <div>
              <div
                className="onboard-mono text-[0.625rem] uppercase tracking-[0.3em]"
                style={{ color: color.dominant }}
              >
                Tagline
              </div>
              <p className="mt-[0.25rem] text-[1rem] font-medium text-zinc-900">{spec.tagline}</p>
            </div>

            <div>
              <div
                className="onboard-mono text-[0.625rem] uppercase tracking-[0.3em]"
                style={{ color: color.dominant }}
              >
                Persoonlijkheid
              </div>
              <p className="mt-[0.25rem] text-[0.875rem] leading-[1.55] text-zinc-700">
                {spec.personality}
              </p>
            </div>

            <div>
              <div
                className="onboard-mono text-[0.625rem] uppercase tracking-[0.3em]"
                style={{ color: color.dominant }}
              >
                Signature moves
              </div>
              <div className="mt-[0.375rem] flex flex-wrap gap-[0.375rem]">
                {spec.signatureMoves.map((move) => (
                  <span
                    key={move}
                    className="rounded-[0.1875rem] border px-[0.5rem] py-[0.25rem] text-[0.6875rem]"
                    style={{
                      borderColor: `${color.dominant}33`,
                      color: color.dominant,
                      background: `${color.dominant}0D`,
                    }}
                  >
                    {move}
                  </span>
                ))}
              </div>
            </div>

            <div
              className="rounded-[0.25rem] border p-[0.75rem] text-[0.8125rem] italic text-zinc-800"
              style={{
                borderColor: `${color.dominant}22`,
                background: `${color.dominant}0A`,
              }}
            >
              <span
                className="onboard-mono not-italic mr-[0.375rem] text-[0.625rem] uppercase tracking-[0.3em]"
                style={{ color: color.dominant }}
              >
                {founder.name} zegt:
              </span>
              {spec.intro}
            </div>
          </div>

          <div className="mt-[1.25rem] flex items-center justify-between gap-[0.5rem]">
            <span className="onboard-mono text-[0.625rem] uppercase tracking-[0.25em] text-zinc-400">
              esc · sluiten
            </span>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-[0.375rem] rounded-[0.25rem] border px-[1rem] py-[0.5rem] text-[0.75rem] uppercase tracking-[0.2em] text-white transition hover:brightness-110"
              style={{
                borderColor: color.dominant,
                background: `linear-gradient(90deg, ${color.dominant} 0%, ${color.secondary} 100%)`,
              }}
            >
              Chat met {spec.name}
              <ArrowRight className="h-[0.8125rem] w-[0.8125rem]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
