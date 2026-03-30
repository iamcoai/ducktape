'use client';

import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface WizardNavigationProps {
  onPrevious?: () => void;
  onNext?: () => void;
  previousLabel?: string;
  nextLabel?: string;
  showPrevious?: boolean;
  showNext?: boolean;
  nextDisabled?: boolean;
  nextLoading?: boolean;
}

export function WizardNavigation({
  onPrevious,
  onNext,
  previousLabel = 'Vorige',
  nextLabel = 'Volgende',
  showPrevious = true,
  showNext = true,
  nextDisabled = false,
  nextLoading = false,
}: WizardNavigationProps) {
  return (
    <div className="flex items-center justify-between pt-[1rem] border-t mt-auto">
      {showPrevious ? (
        <Button variant="outline" onClick={onPrevious} size="sm">
          <ChevronLeft className="h-[1rem] w-[1rem] mr-[0.25rem]" />
          {previousLabel}
        </Button>
      ) : (
        <div />
      )}
      {showNext && (
        <Button onClick={onNext} disabled={nextDisabled || nextLoading} size="sm">
          {nextLoading ? (
            <span className="flex items-center gap-[0.5rem]">
              <span className="h-[0.875rem] w-[0.875rem] animate-spin rounded-full border-[0.125rem] border-current border-t-transparent" />
              Bezig...
            </span>
          ) : (
            <>
              {nextLabel}
              <ChevronRight className="h-[1rem] w-[1rem] ml-[0.25rem]" />
            </>
          )}
        </Button>
      )}
    </div>
  );
}
