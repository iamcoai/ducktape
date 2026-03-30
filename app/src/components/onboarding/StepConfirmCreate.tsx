'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';
import { WizardNavigation } from './WizardNavigation';
import type { PageCategory } from '@/lib/crawl/types';
import { FolderOpen, FileText, Check, Sparkles, BookOpen, LayoutDashboard } from 'lucide-react';

export function StepConfirmCreate() {
  const router = useRouter();
  const {
    pages, branding, creationStatus, creationResult,
    setStep, setCreationStatus, setCreationResult, close,
  } = useOnboardingStore();

  const selectedPages = useMemo(() => pages.filter((p) => p.selected), [pages]);
  const categories = useMemo(() => {
    const cats = new Set<PageCategory>();
    selectedPages.forEach((p) => cats.add(p.category));
    return cats;
  }, [selectedPages]);

  const handleCreate = async () => {
    setCreationStatus('creating');

    try {
      const res = await fetch('/api/admin/crawl/create-knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pages: selectedPages, branding }),
      });

      if (!res.ok) throw new Error('Failed to create knowledge base');

      const result = await res.json();
      setCreationResult(result);
      setCreationStatus('done');
    } catch {
      setCreationStatus('error');
    }
  };

  // Success state
  if (creationStatus === 'done' && creationResult) {
    return (
      <div className="flex flex-col items-center gap-[1.5rem] py-[2rem]">
        <div className="flex h-[3.5rem] w-[3.5rem] items-center justify-center rounded-full bg-green-500/10">
          <Check className="h-[1.75rem] w-[1.75rem] text-green-500" />
        </div>

        <div className="text-center space-y-[0.5rem]">
          <h3 className="text-[1.125rem] font-semibold">Knowledge Base Aangemaakt</h3>
          <p className="text-[0.875rem] text-muted-foreground">
            {creationResult.foldersCreated} folders en {creationResult.filesCreated} documenten zijn aangemaakt.
          </p>
        </div>

        <div className="flex gap-[0.75rem]">
          <Button
            variant="outline"
            onClick={() => { close(); router.push('/knowledge'); }}
            className="gap-[0.375rem]"
          >
            <BookOpen className="h-[1rem] w-[1rem]" />
            Naar Knowledge Base
          </Button>
          <Button
            onClick={() => { close(); router.push('/'); }}
            className="gap-[0.375rem]"
          >
            <LayoutDashboard className="h-[1rem] w-[1rem]" />
            Naar Dashboard
          </Button>
        </div>
      </div>
    );
  }

  // Creating state
  if (creationStatus === 'creating') {
    return (
      <div className="flex flex-col items-center gap-[1.5rem] py-[2rem]">
        <div className="flex h-[3.5rem] w-[3.5rem] items-center justify-center rounded-full bg-primary/10">
          <Sparkles className="h-[1.75rem] w-[1.75rem] text-primary animate-pulse" />
        </div>
        <div className="text-center space-y-[0.5rem]">
          <h3 className="text-[1.125rem] font-semibold">Knowledge Base aanmaken...</h3>
          <p className="text-[0.875rem] text-muted-foreground">
            Folders en documenten worden aangemaakt. Even geduld.
          </p>
        </div>
        <Progress value={undefined} className="w-[16rem] animate-pulse" />
      </div>
    );
  }

  // Error state
  if (creationStatus === 'error') {
    return (
      <div className="flex flex-col items-center gap-[1.5rem] py-[2rem]">
        <div className="text-center space-y-[0.5rem]">
          <h3 className="text-[1.125rem] font-semibold text-destructive">Er ging iets mis</h3>
          <p className="text-[0.875rem] text-muted-foreground">
            De knowledge base kon niet worden aangemaakt. Probeer het opnieuw.
          </p>
        </div>
        <Button onClick={handleCreate}>Opnieuw proberen</Button>
      </div>
    );
  }

  // Confirmation view
  return (
    <div className="flex flex-col gap-[1rem] h-full">
      <div className="text-center space-y-[0.375rem]">
        <h3 className="text-[1rem] font-semibold">Bevestig Knowledge Base Import</h3>
        <p className="text-[0.8125rem] text-muted-foreground">
          De volgende structuur wordt aangemaakt in je knowledge base.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-[0.75rem]">
        <div className="rounded-lg border p-[0.75rem] space-y-[0.25rem]">
          <div className="flex items-center gap-[0.375rem] text-muted-foreground">
            <FolderOpen className="h-[0.875rem] w-[0.875rem]" />
            <span className="text-[0.75rem]">Folders</span>
          </div>
          <p className="text-[1.25rem] font-bold">{categories.size + 1}</p>
          <p className="text-[0.6875rem] text-muted-foreground">1 root + {categories.size} categorieen</p>
        </div>
        <div className="rounded-lg border p-[0.75rem] space-y-[0.25rem]">
          <div className="flex items-center gap-[0.375rem] text-muted-foreground">
            <FileText className="h-[0.875rem] w-[0.875rem]" />
            <span className="text-[0.75rem]">Documenten</span>
          </div>
          <p className="text-[1.25rem] font-bold">{selectedPages.length}</p>
          <p className="text-[0.6875rem] text-muted-foreground">Markdown bestanden</p>
        </div>
      </div>

      {/* Categories overview */}
      <div className="flex flex-wrap gap-[0.375rem]">
        {Array.from(categories).map((cat) => {
          const count = selectedPages.filter((p) => p.category === cat).length;
          return (
            <Badge key={cat} variant="secondary" className="text-[0.6875rem]">
              {cat} ({count})
            </Badge>
          );
        })}
      </div>

      {/* Branding update notice */}
      {branding && (
        <div className="rounded-lg border border-primary/20 bg-primary/5 p-[0.75rem] text-[0.8125rem]">
          Brand config wordt bijgewerkt: <strong>{branding.companyName}</strong>
        </div>
      )}

      <div className="mt-auto">
        <WizardNavigation
          onPrevious={() => setStep(4)}
          showNext={false}
        />
        <Button onClick={handleCreate} className="w-full mt-[0.75rem] gap-[0.5rem]">
          <Sparkles className="h-[1rem] w-[1rem]" />
          Creeer Knowledge Base ({selectedPages.length} documenten)
        </Button>
      </div>
    </div>
  );
}
