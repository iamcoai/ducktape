'use client';

import { useState, useMemo } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';
import { WizardNavigation } from './WizardNavigation';
import type { PageCategory, CrawledPage } from '@/lib/crawl/types';
import { cn } from '@/lib/utils';
import {
  FolderOpen, FileText, ChevronRight, ChevronDown,
  Eye, CheckSquare, Square, Building2,
} from 'lucide-react';

const CATEGORY_ORDER: PageCategory[] = [
  'Company', 'About', 'Services', 'Pricing', 'Blog',
  'Contact', 'FAQ', 'Legal', 'Portfolio', 'Other',
];

const CATEGORY_LABELS: Record<PageCategory, string> = {
  Company: 'Bedrijf',
  About: 'Over ons',
  Services: 'Diensten',
  Pricing: 'Prijzen',
  Blog: 'Blog',
  Contact: 'Contact',
  FAQ: 'Veelgestelde vragen',
  Legal: 'Juridisch',
  Portfolio: 'Portfolio',
  Other: 'Overig',
};

export function StepKnowledgeReview() {
  const { pages, branding, togglePageSelected, selectAllPages, deselectAllPages, setStep } =
    useOnboardingStore();
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(CATEGORY_ORDER));
  const [previewPage, setPreviewPage] = useState<CrawledPage | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<PageCategory, CrawledPage[]>();
    for (const page of pages) {
      const list = map.get(page.category) || [];
      list.push(page);
      map.set(page.category, list);
    }
    return map;
  }, [pages]);

  const selectedCount = pages.filter((p) => p.selected).length;
  const allSelected = selectedCount === pages.length;

  const toggleCategory = (cat: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-[0.75rem] h-full">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-[0.5rem] text-[0.875rem]">
          <Building2 className="h-[1rem] w-[1rem] text-muted-foreground" />
          <span className="font-medium">{branding?.companyName || 'Knowledge Base'}</span>
          <Badge variant="secondary" className="text-[0.6875rem]">
            {selectedCount} / {pages.length} geselecteerd
          </Badge>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={allSelected ? deselectAllPages : selectAllPages}
          className="text-[0.75rem] h-[1.75rem]"
        >
          {allSelected ? 'Deselecteer alles' : 'Selecteer alles'}
        </Button>
      </div>

      <div className="flex flex-1 gap-[0.75rem] min-h-0">
        {/* Tree view */}
        <ScrollArea className="flex-1 rounded-md border p-[0.5rem]">
          <div className="space-y-[0.125rem]">
            {CATEGORY_ORDER.filter((cat) => grouped.has(cat)).map((category) => {
              const categoryPages = grouped.get(category)!;
              const isExpanded = expandedCategories.has(category);
              const catSelectedCount = categoryPages.filter((p) => p.selected).length;

              return (
                <div key={category}>
                  {/* Folder row */}
                  <button
                    onClick={() => toggleCategory(category)}
                    className="flex items-center gap-[0.375rem] w-full py-[0.25rem] px-[0.25rem] rounded-sm hover:bg-muted text-[0.8125rem] text-left"
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-[0.875rem] w-[0.875rem] text-muted-foreground shrink-0" />
                    ) : (
                      <ChevronRight className="h-[0.875rem] w-[0.875rem] text-muted-foreground shrink-0" />
                    )}
                    <FolderOpen className="h-[0.875rem] w-[0.875rem] text-yellow-500 shrink-0" />
                    <span className="font-medium">{CATEGORY_LABELS[category] || category}</span>
                    <span className="text-[0.6875rem] text-muted-foreground ml-auto">
                      {catSelectedCount}/{categoryPages.length}
                    </span>
                  </button>

                  {/* File rows */}
                  {isExpanded && (
                    <div className="ml-[1.25rem] space-y-[0.0625rem]">
                      {categoryPages.map((page) => (
                        <div
                          key={page.id}
                          className="flex items-center gap-[0.375rem] py-[0.1875rem] px-[0.25rem] rounded-sm hover:bg-muted group"
                        >
                          <button
                            onClick={() => togglePageSelected(page.id)}
                            className="shrink-0"
                          >
                            {page.selected ? (
                              <CheckSquare className="h-[0.875rem] w-[0.875rem] text-primary" />
                            ) : (
                              <Square className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                            )}
                          </button>
                          <FileText className="h-[0.875rem] w-[0.875rem] text-blue-500 shrink-0" />
                          <span
                            className={cn(
                              'text-[0.8125rem] truncate flex-1',
                              !page.selected && 'text-muted-foreground line-through'
                            )}
                          >
                            {page.title || 'Zonder titel'}
                          </span>
                          <button
                            onClick={() => setPreviewPage(page)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                          >
                            <Eye className="h-[0.75rem] w-[0.75rem] text-muted-foreground hover:text-foreground" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </ScrollArea>

        {/* Preview panel */}
        {previewPage && (
          <div className="w-[40%] rounded-md border flex flex-col">
            <div className="flex items-center justify-between p-[0.5rem] border-b">
              <span className="text-[0.8125rem] font-medium truncate">{previewPage.title}</span>
              <Button variant="ghost" size="sm" onClick={() => setPreviewPage(null)} className="h-[1.5rem] w-[1.5rem] p-0">
                <span className="text-[0.75rem]">&times;</span>
              </Button>
            </div>
            <ScrollArea className="flex-1 p-[0.5rem]">
              <pre className="text-[0.6875rem] whitespace-pre-wrap font-sans text-muted-foreground">
                {previewPage.content.slice(0, 2000)}
                {previewPage.content.length > 2000 && '\n\n... (truncated)'}
              </pre>
            </ScrollArea>
          </div>
        )}
      </div>

      <WizardNavigation
        onPrevious={() => setStep(6)}
        onNext={() => setStep(8)}
        nextLabel="Bevestigen"
        nextDisabled={selectedCount === 0}
      />
    </div>
  );
}
