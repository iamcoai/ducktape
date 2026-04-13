'use client';

/**
 * Phase 2 wrapper — imports the decomposed /onboard components
 * (ChoosePhase + RevealPhase) and wires them to the unified setup store.
 *
 * The cinematic CEO choice + team reveal happen here, then transitions
 * to Phase 3 (scrape + specialist analysis).
 */

import { useMemo, useState } from 'react';
import { FOUNDERS } from '@/lib/onboard/team';
import { BackgroundField } from '@/components/onboard/BackgroundField';
import { TopHud } from '@/components/onboard/TopHud';
import { ChoosePhase } from '@/components/onboard/ChoosePhase';
import { RevealPhase } from '@/components/onboard/RevealPhase';
import { useSetupStore } from '@/lib/stores/setup-store';

const SETUP_HUD_STEPS = [
  { label: 'setup', num: 1 },
  { label: 'co-founder', num: 2 },
  { label: 'team', num: 3 },
  { label: 'bedrijf', num: 4 },
  { label: 'workspace', num: 5 },
];

export function StepOnboard({ onComplete }: { onComplete: () => void }) {
  const { selectedCoCeo, setSelectedCoCeo, setTeamIntroCompleted } = useSetupStore();
  const [hoverSide, setHoverSide] = useState<'left' | 'right' | null>(null);

  const founder = useMemo(
    () => (selectedCoCeo ? FOUNDERS.find((f) => f.id === selectedCoCeo) ?? null : null),
    [selectedCoCeo],
  );

  function choose(id: string) {
    setSelectedCoCeo(id as 'alex' | 'linn');
    // Persist Co-CEO choice to BrandConfig
    fetch('/api/admin/branding', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ selectedCoFounder: id }),
    }).catch(() => {});
  }

  function handleRevealComplete() {
    setTeamIntroCompleted();
    onComplete();
  }

  function handleReset() {
    // Use type assertion since store expects non-null in setter
    // but reset needs to clear
    useSetupStore.setState({ selectedCoCeo: null });
  }

  return (
    <div className="onboard-root relative -m-[1.5rem] min-h-[calc(100vh-3.5rem)] overflow-hidden bg-[#F7F7F9] text-[#18181B]">
      <BackgroundField activeFounder={founder} />
      <TopHud
        phase={selectedCoCeo ? 'reveal' : 'choose'}
        founder={founder}
        onReset={handleReset}
        steps={SETUP_HUD_STEPS}
        activeIndex={selectedCoCeo ? 2 : 1}
        doneIndices={selectedCoCeo ? [0, 1] : [0]}
      />
      <div className="relative z-10">
        {!selectedCoCeo && (
          <ChoosePhase onChoose={choose} hoverSide={hoverSide} setHoverSide={setHoverSide} />
        )}
        {selectedCoCeo && founder && (
          <RevealPhase
            founder={founder}
            onReset={handleReset}
            onComplete={handleRevealComplete}
          />
        )}
      </div>
    </div>
  );
}
