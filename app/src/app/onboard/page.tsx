'use client';

/**
 * /onboard — cinematic AI team reveal.
 *
 * Fortnite/Overwatch-style character picker for the two AI Co-Founders
 * (Alex / Linn) followed by a staged team intro where the chosen partner
 * introduces the 10 specialists one by one.
 *
 * Components extracted to @/components/onboard/ for reuse in the
 * unified /setup flow (Phase 2).
 */

import { useMemo, useState } from 'react';
import { FOUNDERS } from '@/lib/onboard/team';
import { BackgroundField } from '@/components/onboard/BackgroundField';
import { TopHud } from '@/components/onboard/TopHud';
import { ChoosePhase } from '@/components/onboard/ChoosePhase';
import { RevealPhase } from '@/components/onboard/RevealPhase';

const HUD_STEPS = [
  { label: 'co-founder', num: 1 },
  { label: 'team reveal', num: 2 },
  { label: 'workspace', num: 3 },
];

type Phase = 'choose' | 'reveal';

export default function OnboardPage() {
  const [phase, setPhase] = useState<Phase>('choose');
  const [founderId, setFounderId] = useState<string | null>(null);
  const [hoverSide, setHoverSide] = useState<'left' | 'right' | null>(null);

  const founder = useMemo(
    () => (founderId ? FOUNDERS.find((f) => f.id === founderId) ?? null : null),
    [founderId],
  );

  function choose(id: string) {
    setFounderId(id);
    setPhase('reveal');
    fetch('/api/admin/branding', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ selectedCoFounder: id }),
    }).catch(() => {});
  }

  function reset() {
    setFounderId(null);
    setPhase('choose');
  }

  return (
    <div className="onboard-root relative -m-[1.5rem] min-h-[calc(100vh-3.5rem)] overflow-hidden bg-[#F7F7F9] text-[#18181B]">
      <BackgroundField activeFounder={founder} />
      <TopHud
        phase={phase}
        founder={founder}
        onReset={reset}
        steps={HUD_STEPS}
        activeIndex={phase === 'choose' ? 0 : 1}
        doneIndices={phase === 'reveal' ? [0] : []}
      />
      <div className="relative z-10">
        {phase === 'choose' && (
          <ChoosePhase onChoose={choose} hoverSide={hoverSide} setHoverSide={setHoverSide} />
        )}
        {phase === 'reveal' && founder && (
          <RevealPhase founder={founder} onReset={reset} />
        )}
      </div>
    </div>
  );
}
