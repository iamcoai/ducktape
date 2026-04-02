'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';
import { WizardProgress } from './WizardProgress';
import { StepUrlInput } from './StepUrlInput';
import { StepManualInput } from './StepManualInput';
import { StepCrawlProgress } from './StepCrawlProgress';
import { StepAnalysis } from './StepAnalysis';
import { StepBusinessProfile } from './StepBusinessProfile';
import { StepBrandReview } from './StepBrandReview';
import { StepGenerating } from './StepGenerating';
import { StepKnowledgeReview } from './StepKnowledgeReview';
import { StepConfirmCreate } from './StepConfirmCreate';
import { StepFirstAction } from './StepFirstAction';
import { X } from 'lucide-react';

const STEP_LABELS = [
  'Invoer',
  'Scannen',
  'Analyseren',
  'Bedrijfsprofiel',
  'Huisstijl',
  'Genereren',
  'Documenten',
  'Klaar',
  'Aan de slag',
];

export function OnboardingWizard() {
  const { isOpen, step, inputMethod, close, crawlPhase, creationStatus, generationSteps, reset } = useOnboardingStore();

  const isGenerating = step === 6 && generationSteps.some((s) => s.status === 'running');
  const isCreating = creationStatus === 'creating';
  const isLocked = isGenerating || isCreating;

  const handleClose = () => {
    if (isLocked) return;
    reset();
    close();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) handleClose();
    }}>
      <DialogContent
        className="max-w-[48rem] min-h-[32rem] max-h-[90vh] flex flex-col"
        onInteractOutside={(e) => {
          if (isLocked) e.preventDefault();
        }}
        onEscapeKeyDown={(e) => {
          if (isLocked) e.preventDefault();
        }}
      >
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle>Werkruimte inrichten</DialogTitle>
              <DialogDescription>
                We richten je AI werkruimte automatisch in op basis van jouw bedrijf.
              </DialogDescription>
            </div>
            {!isLocked && (
              <Button
                variant="ghost"
                size="icon"
                onClick={handleClose}
                className="h-[2rem] w-[2rem] shrink-0"
              >
                <X className="h-[1rem] w-[1rem]" />
              </Button>
            )}
          </div>
        </DialogHeader>

        <WizardProgress currentStep={step} totalSteps={9} labels={STEP_LABELS} />

        <div className="flex-1 min-h-0 flex flex-col">
          {/* Step 1: URL input (website) or manual form */}
          {step === 1 && inputMethod !== 'manual' && <StepUrlInput />}
          {step === 1 && inputMethod === 'manual' && <StepManualInput />}

          {/* Website flow: crawl (step 2 only reached via website path) */}
          {step === 2 && <StepCrawlProgress />}

          {/* Shared flow */}
          {step === 3 && <StepAnalysis />}
          {step === 4 && <StepBusinessProfile />}
          {step === 5 && <StepBrandReview />}
          {step === 6 && <StepGenerating />}
          {step === 7 && <StepKnowledgeReview />}
          {step === 8 && <StepConfirmCreate />}
          {step === 9 && <StepFirstAction />}
        </div>

        {/* Error state for crawl */}
        {crawlPhase === 'error' && step === 2 && (
          <div className="flex gap-[0.5rem] justify-center pt-[0.5rem]">
            <Button variant="outline" onClick={() => {
              reset();
              useOnboardingStore.getState().open();
            }}>
              Opnieuw proberen
            </Button>
            <Button variant="ghost" onClick={handleClose}>
              Sluiten
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
