'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';
import { WizardProgress } from './WizardProgress';
import { StepUrlInput } from './StepUrlInput';
import { StepCrawlProgress } from './StepCrawlProgress';
import { StepBrandReview } from './StepBrandReview';
import { StepKnowledgeReview } from './StepKnowledgeReview';
import { StepConfirmCreate } from './StepConfirmCreate';

const STEP_LABELS = ['Website URL', 'Crawl', 'Branding', 'Knowledge', 'Bevestigen'];

export function OnboardingWizard() {
  const { isOpen, step, close, creationStatus } = useOnboardingStore();

  // Prevent closing during crawl or creation
  const canClose = step === 1 || step === 5;
  const isCreating = creationStatus === 'creating';

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && canClose && !isCreating) close();
      }}
    >
      <DialogContent
        className="max-w-[48rem] min-h-[32rem] max-h-[90vh] flex flex-col"
        onInteractOutside={(e) => {
          if (!canClose || isCreating) e.preventDefault();
        }}
        onEscapeKeyDown={(e) => {
          if (!canClose || isCreating) e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>Website Deep Analyse</DialogTitle>
          <DialogDescription>
            Importeer alle bedrijfsinformatie van een website als knowledge base.
          </DialogDescription>
        </DialogHeader>

        <WizardProgress currentStep={step} totalSteps={5} labels={STEP_LABELS} />

        <div className="flex-1 min-h-0 flex flex-col">
          {step === 1 && <StepUrlInput />}
          {step === 2 && <StepCrawlProgress />}
          {step === 3 && <StepBrandReview />}
          {step === 4 && <StepKnowledgeReview />}
          {step === 5 && <StepConfirmCreate />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
