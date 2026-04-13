'use client';

/**
 * /setup — Unified Onboarding Flow
 *
 * Five-phase state machine that routes to the correct step component
 * based on the unified setup store (zustand + localStorage persist).
 *
 * Phase 1: Account + Provider + URL (clean forms, no characters)
 * Phase 2: Choose Co-CEO + Team Intro (cinematic, uses own TopHud)
 * Phase 3: Scrape + Specialist Analysis (8 characters sequentially)
 * Phase 4: Validation Dashboard ("X% compleet")
 * Phase 5: Workspace Generation + First Action
 *
 * Spec: docs/superpowers/specs/2026-04-13-unified-onboarding-design.md
 */

import { Suspense } from 'react';
import { SetupProgress } from './SetupProgress';
import { StepAccount } from './phase1/StepAccount';
import { StepProvider } from './phase1/StepProvider';
import { StepUrl } from './phase1/StepUrl';
import { StepOnboard } from './phase2/StepOnboard';
import { StepScrape } from './phase3/StepScrape';
import { SpecialistStep } from './phase3/SpecialistStep';
import { ValidationDashboard } from './phase4/ValidationDashboard';
import { StepTeamSelect } from './phase5/StepTeamSelect';
import { StepGenerate } from './phase5/StepGenerate';
import { StepFirstAction } from './phase5/StepFirstAction';
import { useSetupStore, SPECIALIST_ORDER, type SpecialistId } from '@/lib/stores/setup-store';
import { getSpecialistConfig } from '@/lib/onboarding/specialist-prompts';

function SetupRouter() {
  const s = useSetupStore();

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

  // ── Phase 3 — Specialist analysis ──
  if (s.step === 'scrape') {
    return (
      <WithProgress phase={3}>
        <StepScrape
          onNext={() => {
            const firstSpecialist = s.selectedCoCeo ?? 'alex';
            s.setStep(`specialist:${firstSpecialist}` as `specialist:${SpecialistId}`);
            s.setCurrentSpecialist(firstSpecialist as SpecialistId);
            syncStep(`phase3:specialist:${firstSpecialist}`);
          }}
        />
      </WithProgress>
    );
  }

  if (s.step.startsWith('specialist:')) {
    const charId = s.step.replace('specialist:', '') as SpecialistId;

    // For the identity section, use selected Co-CEO
    const resolvedId = charId === 'alex' && s.selectedCoCeo === 'linn' ? 'linn' : charId;
    const config = getSpecialistConfig(resolvedId);
    if (!config) {
      // Unknown specialist — skip to next or validate
      const next = s.getNextSpecialist();
      if (next) {
        s.setStep(`specialist:${next}`);
        s.setCurrentSpecialist(next);
      } else {
        s.setPhase(4);
        s.setStep('validate');
      }
      return null;
    }

    return (
      <WithProgress phase={3}>
        <SpecialistStep
          key={charId}
          config={config}
          onComplete={(result) => {
            s.completeSpecialist(charId, result);
            // Calculate next INLINE — don't rely on store.get() which may not have the update yet
            const doneSet = new Set([...s.specialistCompleted, ...s.specialistSkipped, charId]);
            const next = SPECIALIST_ORDER.find((id) => !doneSet.has(id)) ?? null;
            if (next) {
              s.setStep(`specialist:${next}`);
              s.setCurrentSpecialist(next);
              syncStep(`phase3:specialist:${next}`);
            } else {
              s.setPhase(4);
              s.setStep('validate');
              syncStep('phase4:validate');
            }
          }}
          onSkip={() => {
            s.skipSpecialist(charId);
            const doneSet = new Set([...s.specialistCompleted, ...s.specialistSkipped, charId]);
            const next = SPECIALIST_ORDER.find((id) => !doneSet.has(id)) ?? null;
            if (next) {
              s.setStep(`specialist:${next}`);
              s.setCurrentSpecialist(next);
              syncStep(`phase3:specialist:${next}`);
            } else {
              s.setPhase(4);
              s.setStep('validate');
              syncStep('phase4:validate');
            }
          }}
        />
      </WithProgress>
    );
  }

  // ── Phase 4 — Validation ──
  if (s.step === 'validate') {
    return (
      <WithProgress phase={4}>
        <ValidationDashboard
          onNext={() => {
            s.setPhase(5);
            s.setStep('team-select');
            syncStep('phase5:team-select');
          }}
        />
      </WithProgress>
    );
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

function WithProgress({ phase, children }: { phase: number; children: React.ReactNode }) {
  return (
    <div className="sf-canvas min-h-screen">
      <SetupProgress activePhase={phase} />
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
