'use client';

import type { Founder } from '@/lib/onboard/team';

export function BackgroundField({ activeFounder }: { activeFounder: Founder | null }) {
  const dominant = activeFounder?.color.dominant ?? '#0B1F3A';
  const secondary = activeFounder?.color.secondary ?? '#6D28D9';
  const accent = activeFounder?.color.accent ?? '#C6A75E';

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Base gradient — light paper tones washed with active founder accents */}
      <div
        className="absolute inset-0 transition-[background] duration-1000 ease-out"
        style={{
          background: `
            radial-gradient(ellipse 80% 60% at 15% 20%, ${dominant}1A, transparent 60%),
            radial-gradient(ellipse 60% 60% at 85% 80%, ${secondary}14, transparent 60%),
            radial-gradient(ellipse 100% 80% at 50% 120%, ${accent}14, transparent 60%),
            linear-gradient(180deg, #FBFBFD 0%, #F2F3F7 100%)
          `,
        }}
      />
      {/* Vertical grid lines */}
      <svg
        aria-hidden
        className="absolute inset-0 h-full w-full opacity-[0.06]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="onboard-grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#0B1F3A" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#onboard-grid)" />
      </svg>
      {/* Scan lines */}
      <div className="onboard-scan absolute inset-0" />
      {/* Grain */}
      <div className="onboard-grain" />
      {/* Corner vignettes */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(230,232,240,0.85)_95%)]" />
    </div>
  );
}
