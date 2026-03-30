'use client';

import { useEffect, useRef, useCallback } from 'react';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { useOnboardingStore, type CrawlPhase } from '@/lib/stores/onboarding-store';
import { Check, X, Loader2, Clock, Globe, Search, Brain, FolderTree, StopCircle } from 'lucide-react';
import type { CrawlEvent } from '@/lib/crawl/types';
import { cn } from '@/lib/utils';

const PHASE_WEIGHTS = { discovery: 0.1, scraping: 0.5, analysis: 0.3, structuring: 0.1 };

function calcTotalProgress(disc: number, scrape: number, analysis: number, structuring: number): number {
  return Math.round(
    disc * PHASE_WEIGHTS.discovery +
    scrape * PHASE_WEIGHTS.scraping +
    analysis * PHASE_WEIGHTS.analysis +
    structuring * PHASE_WEIGHTS.structuring
  );
}

function formatTimeRemaining(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  if (seconds < 60) return `~${seconds}s resterend`;
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `~${minutes}m ${secs}s resterend`;
}

const phaseIcon = (phase: CrawlPhase, active: boolean) => {
  const cls = cn('h-[1rem] w-[1rem]', active && 'animate-spin');
  switch (phase) {
    case 'discovery': return active ? <Search className={cls} /> : <Search className="h-[1rem] w-[1rem]" />;
    case 'scraping': return active ? <Loader2 className={cls} /> : <Globe className="h-[1rem] w-[1rem]" />;
    case 'analysis': return active ? <Loader2 className={cls} /> : <Brain className="h-[1rem] w-[1rem]" />;
    case 'structuring': return active ? <Loader2 className={cls} /> : <FolderTree className="h-[1rem] w-[1rem]" />;
    default: return null;
  }
};

