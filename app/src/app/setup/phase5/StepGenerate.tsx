'use client';

/**
 * Phase 5 Step 10 — Workspace generation with SSE progress.
 *
 * Calls the existing /api/onboarding/generate endpoint (or the new
 * generate-workspace when built). Shows step-by-step progress.
 */

import { useEffect, useState } from 'react';
import { ArrowRight, Check, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSetupStore } from '@/lib/stores/setup-store';

interface GenerationStep {
  id: string;
  label: string;
  status: 'pending' | 'running' | 'done' | 'error';
}

const GENERATION_STEPS: GenerationStep[] = [
  { id: 'branding', label: 'Branding opzetten', status: 'pending' },
  { id: 'departments', label: 'Afdelingen aanmaken', status: 'pending' },
  { id: 'intelligence', label: 'Bedrijfsprofiel opslaan', status: 'pending' },
  { id: 'knowledge', label: 'Kennisbank vullen', status: 'pending' },
  { id: 'projects', label: 'Projecten aanmaken', status: 'pending' },
  { id: 'crm', label: 'CRM inrichten', status: 'pending' },
  { id: 'agents', label: 'AI team activeren', status: 'pending' },
  { id: 'wiki', label: 'Company Wiki opbouwen', status: 'pending' },
];

export function StepGenerate({ onNext }: { onNext: () => void }) {
  const { companyIntelligence, selectedAgents, selectedCoCeo, setGenerationStatus } = useSetupStore();
  const [steps, setSteps] = useState(GENERATION_STEPS);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<'idle' | 'running' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Auto-start generation
  useEffect(() => {
    if (status !== 'idle') return;
    setStatus('running');
    setGenerationStatus('running');

    const controller = new AbortController();

    (async () => {
      try {
        // Build business profile from companyIntelligence for the existing generate API
        const identity = companyIntelligence.identity as Record<string, unknown> | undefined;
        const brand = companyIntelligence.brand as Record<string, unknown> | undefined;

        const res = await fetch('/api/onboarding/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            branding: {
              companyName: identity?.companyName ?? '',
              primaryColor: brand?.primaryColor ?? '#3BA7E0',
              secondaryColor: brand?.secondaryColor ?? '#8B5CF6',
              toneOfVoice: Array.isArray(brand?.toneOfVoice)
                ? (brand.toneOfVoice as string[]).join(', ')
                : brand?.toneOfVoice ?? '',
            },
            businessProfile: {
              naam: identity?.companyName ?? '',
              branche: identity?.branche ?? 'overig',
              subBranche: identity?.subBranche ?? '',
              diensten: identity?.coreActivity ? [{ naam: identity.coreActivity as string, beschrijving: '' }] : [],
              doelgroep: { type: 'Zakelijke klanten' },
              regio: identity?.location ?? '',
              communicatiestijl: brand?.toneOfVoice ?? 'professioneel',
              kernwaarden: identity?.coreValues ?? [],
              aantalMedewerkers: identity?.employeeCount ?? '1-5',
            },
            selectedAgentTemplateNames: selectedAgents,
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          setStatus('error');
          setGenerationStatus('error');
          setErrorMsg('Workspace generatie mislukt');
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            try {
              const event = JSON.parse(line.slice(6));

              if (event.type === 'progress') {
                setProgress(event.progress ?? 0);
              } else if (event.type === 'step_start') {
                setSteps((prev) =>
                  prev.map((s) =>
                    s.id === event.step ? { ...s, status: 'running' } : s,
                  ),
                );
              } else if (event.type === 'step_done') {
                setSteps((prev) =>
                  prev.map((s) =>
                    s.id === event.step ? { ...s, status: 'done' } : s,
                  ),
                );
              } else if (event.type === 'complete') {
                // Start wiki document synthesis in background (LLM calls, can take 2-3 min)
                setSteps((prev) =>
                  prev.map((s) => s.id === 'wiki' ? { ...s, status: 'running' } : s),
                );

                // Fire-and-forget: user can proceed while documents generate
                fetch('/api/onboarding/seed-documents', { method: 'POST' })
                  .then((res) => res.json())
                  .then((data) => {
                    console.log(`[onboarding] Wiki documents seeded: ${data.seeded} files, mode: ${data.mode}`);
                    setSteps((prev) =>
                      prev.map((s) => s.id === 'wiki' ? { ...s, status: 'done' } : s),
                    );
                  })
                  .catch((err) => {
                    console.error('[onboarding] Wiki seeding failed:', err);
                    setSteps((prev) =>
                      prev.map((s) => s.id === 'wiki' ? { ...s, status: 'error' } : s),
                    );
                  });

                // Don't wait for wiki — mark as done immediately so user can proceed
                setStatus('done');
                setGenerationStatus('done');
                setProgress(100);
                fetch('/api/onboarding/complete', { method: 'POST' }).catch(() => {});
              } else if (event.type === 'error') {
                setStatus('error');
                setGenerationStatus('error');
                setErrorMsg(event.message || 'Onbekende fout');
              }
            } catch { /* skip parse errors */ }
          }
        }

        // If stream ended without complete event
        if (useSetupStore.getState().generationStatus === 'running') {
          setStatus('done');
          setGenerationStatus('done');
          setProgress(100);
          fetch('/api/onboarding/complete', { method: 'POST' }).catch(() => {});
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setStatus('error');
          setGenerationStatus('error');
          setErrorMsg('Generatie onderbroken');
        }
      }
    })();

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="sf-card mx-auto max-w-[32rem] p-[2rem]">
      <div className="mb-[1.5rem] text-center">
        <div className="mb-[0.75rem] flex justify-center">
          <div className="flex h-[3rem] w-[3rem] items-center justify-center rounded-full bg-[var(--brand-primary-15)]">
            {status === 'done' ? (
              <Check className="h-[1.5rem] w-[1.5rem] text-emerald-500" />
            ) : (
              <Sparkles className="h-[1.5rem] w-[1.5rem] text-[var(--brand-primary)]" />
            )}
          </div>
        </div>
        <h1 className="sf-heading text-[1.5rem]">
          {status === 'done' ? 'Workspace klaar!' : 'Workspace wordt gebouwd...'}
        </h1>

        {/* Progress bar */}
        <div className="mt-[1rem] h-[0.375rem] overflow-hidden rounded-full bg-zinc-200">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${progress}%`,
              background: 'linear-gradient(90deg, var(--brand-primary), var(--brand-accent))',
            }}
          />
        </div>
        <span className="mt-[0.375rem] inline-block sf-mono text-[0.75rem] text-zinc-500">
          {Math.round(progress)}%
        </span>
      </div>

      {/* Step list */}
      <div className="space-y-[0.5rem]">
        {steps.map((step) => (
          <div
            key={step.id}
            className={`flex items-center gap-[0.75rem] rounded-[0.375rem] px-[0.75rem] py-[0.5rem] transition ${
              step.status === 'done'
                ? 'bg-emerald-50'
                : step.status === 'running'
                  ? 'bg-[var(--brand-primary-5)]'
                  : step.status === 'error'
                    ? 'bg-red-50'
                    : ''
            }`}
          >
            <div className="flex h-[1.25rem] w-[1.25rem] shrink-0 items-center justify-center">
              {step.status === 'done' && <Check className="h-[0.875rem] w-[0.875rem] text-emerald-500" />}
              {step.status === 'running' && <Loader2 className="h-[0.875rem] w-[0.875rem] animate-spin text-[var(--brand-primary)]" />}
              {step.status === 'pending' && <div className="h-[0.5rem] w-[0.5rem] rounded-full bg-zinc-300" />}
              {step.status === 'error' && <div className="h-[0.5rem] w-[0.5rem] rounded-full bg-red-500" />}
            </div>
            <span className={`text-[0.8125rem] ${step.status === 'done' ? 'text-emerald-700' : step.status === 'running' ? 'font-medium text-zinc-900' : 'text-zinc-500'}`}>
              {step.label}
            </span>
          </div>
        ))}
      </div>

      {errorMsg && (
        <div className="mt-[1rem] rounded-[0.375rem] border border-red-200 bg-red-50 px-[0.75rem] py-[0.5rem] text-[0.8125rem] text-red-700">
          {errorMsg}
        </div>
      )}

      {status === 'done' && (
        <Button className="mt-[1.5rem] w-full gap-[0.5rem]" onClick={onNext}>
          Verder
          <ArrowRight className="h-[0.875rem] w-[0.875rem]" />
        </Button>
      )}
    </div>
  );
}
