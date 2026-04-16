'use client';

/**
 * /setup — Unified Onboarding Flow (V2 — Deterministic Pipeline)
 *
 * Five-phase state machine that routes to the correct step component.
 *
 * Phase 1: Account + Provider + URL (clean forms)
 * Phase 2: Choose Co-CEO + Team Intro (cinematic)
 * Phase 3: Scrape + Review (deterministic — no per-specialist forms)
 * Phase 4: Team Selection
 * Phase 5: Workspace Generation + Wiki Synthesis + First Action
 *
 * No more per-specialist field filling. The scraper writes 12 fixed source
 * docs to /Kennisbank/Website/, then the specialists write 8 analysis docs
 * to /Wiki/Company/ using ONLY those sources. Deterministic, bounded.
 */

import { Suspense, useEffect, useState } from 'react';
import { SetupProgress } from './SetupProgress';
import { SkipStepButton } from './SkipStepButton';
import { StepAccount } from './phase1/StepAccount';
import { StepProvider } from './phase1/StepProvider';
import { StepUrl } from './phase1/StepUrl';
import { StepOnboard } from './phase2/StepOnboard';
import { StepScrape } from './phase3/StepScrape';
import { ReviewStep } from './phase3/ReviewStep';
import { StepTeamSelect } from './phase5/StepTeamSelect';
import { StepGenerate } from './phase5/StepGenerate';
import { StepFirstAction } from './phase5/StepFirstAction';
import { useSetupStore } from '@/lib/stores/setup-store';

function SetupRouter() {
  const s = useSetupStore();
  const [checked, setChecked] = useState(false);

  // Auto-reset persisted store when DB has 0 users (fresh install / account deleted)
  // This prevents stale localStorage state from showing "workspace is opgezet" after a DB wipe.
  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/check-setup')
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.needsSetup) {
          s.reset();
        }
        setChecked(true);
      })
      .catch(() => setChecked(true));
    return () => { cancelled = true; };
  }, []);

  if (!checked) {
    return (
      <div className="sf-canvas flex min-h-screen items-center justify-center">
        <div className="sf-skeleton h-[2rem] w-[12rem] rounded-full" />
      </div>
    );
  }

  // ── Phase 1 — Technical setup (no characters) ──
  if (s.step === 'account') {
    return (
      <WithProgress phase={1}>
        <StepAccount
          onNext={() => {
            s.setStep('provider');
            syncStep('phase1:provider');
          }}
        />
      </WithProgress>
    );
  }

  if (s.step === 'provider') {
    return (
      <WithProgress phase={1}>
        <StepProvider
          onNext={() => {
            s.setStep('url');
            syncStep('phase1:url');
          }}
          onSkip={() => {
            s.setStep('url');
            syncStep('phase1:url');
          }}
        />
      </WithProgress>
    );
  }

  if (s.step === 'url') {
    return (
      <WithProgress phase={1}>
        <StepUrl
          onNext={() => {
            s.setPhase(2);
            s.setStep('choose-ceo');
            syncStep('phase2:choose-ceo');
          }}
        />
      </WithProgress>
    );
  }

  // ── Phase 2 — Cinematic (uses own TopHud, no SetupProgress) ──
  if (s.step === 'choose-ceo' || s.step === 'team-intro') {
    return (
      <StepOnboard
        onComplete={() => {
          s.setPhase(3);
          s.setStep('scrape');
          syncStep('phase3:scrape');
        }}
      />
    );
  }

  // ── Phase 3 — Scrape + Review (deterministic, no per-specialist forms) ──
  if (s.step === 'scrape') {
    return (
      <WithProgress phase={3}>
        <StepScrape
          onNext={() => {
            s.setStep('review');
            syncStep('phase3:review');
          }}
        />
      </WithProgress>
    );
  }

  if (s.step === 'review') {
    return (
      <WithProgress phase={3}>
        <ReviewStep
          onNext={() => {
            s.setPhase(4);
            s.setStep('team-select');
            syncStep('phase4:team-select');
          }}
        />
      </WithProgress>
    );
  }

  // ── Legacy: old per-specialist steps redirect to review ──
  if (s.step.startsWith('specialist:') || s.step === 'validate') {
    // Auto-migrate stale persisted state to new flow
    s.setStep('review');
    return null;
  }

  // ── Phase 5 — Workspace generation ──
  if (s.step === 'team-select') {
    return (
      <WithProgress phase={5}>
        <StepTeamSelect
          onNext={() => {
            s.setStep('generate');
            syncStep('phase5:generate');
          }}
        />
      </WithProgress>
    );
  }

  if (s.step === 'generate') {
    return (
      <WithProgress phase={5}>
        <StepGenerate
          onNext={() => {
            s.setStep('first-action');
            syncStep('phase5:first-action');
          }}
        />
      </WithProgress>
    );
  }

  if (s.step === 'first-action') {
    return (
      <WithProgress phase={5}>
        <StepFirstAction />
      </WithProgress>
    );
  }

  // Fallback — start at account
  return (
    <WithProgress phase={1}>
      <StepAccount
        onNext={() => {
          s.setStep('provider');
          syncStep('phase1:provider');
        }}
      />
    </WithProgress>
  );
}

/**
 * Sync the current step to the backend for crash recovery.
 * Fire-and-forget — doesn't block navigation.
 * NOTE: Do NOT modify the store step here — it's already set by the caller
 * via s.setStep(). This function only persists to the backend.
 */
function syncStep(_step: string) {
  fetch('/api/onboarding/intelligence', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  }).catch(() => {});
}

/** Map current store step → next step (voor SkipStepButton nav) */
function getNextStep(current: string): { nextStep: string; nextPhase?: 1 | 2 | 3 | 4 | 5; stepLabel: string } | null {
  switch (current) {
    case 'account':    return { nextStep: 'provider', stepLabel: 'phase1:account' };
    case 'provider':   return { nextStep: 'url', stepLabel: 'phase1:provider' };
    case 'url':        return { nextStep: 'choose-ceo', nextPhase: 2, stepLabel: 'phase1:url' };
    case 'scrape':     return { nextStep: 'review', stepLabel: 'phase3:scrape' };
    case 'review':     return { nextStep: 'team-select', nextPhase: 4, stepLabel: 'phase3:review' };
    case 'team-select':return { nextStep: 'generate', stepLabel: 'phase4:team-select' };
    case 'generate':   return { nextStep: 'first-action', stepLabel: 'phase5:generate' };
    default:           return null;
  }
}

function WithProgress({ phase, children }: { phase: number; children: React.ReactNode }) {
  const s = useSetupStore();
  const next = getNextStep(s.step);

  return (
    <div className="sf-canvas min-h-screen">
      <div className="relative">
        <SetupProgress activePhase={phase} />
        {next && (
          <div className="absolute right-[1.5rem] top-[1.25rem]">
            <SkipStepButton
              step={next.stepLabel}
              onSkipped={() => {
                if (next.nextPhase) s.setPhase(next.nextPhase);
                s.setStep(next.nextStep as typeof s.step);
              }}
            />
          </div>
        )}
      </div>
      <div className="mx-auto max-w-[64rem] px-[1.5rem] py-[1rem]">
        {children}
      </div>
    </div>
  );
}

export default function SetupPage() {
  return (
    <Suspense fallback={<div className="sf-canvas flex min-h-screen items-center justify-center"><div className="sf-skeleton h-[2rem] w-[12rem] rounded-full" /></div>}>
      <SetupRouter />
    </Suspense>
  );
}
