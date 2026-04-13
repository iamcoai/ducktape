'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Check, Loader2, Clock, RefreshCw, AlertCircle, Bot, BrainCircuit, ShieldCheck, ShieldX } from 'lucide-react';
import { useOnboardingStore, type GenerationStep } from '@/lib/stores/onboarding-store';
import { cn } from '@/lib/utils';
import type { GenerateEvent } from '@/app/api/onboarding/generate/route';
import { buildOnboardingAgentPlan } from '@/lib/onboarding-agent-plan';
import { getClawAgentPreset } from '@/lib/claw-agent-presets';

const INITIAL_STEPS: GenerationStep[] = [
  { id: 'branding', label: 'Branding bijwerken', status: 'pending' },
  { id: 'departments', label: 'Afdelingen controleren', status: 'pending' },
  { id: 'knowledge', label: 'Kennisbank vullen', status: 'pending' },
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
  const router = useRouter();
  const {
    branding,
    businessProfile,
    inputMethod,
    pages,
    generationProgress,
    generationSteps,
    generationResult,
    selectedOnboardingAgents,
    setStep,
    initGenerationSteps,
    setGenerationStep,
    setGenerationProgress,
    setGenerationResult,
    setSelectedOnboardingAgents,
    toggleOnboardingAgent,
    close,
  } = useOnboardingStore();

  const generationStarted = useRef(false);
  const hasError = generationSteps.some((s) => s.status === 'error');
  const isDone = !!generationResult;
  const plannedAgents = businessProfile ? buildOnboardingAgentPlan(businessProfile, branding) : [];
  const enabledAgentCount = (selectedOnboardingAgents.length > 0 ? selectedOnboardingAgents : plannedAgents.map((agent) => ({
    templateName: agent.templateName,
    enabled: true,
  }))).filter((agent) => agent.enabled).length;

  useEffect(() => {
    if (plannedAgents.length === 0) return;
    if (selectedOnboardingAgents.length > 0) return;
    setSelectedOnboardingAgents(
      plannedAgents.map((agent) => ({
        templateName: agent.templateName,
        enabled: true,
      }))
    );
  }, [plannedAgents, selectedOnboardingAgents.length, setSelectedOnboardingAgents]);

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
        body: JSON.stringify({
          branding,
          businessProfile,
          selectedAgentTemplateNames: selectedOnboardingAgents
            .filter((agent) => agent.enabled)
            .map((agent) => agent.templateName),
        }),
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

  const handleStart = () => {
    if (generationStarted.current || isDone || enabledAgentCount === 0) return;
    generationStarted.current = true;
    startGeneration();
  };

  const handleManageAgents = () => {
    close();
    router.push('/agents');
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

      {!generationStarted.current && !isDone && plannedAgents.length > 0 && (
        <div className="space-y-[0.75rem] rounded-lg border p-[1rem]">
          <div className="flex items-start justify-between gap-[1rem]">
            <div className="space-y-[0.25rem]">
              <p className="text-[0.875rem] font-medium">Voorgestelde agents</p>
              <p className="text-[0.75rem] text-muted-foreground">
                Kies welke agents direct worden aangemaakt. Ze landen daarna in `/agents` en blijven daar volledig bewerkbaar.
              </p>
            </div>
            <Badge variant="secondary" className="shrink-0">
              {enabledAgentCount} geselecteerd
            </Badge>
          </div>

          <div className="grid gap-[0.75rem] md:grid-cols-2">
            {plannedAgents.map((agent) => {
              const isEnabled = selectedOnboardingAgents.find((entry) => entry.templateName === agent.templateName)?.enabled ?? true;
              const preset = getClawAgentPreset(agent.presetType);
              return (
                <div key={agent.templateName} className="rounded-lg border p-[0.875rem] space-y-[0.625rem]">
                  <div className="flex items-start justify-between gap-[0.75rem]">
                    <div className="space-y-[0.25rem] min-w-0">
                      <div className="flex items-center gap-[0.375rem]">
                        <Bot className="h-[0.875rem] w-[0.875rem] text-primary" />
                        <p className="text-[0.875rem] font-semibold truncate">{agent.name}</p>
                      </div>
                      <div className="flex flex-wrap gap-[0.375rem]">
                        <Badge variant="outline" className="text-[0.625rem]">{agent.sourceLabel}</Badge>
                        <Badge variant="outline" className="text-[0.625rem]">{agent.presetLabel}</Badge>
                      </div>
                    </div>
                    <Switch
                      checked={isEnabled}
                      onCheckedChange={(checked) => toggleOnboardingAgent(agent.templateName, checked)}
                      aria-label={`Schakel ${agent.name} ${isEnabled ? 'uit' : 'in'}`}
                    />
                  </div>

                  <p className="text-[0.8125rem] text-muted-foreground">{agent.description}</p>

                  <div className="space-y-[0.25rem]">
                    <p className="text-[0.75rem] font-medium flex items-center gap-[0.25rem]">
                      <BrainCircuit className="h-[0.75rem] w-[0.75rem]" />
                      Waarom deze agent
                    </p>
                    <p className="text-[0.75rem] text-muted-foreground">{agent.reason}</p>
                  </div>

                  <div className="space-y-[0.25rem]">
                    <p className="text-[0.75rem] font-medium">Knowledge-bronnen</p>
                    <div className="flex flex-wrap gap-[0.25rem]">
                      {agent.knowledgeDocs.map((doc) => (
                        <Badge key={doc} variant="secondary" className="text-[0.625rem]">
                          {doc}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-[0.625rem]">
                    <div className="space-y-[0.25rem]">
                      <p className="text-[0.75rem] font-medium flex items-center gap-[0.25rem]">
                        <ShieldCheck className="h-[0.75rem] w-[0.75rem] text-emerald-600" />
                        Wel toegestaan
                      </p>
                      <div className="space-y-[0.125rem]">
                        {preset.allowedSummary.map((line) => (
                          <p key={line} className="text-[0.75rem] text-muted-foreground">
                            {line}
                          </p>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-[0.25rem]">
                      <p className="text-[0.75rem] font-medium flex items-center gap-[0.25rem]">
                        <ShieldX className="h-[0.75rem] w-[0.75rem] text-amber-600" />
                        Niet toegestaan
                      </p>
                      <div className="space-y-[0.125rem]">
                        {preset.blockedSummary.map((line) => (
                          <p key={line} className="text-[0.75rem] text-muted-foreground">
                            {line}
                          </p>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-between gap-[0.75rem]">
            <Button variant="outline" onClick={handleManageAgents}>
              Beheer in /agents
            </Button>
            <Button onClick={handleStart} disabled={enabledAgentCount === 0}>
              Werkruimte genereren
            </Button>
          </div>
        </div>
      )}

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
