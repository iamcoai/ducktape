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
import { StepCrawlProgress } from './StepCrawlProgress';
import { StepBrandReview } from './StepBrandReview';
import { StepKnowledgeReview } from './StepKnowledgeReview';
import { StepConfirmCreate } from './StepConfirmCreate';
import { X } from 'lucide-react';

const STEP_LABELS = ['Website URL', 'Crawl', 'Branding', 'Knowledge', 'Bevestigen'];

export function OnboardingWizard() {
  const { isOpen, step, close, crawlPhase, creationStatus, reset } = useOnboardingStore();

  const isCreating = creationStatus === 'creating';

  const handleClose = () => {
    if (isCreating) return; // Don't close during creation
    reset();
    close();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) handleClose();
    }}>
      <DialogContent
        className="max-w-[48rem] min-h-[32rem] max-h-[90vh] flex flex-col"
        // Allow closing by clicking outside (unless creating)
        onInteractOutside={(e) => {
          if (isCreating) e.preventDefault();
        }}
        onEscapeKeyDown={(e) => {
          if (isCreating) e.preventDefault();
        }}
      >
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle>Website Deep Analyse</DialogTitle>
              <DialogDescription>
                Importeer alle bedrijfsinformatie van een website als knowledge base.
              </DialogDescription>
            </div>
            {/* Always visible close button */}
            {!isCreating && (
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

        <WizardProgress currentStep={step} totalSteps={5} labels={STEP_LABELS} />

        <div className="flex-1 min-h-0 flex flex-col">
          {step === 1 && <StepUrlInput />}
          {step === 2 && <StepCrawlProgress />}
          {step === 3 && <StepBrandReview />}
          {step === 4 && <StepKnowledgeReview />}
          {step === 5 && <StepConfirmCreate />}
        </div>

        {/* Error state: show close button prominently */}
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