export function StepCrawlProgress() {
  const store = useOnboardingStore();
  const abortRef = useRef<AbortController | null>(null);
  const crawlStarted = useRef(false);

  const {
    url, crawlPhase, discoveryProgress, scrapingProgress, analysisProgress,
    structuringProgress, totalUrls, pagesScraped, pagesFailed, pageLog,
    crawlStartTime,
    startCrawl, setDiscoveryProgress, addPageStart, addPageDone, addPageError,
    setAnalysisProgress, setStructuringProgress, setCrawlComplete, setCrawlError,
  } = store;

  const handleEvent = useCallback((event: CrawlEvent) => {
    switch (event.type) {
      case 'phase':
        if (event.phase === 'discovery') setDiscoveryProgress(event.progress, event.totalUrls);
        else if (event.phase === 'analysis') setAnalysisProgress(event.progress, event.branding);
        else if (event.phase === 'structuring') setStructuringProgress(event.progress);
        break;
      case 'page-start':
        addPageStart(event.url, event.index, event.total);
        break;
      case 'page-done':
        addPageDone(event.url, event.title, event.category, event.index, event.total);
        break;
      case 'page-error':
        addPageError(event.url, event.error, event.index, event.total);
        break;
      case 'complete':
        setCrawlComplete(event.pages, event.branding);
        break;
    }
  }, [setDiscoveryProgress, addPageStart, addPageDone, addPageError, setAnalysisProgress, setStructuringProgress, setCrawlComplete]);

  useEffect(() => {
    if (crawlStarted.current) return;
    crawlStarted.current = true;

    const controller = new AbortController();
    abortRef.current = controller;
    startCrawl();

    (async () => {
      try {
        const res = await fetch('/api/admin/crawl', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          setCrawlError();
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const event = JSON.parse(line.slice(6)) as CrawlEvent;
                handleEvent(event);
              } catch {
                // Skip malformed lines
              }
            }
          }
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setCrawlError();
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCancel = () => {
    abortRef.current?.abort();
    // Advance to step 3 with whatever we have
    const s = useOnboardingStore.getState();
    if (s.pages.length > 0 && s.branding) {
      setCrawlComplete(s.pages, s.branding);
    } else {
      setCrawlError();
    }
  };

  const totalProgress = calcTotalProgress(discoveryProgress, scrapingProgress, analysisProgress, structuringProgress);

  // Estimate time remaining
  const elapsed = crawlStartTime ? Date.now() - crawlStartTime : 0;
  const estimatedTotal = totalProgress > 5 ? (elapsed / totalProgress) * 100 : 0;
  const remaining = Math.max(0, estimatedTotal - elapsed);

  const isDone = crawlPhase === 'done';
  const isError = crawlPhase === 'error';

  type PhaseKey = 'discovery' | 'scraping' | 'analysis' | 'structuring';
  const phases: Array<{ key: PhaseKey; label: string; progress: number; detail?: string }> = [
    { key: 'discovery', label: 'Discovery', progress: discoveryProgress, detail: totalUrls > 0 ? `${totalUrls} pagina's gevonden` : undefined },
    { key: 'scraping', label: 'Scraping', progress: scrapingProgress, detail: totalUrls > 0 ? `${pagesScraped} / ${totalUrls} pagina's opgehaald` : undefined },
    { key: 'analysis', label: 'Analyse', progress: analysisProgress, detail: analysisProgress > 0 ? 'Content categoriseren & Markdown conversie' : undefined },
    { key: 'structuring', label: 'Structurering', progress: structuringProgress, detail: structuringProgress > 0 ? 'Knowledge tree opbouwen' : undefined },
  ];

  const PHASE_ORDER: PhaseKey[] = ['discovery', 'scraping', 'analysis', 'structuring'];

  return (
    <div className="flex flex-col gap-[1rem] h-full">
      {/* Total progress */}
      <div className="space-y-[0.5rem]">
        <div className="flex items-center justify-between text-[0.875rem]">
          <span className="font-medium">
            {isDone ? 'Analyse voltooid' : isError ? 'Fout opgetreden' : 'Totale voortgang'}
          </span>
          <span className="text-muted-foreground flex items-center gap-[0.375rem]">
            {!isDone && !isError && remaining > 0 && (
              <>
                <Clock className="h-[0.75rem] w-[0.75rem]" />
                {formatTimeRemaining(remaining)}
              </>
            )}
            <span className="font-medium text-foreground">{totalProgress}%</span>
          </span>
        </div>
        <Progress value={totalProgress} />
      </div>

      {/* Phase breakdown */}
      <div className="space-y-[0.75rem]">
        {phases.map((phase) => {
          const phaseIndex = PHASE_ORDER.indexOf(phase.key);
          const currentIndex = PHASE_ORDER.indexOf(crawlPhase as PhaseKey);
          const isActive = phase.key === crawlPhase;
          const isCompleted = phaseIndex < currentIndex || isDone;
          const isPending = phaseIndex > currentIndex && !isDone;

          return (
            <div key={phase.key} className="space-y-[0.25rem]">
              <div className="flex items-center justify-between text-[0.8125rem]">
                <span className={cn('flex items-center gap-[0.375rem]', isPending && 'text-muted-foreground')}>
                  {isCompleted ? (
                    <Check className="h-[1rem] w-[1rem] text-green-500" />
                  ) : (
                    phaseIcon(phase.key, isActive)
                  )}
                  {phase.label}
                </span>
                <span className="text-muted-foreground text-[0.75rem]">{phase.progress}%</span>
              </div>
              <Progress value={phase.progress} className="h-[0.375rem]" />
              {phase.detail && (
                <p className="text-[0.6875rem] text-muted-foreground pl-[1.375rem]">{phase.detail}</p>
              )}
            </div>
          );
        })}
      </div>

      {/* Page log */}
      {pageLog.length > 0 && (
        <ScrollArea className="flex-1 min-h-[6rem] max-h-[10rem] rounded-md border p-[0.5rem]">
          <div className="space-y-[0.25rem]">
            {[...pageLog].reverse().map((page, i) => (
              <div key={`${page.url}-${i}`} className="flex items-center gap-[0.5rem] text-[0.75rem]">
                {page.status === 'done' && <Check className="h-[0.75rem] w-[0.75rem] text-green-500 shrink-0" />}
                {page.status === 'scraping' && <Loader2 className="h-[0.75rem] w-[0.75rem] animate-spin text-primary shrink-0" />}
                {page.status === 'error' && <X className="h-[0.75rem] w-[0.75rem] text-destructive shrink-0" />}
                {page.status === 'pending' && <Clock className="h-[0.75rem] w-[0.75rem] text-muted-foreground shrink-0" />}
                <span className="truncate text-muted-foreground">{page.url}</span>
                {page.title && <span className="truncate text-foreground ml-auto">{page.title}</span>}
              </div>
            ))}
          </div>
        </ScrollArea>
      )}

      {/* Error/failed count */}
      {pagesFailed > 0 && (
        <p className="text-[0.75rem] text-destructive">
          {pagesFailed} pagina{pagesFailed !== 1 ? 's' : ''} mislukt
        </p>
      )}

      {/* Cancel button */}
      {!isDone && !isError && (
        <Button variant="outline" size="sm" onClick={handleCancel} className="self-center gap-[0.375rem]">
          <StopCircle className="h-[0.875rem] w-[0.875rem]" />
          Stop &amp; ga door met huidige resultaten
        </Button>
      )}
    </div>
  );
}
