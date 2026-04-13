'use client';

/**
 * Generic specialist analysis step — used for all 8 specialists in Phase 3.
 *
 * 1. On mount: emits overlay:switch-specialist to switch the active character
 * 2. The specialist introduces themselves + presents analysis in the overlay panel
 * 3. Main area shows FieldCard grid with AI-suggested values
 * 4. User accepts/edits fields → PATCH /api/onboarding/intelligence/[section]
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { ArrowRight, Loader2, SkipForward } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldCard } from '@/app/setup/components/FieldCard';
import { buildOnboardingContext, type SpecialistConfig } from '@/lib/onboarding/specialist-prompts';
import { renderSpecialistDocument } from '@/lib/onboarding/specialist-templates';
import { SPECIALISTS, FOUNDERS } from '@/lib/onboard/team';
import { useSetupStore, type SpecialistResult } from '@/lib/stores/setup-store';

interface SpecialistStepProps {
  config: SpecialistConfig;
  onComplete: (result: SpecialistResult) => void;
  onSkip: () => void;
}

export function SpecialistStep({ config, onComplete, onSkip }: SpecialistStepProps) {
  const {
    selectedCoCeo,
    scrapeData,
    companyIntelligence,
    scrapeAssets,
  } = useSetupStore();

  // Resolve the actual characterId (alex → selected Co-CEO for identity section)
  const resolvedCharacterId = config.sectionKey === 'identity'
    ? (selectedCoCeo ?? 'alex')
    : config.characterId;

  // Find character info for display
  const characterInfo = useMemo(() => {
    const specialist = SPECIALISTS.find((s) => s.id === resolvedCharacterId);
    if (specialist) return specialist;
    const founder = FOUNDERS.find((f) => f.id === resolvedCharacterId);
    if (founder) return { ...founder, tagline: founder.title };
    return null;
  }, [resolvedCharacterId]);

  // Field values state — starts from existing companyIntelligence if available
  const existingData = companyIntelligence[config.sectionKey] as Record<string, unknown> | undefined;
  const [fieldValues, setFieldValues] = useState<Record<string, unknown>>(existingData ?? {});
  const [acceptedFields, setAcceptedFields] = useState<Set<string>>(
    new Set(existingData?._validatedFields as string[] ?? []),
  );
  const [aiSuggestions, setAiSuggestions] = useState<Record<string, unknown>>({});
  const [switchedSpecialist, setSwitchedSpecialist] = useState(false);
  const [saving, setSaving] = useState(false);

  // Emit overlay:switch-specialist on mount
  useEffect(() => {
    const socket = (window as unknown as Record<string, unknown>).__solarifSocket as {
      emit: (event: string, data: unknown) => void;
      on: (event: string, cb: (data: unknown) => void) => void;
      off: (event: string, cb: (data: unknown) => void) => void;
    } | undefined;

    if (!socket) {
      setSwitchedSpecialist(true);
      return;
    }

    const context = buildOnboardingContext(config, scrapeData, companyIntelligence, scrapeAssets);

    socket.emit('overlay:switch-specialist', {
      characterId: resolvedCharacterId,
      onboardingContext: context,
    });

    function onReady(data: unknown) {
      const d = data as { characterId: string };
      if (d.characterId === resolvedCharacterId) {
        setSwitchedSpecialist(true);
      }
    }

    socket.on('overlay:specialist-ready', onReady);
    // Fallback: mark as ready after 2s even without event
    const timeout = setTimeout(() => setSwitchedSpecialist(true), 2000);

    return () => {
      socket.off('overlay:specialist-ready', onReady);
      clearTimeout(timeout);
    };
  }, [resolvedCharacterId, config, scrapeData, companyIntelligence, scrapeAssets]);

  // Accept a field
  const handleAccept = useCallback((key: string, value: unknown) => {
    setFieldValues((prev) => ({ ...prev, [key]: value }));
    setAcceptedFields((prev) => new Set([...prev, key]));
  }, []);

  // Edit a field
  const handleChange = useCallback((key: string, value: unknown) => {
    setFieldValues((prev) => ({ ...prev, [key]: value }));
    setAcceptedFields((prev) => new Set([...prev, key]));
  }, []);

  // Calculate completeness
  const completeness = useMemo(() => {
    const total = config.fields.length;
    const filled = config.fields.filter((f) => {
      const val = fieldValues[f.key];
      if (val === undefined || val === null || val === '') return false;
      if (Array.isArray(val) && val.length === 0) return false;
      return true;
    }).length;
    return total > 0 ? filled / total : 0;
  }, [fieldValues, config.fields]);

  // Save section and proceed
  const handleComplete = async () => {
    setSaving(true);
    try {
      // Render the specialist output document from the field values
      const identityData = companyIntelligence.identity as Record<string, unknown> | undefined;
      const companyName = (identityData?.companyName as string) ?? (fieldValues.companyName as string) ?? '';
      const document = renderSpecialistDocument(config.sectionKey, fieldValues, companyName);

      // Include the rendered document in the data
      const dataWithDocument = {
        ...fieldValues,
        _document: document,
      };

      await fetch(`/api/onboarding/intelligence/${config.sectionKey}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: dataWithDocument,
          completeness,
          validatedFields: [...acceptedFields],
        }),
      });

      onComplete({
        characterId: resolvedCharacterId,
        data: dataWithDocument,
        completeness,
        validatedFields: [...acceptedFields],
        analyzedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Failed to save section:', err);
    } finally {
      setSaving(false);
    }
  };

  // Next specialist label — show the one AFTER current, not current
  const nextSpecialistLabel = useMemo(() => {
    const order = ['alex', 'lisa', 'sanne', 'sophie', 'max', 'tom', 'mark', 'victor'];
    const currentIdx = order.indexOf(resolvedCharacterId);
    if (currentIdx === -1 || currentIdx >= order.length - 1) return null;
    return order[currentIdx + 1];
  }, [resolvedCharacterId]);

  return (
    <div className="mx-auto max-w-[64rem]">
      {/* Specialist header */}
      <div className="mb-[1.5rem] flex items-center gap-[1rem]">
        {characterInfo && (
          <div
            className="sf-avatar-frame relative h-[3.5rem] w-[3.5rem] overflow-hidden rounded-[0.375rem]"
            style={{ '--avatar-color': characterInfo.color.dominant } as React.CSSProperties}
          >
            <Image
              src={characterInfo.image}
              alt={characterInfo.name}
              fill
              sizes="3.5rem"
              className="object-cover object-top"
            />
          </div>
        )}
        <div>
          <h2 className="sf-heading text-[1.25rem]">
            {characterInfo?.name ?? config.characterId} — {config.title}
          </h2>
          <p className="text-[0.8125rem] text-zinc-500">{config.subtitle}</p>
        </div>
        <div className="ml-auto">
          <div className="text-right">
            <span className="sf-stat text-[1.5rem]">{Math.round(completeness * 100)}%</span>
            <span className="sf-stat-label ml-[0.5rem]">compleet</span>
          </div>
        </div>
      </div>

      {/* Loading state while switching specialist */}
      {!switchedSpecialist && (
        <div className="flex items-center justify-center py-[4rem]">
          <Loader2
            className="h-[2rem] w-[2rem] animate-spin"
            style={{ color: characterInfo?.color.dominant }}
          />
          <span className="ml-[0.75rem] text-zinc-500">
            {characterInfo?.name} neemt het over...
          </span>
        </div>
      )}

      {/* Field cards grid */}
      {switchedSpecialist && (
        <>
          <div className="grid grid-cols-1 gap-[0.75rem] md:grid-cols-2">
            {config.fields.map((field) => (
              <FieldCard
                key={field.key}
                field={field}
                value={fieldValues[field.key]}
                aiSuggestion={aiSuggestions[field.key]}
                onAccept={(val) => handleAccept(field.key, val)}
                onChange={(val) => handleChange(field.key, val)}
                characterColor={characterInfo?.color.dominant ?? '#3BA7E0'}
                accepted={acceptedFields.has(field.key)}
              />
            ))}
          </div>

          {/* Actions */}
          <div className="mt-[1.5rem] flex items-center justify-between">
            <button
              type="button"
              onClick={onSkip}
              className="flex items-center gap-[0.375rem] text-[0.8125rem] text-zinc-400 hover:text-zinc-600"
            >
              <SkipForward className="h-[0.875rem] w-[0.875rem]" />
              Overslaan
            </button>

            <Button
              onClick={handleComplete}
              disabled={saving}
              className="gap-[0.5rem]"
              style={{
                background: characterInfo?.color.dominant,
                borderColor: characterInfo?.color.dominant,
              }}
            >
              {saving ? 'Opslaan...' : nextSpecialistLabel ? `Verder → ${getNextName(nextSpecialistLabel)}` : 'Afronden'}
              <ArrowRight className="h-[0.875rem] w-[0.875rem]" />
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function getNextName(id: string): string {
  const names: Record<string, string> = {
    alex: 'Alex', linn: 'Linn', lisa: 'Lisa', sanne: 'Sanne',
    sophie: 'Sophie', max: 'Max', tom: 'Tom', mark: 'Mark', victor: 'Victor',
  };
  return names[id] ?? id;
}
