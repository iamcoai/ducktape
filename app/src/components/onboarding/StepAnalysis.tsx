'use client';

import { useEffect, useRef } from 'react';
import { Sparkles, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useOnboardingStore, type BusinessProfile } from '@/lib/stores/onboarding-store';

export function StepAnalysis() {
  const { pages, inputMethod, manualInput, analysisStatus, setAnalysisStatus, setBusinessProfile, updateBranding, setStep } =
    useOnboardingStore();
  const analysisStarted = useRef(false);

  useEffect(() => {
    if (analysisStarted.current) return;
    analysisStarted.current = true;
    runAnalysis();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const runAnalysis = async () => {
    setAnalysisStatus('analyzing');
    try {
      // Send either scraped pages or manual input to the analyzer
      const requestBody = inputMethod === 'manual' && manualInput
        ? {
            manualInput: {
              naam: manualInput.companyName,
              branche: manualInput.branch,
              diensten: manualInput.services,
              regio: manualInput.region,
              aantalMedewerkers: manualInput.employeeCount,
              communicatiestijl: manualInput.communicationStyle,
              watMaaktHetBedrijfUniek: manualInput.uniqueness || undefined,
            },
          }
        : { pages: pages.slice(0, 20) };

      const res = await fetch('/api/onboarding/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      if (!res.ok) throw new Error('Analyse mislukt');

      const data = await res.json();
      // API returns { profile, inputType } — map rich schema to flat store format
      const raw = data.profile ?? data;
      const profile: BusinessProfile = {
        naam: raw.naam ?? '',
        branche: raw.branche ?? '',
        diensten: Array.isArray(raw.diensten)
          ? raw.diensten.map((d: { naam?: string } | string) =>
              typeof d === 'string' ? d : (d.naam ?? '')
            )
          : [],
        regio: raw.regio ?? '',
        doelgroep:
          typeof raw.doelgroep === 'object'
            ? [raw.doelgroep.type, ...(raw.doelgroep.segmenten ?? [])].filter(Boolean).join(' — ')
            : (raw.doelgroep ?? ''),
        communicatiestijl: raw.communicatiestijl ?? '',
        kernwaarden: Array.isArray(raw.kernwaarden) ? raw.kernwaarden : [],
        aantalMedewerkers: raw.aantalMedewerkers ?? undefined,
      };
      setBusinessProfile(profile);

      // For manual flow: create default branding so BrandReview step works
      if (inputMethod === 'manual' && manualInput) {
        updateBranding({
          companyName: manualInput.companyName,
          description: `${manualInput.companyName} — ${manualInput.branch}`,
          toneOfVoice: profile.communicatiestijl || manualInput.communicationStyle,
        });
      }

      setAnalysisStatus('done');
      setStep(4);
    } catch {
      setAnalysisStatus('error');
    }
  };

  const handleRetry = () => {
    analysisStarted.current = false;
    runAnalysis();
  };

  if (analysisStatus === 'error') {
    return (
      <div className="flex flex-col items-center gap-[1.5rem] py-[3rem]">
        <div className="text-center space-y-[0.5rem]">
          <h3 className="text-[1rem] font-semibold text-destructive">Analyse mislukt</h3>
          <p className="text-[0.875rem] text-muted-foreground">
            Er ging iets mis. Probeer het opnieuw.
          </p>
        </div>
        <div className="flex gap-[0.75rem]">
          <Button variant="outline" onClick={handleRetry} className="gap-[0.375rem]">
            <RefreshCw className="h-[1rem] w-[1rem]" />
            Opnieuw proberen
          </Button>
          <Button variant="ghost" onClick={() => {
            if (!useOnboardingStore.getState().branding) {
              updateBranding({
                companyName: manualInput?.companyName ?? 'Mijn Bedrijf',
                description: manualInput ? `${manualInput.companyName} — ${manualInput.branch}` : '',
                toneOfVoice: manualInput?.communicationStyle ?? '',
              });
            }
            setStep(5);
          }}>
            Overslaan
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-[1.5rem] py-[3rem]">
      <div className="flex h-[4rem] w-[4rem] items-center justify-center rounded-full bg-primary/10">
        <Sparkles className="h-[2rem] w-[2rem] text-primary animate-pulse" />
      </div>
      <div className="text-center space-y-[0.5rem]">
        <h3 className="text-[1rem] font-semibold">We analyseren je bedrijf...</h3>
        <p className="text-[0.875rem] text-muted-foreground max-w-[24rem]">
          Even geduld, we leren je bedrijf kennen. Dit duurt enkele seconden.
        </p>
      </div>
      <div className="flex gap-[0.375rem]">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-[0.5rem] w-[0.5rem] rounded-full bg-primary animate-bounce"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </div>
    </div>
  );
}
