'use client';

import { useEffect, useRef } from 'react';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Check, Loader2, Clock, RefreshCw, AlertCircle } from 'lucide-react';
import { useOnboardingStore, type GenerationStep } from '@/lib/stores/onboarding-store';
import { cn } from '@/lib/utils';
import type { GenerateEvent } from '@/app/api/onboarding/generate/route';

const INITIAL_STEPS: GenerationStep[] = [
  { id: 'branding', label: 'Branding bijwerken', status: 'pending' },
  { id: 'departments', label: 'Afdelingen controleren', status: 'pending' },
  { id: 'projects', label: 'Projecten aanmaken', status: 'pending' },
  { id: 'agents', label: 'AI Assistenten aanmaken', status: 'pending' },
];

function StepIcon({ status }: { status: GenerationStep['status'] }) {
  if (status === 'done') return <Check className="h-[1rem] w-[1rem] text-green-500" />;
  if (status === 'running') return <Loader2 className="h-[1rem] w-[1rem] text-primary animate-spin" />;
  if (status === 'error') return <AlertCircle className="h-[1rem] w-[1rem] text-destructive" />;
  return <Clock className="h-[1rem] w-[1rem] text-muted-foreground" />;
}

export function StepGenerating() {
  const {
    branding,
    businessProfile,
    inputMethod,
    pages,
    generationProgress,
    generationSteps,
    generationResult,
    setStep,
    initGenerationSteps,
    setGenerationStep,
    setGenerationProgress,
    setGenerationResult,
  } = useOnboardingStore();

  const generationStarted = useRef(false);
  const hasError = generationSteps.some((s) => s.status === 'error');
  const isDone = !!generationResult;

  useEffect(() => {
    if (generationStarted.current || isDone) return;
    generationStarted.current = true;
    startGeneration();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-advance when done: to knowledge review (website) or first action (manual)
  const hasPages = pages.length > 0;
  useEffect(() => {
    if (isDone) {
      const nextStep = (inputMethod === 'manual' || !hasPages) ? 9 : 7;
      const timer = setTimeout(() => setStep(nextStep as 7 | 9), 1200);
      return () => clearTimeout(timer);
    }
  }, [isDone, setStep, inputMethod, hasPages]);

  const startGeneration = async () => {
    initGenerationSteps(INITIAL_STEPS);

    try {
      const res = await fetch('/api/onboarding/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ branding, businessProfile }),
      });

      if (!res.ok || !res.body) {
        throw new Error('Generatie mislukt');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const event: GenerateEvent = JSON.parse(line.slice(6));
            handleEvent(event);
          } catch {
            // Skip malformed events
          }
        }
      }
    } catch {
      // Mark all running/pending steps as error
      for (const step of useOnboardingStore.getState().generationSteps) {
        if (step.status === 'running' || step.status === 'pending') {
          setGenerationStep(step.id, 'error', 'Er ging iets mis');
        }
      }
    }
  };

  const handleEvent = (event: GenerateEvent) => {
    if (event.progress !== undefined) {
      setGenerationProgress(event.progress);
    }

    if (event.type === 'step_start' && event.stepId) {
      setGenerationStep(event.stepId, 'running', event.detail);
    } else if (event.type === 'step_done' && event.stepId) {
      setGenerationStep(event.stepId, 'done', event.detail);
    } else if (event.type === 'step_error' && event.stepId) {
      setGenerationStep(event.stepId, 'error', event.detail);
    } else if (event.type === 'complete' && event.result) {
      setGenerationResult(event.result);
    } else if (event.type === 'error') {
      for (const step of useOnboardingStore.getState().generationSteps) {
        if (step.status === 'running' || step.status === 'pending') {
          setGenerationStep(step.id, 'error');
        }
      }
    }
  };

  const handleRetry = () => {
    generationStarted.current = false;
    startGeneration();
  };

  const steps = generationSteps.length > 0 ? generationSteps : INITIAL_STEPS;

  return (
    <div className="flex flex-col gap-[1.5rem] py-[1rem]">
      <div className="text-center space-y-[0.25rem]">
        <h3 className="text-[1rem] font-semibold">We richten je werkruimte in...</h3>
        <p className="text-[0.875rem] text-muted-foreground">
          Even geduld, dit duurt enkele seconden.
        </p>
      </div>

      {/* Steps list */}
      <div className="space-y-[0.75rem] rounded-lg border p-[1rem]">
        {steps.map((step) => (
          <div key={step.id} className="flex items-start gap-[0.75rem]">
            <div className="mt-[0.125rem] shrink-0">
              <StepIcon status={step.status} />
            </div>
            <div className="flex-1 min-w-0">
              <p
                className={cn(
                  'text-[0.875rem]',
                  step.status === 'done' && 'text-foreground',
                  step.status === 'running' && 'text-foreground font-medium',
                  step.status === 'pending' && 'text-muted-foreground',
                  step.status === 'error' && 'text-destructive'
                )}
              >
                {step.label}
              </p>
              {step.detail && (
                <p className="text-[0.75rem] text-muted-foreground truncate">{step.detail}</p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Progress bar */}
      <div className="space-y-[0.375rem]">
        <Progress value={generationProgress} className="h-[0.5rem]" />
        <p className="text-[0.75rem] text-muted-foreground text-right">{generationProgress}%</p>
      </div>

      {/* Error retry */}
      {hasError && !isDone && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={handleRetry} className="gap-[0.375rem]">
            <RefreshCw className="h-[1rem] w-[1rem]" />
            Opnieuw proberen
          </Button>
        </div>
      )}

      {/* Success state */}
      {isDone && (
        <div className="text-center space-y-[0.25rem]">
          <p className="text-[0.875rem] font-medium text-green-600">Werkruimte ingericht!</p>
          <p className="text-[0.75rem] text-muted-foreground">Doorgaan naar documenten review...</p>
        </div>
      )}
    </div>
  );
}
