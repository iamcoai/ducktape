'use client';

import { cn } from '@/lib/utils';
import { Check } from 'lucide-react';

interface WizardProgressProps {
  currentStep: number;
  totalSteps: number;
  labels: string[];
}

export function WizardProgress({ currentStep, totalSteps, labels }: WizardProgressProps) {
  return (
    <div className="flex items-center gap-[0.5rem] w-full mb-[1.5rem]">
      {Array.from({ length: totalSteps }, (_, i) => {
        const stepNum = i + 1;
        const isComplete = stepNum < currentStep;
        const isCurrent = stepNum === currentStep;

        return (
          <div key={i} className="flex items-center gap-[0.5rem] flex-1">
            <div className="flex items-center gap-[0.5rem] min-w-0">
              <div
                className={cn(
                  'flex h-[1.75rem] w-[1.75rem] shrink-0 items-center justify-center rounded-full text-[0.75rem] font-medium transition-colors',
                  isComplete && 'bg-primary text-primary-foreground',
                  isCurrent && 'bg-primary text-primary-foreground ring-[0.125rem] ring-primary/30',
                  !isComplete && !isCurrent && 'bg-muted text-muted-foreground'
                )}
              >
                {isComplete ? <Check className="h-[0.875rem] w-[0.875rem]" /> : stepNum}
              </div>
              <span
                className={cn(
                  'text-[0.75rem] truncate hidden sm:block',
                  isCurrent ? 'text-foreground font-medium' : 'text-muted-foreground'
                )}
              >
                {labels[i]}
              </span>
            </div>
            {i < totalSteps - 1 && (
              <div
                className={cn(
                  'h-[0.125rem] flex-1 rounded-full',
                  stepNum < currentStep ? 'bg-primary' : 'bg-muted'
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
