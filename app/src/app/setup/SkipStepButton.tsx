'use client';

/**
 * SkipStepButton — universele skip-knop voor de onboarding-fases.
 *
 * De gebruiker kan elke fase overslaan. De keuze wordt getrackt in
 * User.skippedOnboardingSteps zodat later (Co-CEO Overlay, toekomstige feature)
 * deze stappen opnieuw aangeboden kunnen worden.
 *
 * Gebruik per fase:
 *   <SkipStepButton step="phase1:provider" onSkipped={() => setStep('url')} />
 */

import { useState } from 'react';
import { SkipForward } from 'lucide-react';

interface Props {
  step: string;
  /** Called AFTER the skip has been persisted server-side. Navigatie gebeurt hier. */
  onSkipped: () => void;
  label?: string;
  className?: string;
}

export function SkipStepButton({ step, onSkipped, label = 'Overslaan', className = '' }: Props) {
  const [busy, setBusy] = useState(false);

  async function handleSkip() {
    if (busy) return;
    setBusy(true);
    try {
      await fetch('/api/onboarding/skip-step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step, reason: 'user-skip' }),
      }).catch(() => {
        /* best-effort — navigatie gaat door ook bij server fail */
      });
    } finally {
      setBusy(false);
      onSkipped();
    }
  }

  return (
    <button
      type="button"
      onClick={handleSkip}
      disabled={busy}
      className={`inline-flex items-center gap-[0.375rem] rounded-full border border-zinc-200 bg-white px-[0.875rem] py-[0.375rem] text-[0.75rem] font-medium text-zinc-600 transition hover:border-zinc-300 hover:text-zinc-900 disabled:opacity-50 ${className}`}
      aria-label={`${label} (deze stap wordt later opnieuw aangeboden)`}
    >
      <SkipForward className="h-[0.75rem] w-[0.75rem]" />
      <span>{busy ? 'Bezig…' : label}</span>
    </button>
  );
}
