'use client';

/**
 * Phase 5 Step 9 — AI Team samenstellen.
 *
 * Shows which agents will be created based on CompanyIntelligence + branch templates.
 * Agents that analyzed in Phase 3 are default-on.
 */

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { ArrowRight, Check, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSetupStore } from '@/lib/stores/setup-store';
import { SPECIALISTS, FOUNDERS } from '@/lib/onboard/team';

export function StepTeamSelect({ onNext }: { onNext: () => void }) {
  const { specialistCompleted, selectedCoCeo, setSelectedAgents } = useSetupStore();

  // All available agents (the 8 specialists + Co-CEO)
  const allAgents = useMemo(() => {
    const ceo = FOUNDERS.find((f) => f.id === (selectedCoCeo ?? 'alex'));
    const agents = [
      ...(ceo ? [{ id: ceo.id, name: ceo.name, role: ceo.role, image: ceo.image, color: ceo.color }] : []),
      ...SPECIALISTS.map((s) => ({ id: s.id, name: s.name, role: s.role, image: s.image, color: s.color })),
    ];
    return agents;
  }, [selectedCoCeo]);

  // Default: all specialists who completed analysis are enabled
  const [enabledIds, setEnabledIds] = useState<Set<string>>(() => {
    const set = new Set<string>();
    // Co-CEO always on
    set.add(selectedCoCeo ?? 'alex');
    // Completed specialists default on
    specialistCompleted.forEach((id) => set.add(id));
    // A few universal ones always on
    set.add('lisa');
    set.add('max');
    set.add('mark');
    return set;
  });

  function toggle(id: string) {
    setEnabledIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleNext() {
    setSelectedAgents([...enabledIds]);
    onNext();
  }

  return (
    <div className="mx-auto max-w-[48rem]">
      <div className="mb-[1.5rem] text-center">
        <div className="mb-[0.75rem] flex justify-center">
          <div className="flex h-[3rem] w-[3rem] items-center justify-center rounded-full bg-[var(--brand-primary-15)]">
            <Users className="h-[1.5rem] w-[1.5rem] text-[var(--brand-primary)]" />
          </div>
        </div>
        <h1 className="sf-heading text-[1.5rem]">Je AI team samenstellen</h1>
        <p className="mt-[0.25rem] text-[0.875rem] text-zinc-500">
          Op basis van je bedrijfsanalyse raden we deze teamleden aan. Je kunt ze aan/uitzetten.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-[0.75rem] sm:grid-cols-3 md:grid-cols-4">
        {allAgents.map((agent) => {
          const enabled = enabledIds.has(agent.id);
          const didAnalysis = specialistCompleted.includes(agent.id as never);

          return (
            <button
              key={agent.id}
              type="button"
              onClick={() => toggle(agent.id)}
              className={`sf-card relative overflow-hidden p-[0.75rem] text-left transition ${
                enabled ? '' : 'opacity-50 grayscale'
              }`}
              style={{
                borderTopColor: enabled ? agent.color.dominant : '#E4E4E7',
              }}
            >
              {/* Toggle indicator */}
              <div
                className={`absolute right-[0.5rem] top-[0.5rem] flex h-[1.25rem] w-[1.25rem] items-center justify-center rounded-full ${
                  enabled ? 'bg-emerald-500' : 'border border-zinc-300'
                }`}
              >
                {enabled && <Check className="h-[0.625rem] w-[0.625rem] text-white" />}
              </div>

              {/* Avatar */}
              <div
                className="relative mx-auto mb-[0.5rem] h-[3rem] w-[3rem] overflow-hidden rounded-full"
                style={{ border: `2px solid ${agent.color.dominant}` }}
              >
                <Image
                  src={`/api/team-image/${agent.id}`}
                  alt={agent.name}
                  fill
                  sizes="3rem"
                  className="object-cover object-top"
                />
              </div>

              <div className="text-center">
                <div className="text-[0.8125rem] font-semibold text-zinc-900">{agent.name}</div>
                <div className="text-[0.6875rem] text-zinc-500">{agent.role}</div>
                {didAnalysis && (
                  <div className="mt-[0.25rem] text-[0.625rem] text-emerald-600">
                    Heeft je bedrijf geanalyseerd
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-[1.5rem] flex items-center justify-between">
        <span className="text-[0.8125rem] text-zinc-500">
          {enabledIds.size} teamleden geselecteerd
        </span>
        <Button onClick={handleNext} className="gap-[0.5rem]">
          Workspace bouwen
          <ArrowRight className="h-[0.875rem] w-[0.875rem]" />
        </Button>
      </div>
    </div>
  );
}
