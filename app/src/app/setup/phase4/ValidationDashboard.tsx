'use client';

/**
 * Phase 4 — "Je bedrijf: X% compleet" validation dashboard.
 *
 * Shows 8 section cards (one per specialist) with completeness rings,
 * character avatars, field counts, and impact warnings for empty sections.
 */

import Image from 'next/image';
import { ArrowRight, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CompletionRing } from '@/app/setup/components/CompletionRing';
import { useSetupStore, SPECIALIST_ORDER, SPECIALIST_SECTION, type SpecialistId } from '@/lib/stores/setup-store';
import { SPECIALIST_CONFIGS } from '@/lib/onboarding/specialist-prompts';
import { SPECIALISTS, FOUNDERS } from '@/lib/onboard/team';

const IMPACT_WARNINGS: Record<string, string> = {
  identity: 'AI team kent je bedrijf niet — alle communicatie blijft generiek',
  brand: 'Geen branding — communicatie past niet bij je merkidentiteit',
  customers: 'Geen doelgroep — marketing en sales blijven ongerichgt',
  customerSuccess: 'Geen klantinzicht — retentie en upsell niet mogelijk',
  sales: 'Geen pipeline — Max kan nog niet opvolgen',
  product: 'Geen aanbod analyse — Tom kan productvragen niet beantwoorden',
  operations: 'Geen workflows — Mark kan projecten niet plannen',
  growth: 'Geen groeistrategie — Victor kan geen bottlenecks benoemen',
};

export function ValidationDashboard({ onNext }: { onNext: () => void }) {
  const {
    specialistCompleted,
    specialistSkipped,
    specialistResults,
    selectedCoCeo,
  } = useSetupStore();

  const overallCompleteness = useSetupStore.getState().getOverallCompleteness();

  // Get character info per specialist
  function getCharacter(id: SpecialistId) {
    const resolvedId = id === 'alex' ? (selectedCoCeo ?? 'alex') : id;
    const specialist = SPECIALISTS.find((s) => s.id === resolvedId);
    if (specialist) return specialist;
    const founder = FOUNDERS.find((f) => f.id === resolvedId);
    return founder ?? null;
  }

  const emptySections = SPECIALIST_ORDER.filter((id) => {
    const result = specialistResults[id];
    return !result || result.completeness === 0;
  });

  return (
    <div className="mx-auto max-w-[64rem]">
      {/* Header */}
      <div className="mb-[2rem] text-center">
        <h1 className="sf-display text-[2rem]">
          Je bedrijf: <span className="bg-gradient-to-r from-[var(--brand-primary)] to-[var(--brand-accent)] bg-clip-text text-transparent">{Math.round(overallCompleteness * 100)}%</span> compleet
        </h1>
        <div className="mx-auto mt-[0.75rem] h-[0.375rem] max-w-[24rem] overflow-hidden rounded-full bg-zinc-200">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${overallCompleteness * 100}%`,
              background: 'linear-gradient(90deg, var(--brand-primary), var(--brand-accent))',
            }}
          />
        </div>
        <p className="mt-[0.75rem] text-[0.875rem] text-zinc-500">
          Hoe beter wij je bedrijf kennen, hoe beter je AI team werkt.
        </p>
      </div>

      {/* Section cards grid */}
      <div className="grid grid-cols-1 gap-[0.875rem] sm:grid-cols-2 lg:grid-cols-4">
        {SPECIALIST_ORDER.map((id) => {
          const config = SPECIALIST_CONFIGS.find((c) => c.characterId === id);
          if (!config) return null;

          const character = getCharacter(id);
          const result = specialistResults[id];
          const isCompleted = specialistCompleted.includes(id);
          const isSkipped = specialistSkipped.includes(id);
          const completeness = result?.completeness ?? 0;
          const totalFields = config.fields.length;
          const filledFields = result?.validatedFields?.length ?? 0;
          const section = SPECIALIST_SECTION[id];

          return (
            <div
              key={id}
              className="sf-card flex flex-col p-[1rem]"
              style={{ borderTopColor: character?.color.dominant ?? '#3BA7E0' }}
            >
              {/* Avatar + name */}
              <div className="mb-[0.75rem] flex items-center gap-[0.625rem]">
                {character && (
                  <div
                    className="relative h-[2.5rem] w-[2.5rem] overflow-hidden rounded-[0.25rem]"
                    style={{ border: `2px solid ${character.color.dominant}` }}
                  >
                    <Image
                      src={character.image}
                      alt={character.name}
                      fill
                      sizes="2.5rem"
                      className="object-cover object-top"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[0.875rem] font-semibold text-zinc-900">
                    {config.title}
                  </div>
                  <div className="truncate text-[0.6875rem] text-zinc-500">
                    {character?.name}
                  </div>
                </div>
              </div>

              {/* Completion ring */}
              <div className="flex items-center justify-center py-[0.5rem]">
                <CompletionRing
                  percentage={completeness * 100}
                  color={character?.color.dominant ?? '#3BA7E0'}
                />
              </div>

              {/* Field count */}
              <div className="mt-[0.5rem] text-center">
                <span className="sf-label text-[0.625rem]">
                  {isSkipped
                    ? 'Overgeslagen'
                    : `${filledFields}/${totalFields} velden`}
                </span>
              </div>

              {/* Action button */}
              <div className="mt-auto pt-[0.75rem]">
                {isSkipped ? (
                  <button
                    type="button"
                    className="w-full rounded-[0.375rem] border border-zinc-200 py-[0.375rem] text-[0.75rem] text-zinc-600 transition hover:border-zinc-400 hover:text-zinc-900"
                  >
                    Alsnog doen
                  </button>
                ) : isCompleted ? (
                  <button
                    type="button"
                    className="w-full rounded-[0.375rem] border py-[0.375rem] text-[0.75rem] transition hover:brightness-95"
                    style={{
                      borderColor: `${character?.color.dominant}33`,
                      color: character?.color.dominant,
                    }}
                  >
                    Bekijken
                  </button>
                ) : (
                  <button
                    type="button"
                    className="w-full rounded-[0.375rem] border border-zinc-200 py-[0.375rem] text-[0.75rem] text-zinc-500"
                    disabled
                  >
                    Wacht op analyse
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Impact warnings */}
      {emptySections.length > 0 && (
        <div className="mt-[1.5rem] space-y-[0.5rem]">
          {emptySections.slice(0, 3).map((id) => {
            const section = SPECIALIST_SECTION[id];
            const warning = IMPACT_WARNINGS[section];
            if (!warning) return null;
            return (
              <div
                key={id}
                className="flex items-center gap-[0.5rem] rounded-[0.375rem] border border-amber-200 bg-amber-50 px-[0.75rem] py-[0.5rem] text-[0.8125rem] text-amber-800"
              >
                <AlertTriangle className="h-[0.875rem] w-[0.875rem] shrink-0 text-amber-500" />
                {warning}
              </div>
            );
          })}
        </div>
      )}

      {/* Continue button */}
      <div className="mt-[2rem] flex justify-end">
        <Button onClick={onNext} className="gap-[0.5rem]">
          Verder — Workspace bouwen
          <ArrowRight className="h-[0.875rem] w-[0.875rem]" />
        </Button>
      </div>
    </div>
  );
}
