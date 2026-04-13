'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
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
  const [statusText, setStatusText] = useState('Verbinding maken...');
  const [eventsReceived, setEventsReceived] = useState(0);

  const {
    url, crawlPhase, discoveryProgress, scrapingProgress, analysisProgress,
    structuringProgress, totalUrls, pagesScraped, pagesFailed, pageLog,
    crawlStartTime,
    startCrawl, setDiscoveryProgress, addPageStart, addPageDone, addPageError,
    setAnalysisProgress, setStructuringProgress, setCrawlComplete, setCrawlError,
  } = store;

  const handleEvent = useCallback((event: CrawlEvent) => {
    setEventsReceived(prev => prev + 1);
    switch (event.type) {
      case 'phase':
        if (event.phase === 'discovery') {
          setDiscoveryProgress(event.progress, event.totalUrls);
          setStatusText(`Discovery: ${event.totalUrls || 0} pagina's gevonden (${event.progress}%)`);
        } else if (event.phase === 'analysis') {
          setAnalysisProgress(event.progress, event.branding);
          setStatusText(`Analyse: content categoriseren (${event.progress}%)`);
        } else if (event.phase === 'structuring') {
          setStructuringProgress(event.progress);
          setStatusText(`Structurering: knowledge tree opbouwen (${event.progress}%)`);
        }
        break;
      case 'page-start':
        addPageStart(event.url, event.index, event.total);
        setStatusText(`Scraping ${event.index + 1}/${event.total}: ${event.url}`);
        break;
      case 'page-done':
        addPageDone(event.url, event.title, event.category, event.index, event.total);
        setStatusText(`✓ ${event.title} [${event.category}] (${event.index + 1}/${event.total})`);
        break;
      case 'page-error':
        addPageError(event.url, event.error, event.index, event.total);
        setStatusText(`✗ ${event.url} — ${event.error}`);
        break;
      case 'complete':
        setStatusText(`Voltooid: ${event.pages.length} pagina's gevonden`);
        setCrawlComplete(event.pages, event.branding);
        break;
      case 'error':
        setStatusText(`Fout: ${event.message}`);
        setCrawlError();
        break;
    }
  }, [setDiscoveryProgress, addPageStart, addPageDone, addPageError, setAnalysisProgress, setStructuringProgress, setCrawlComplete]);

  useEffect(() => {
    if (crawlStarted.current) return;
    crawlStarted.current = true;

    startCrawl();
    setStatusText(`Crawling ${url}...`);

    const abortController = new AbortController();
    abortRef.current = abortController;

    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let cursor = 0;

    // Start crawl via POST, then poll for events via GET
    (async () => {
      try {
        const res = await fetch('/api/admin/crawl', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url }),
          signal: abortController.signal,
        });

        if (!res.ok) {
          console.error('[crawl] POST failed:', res.status);
          setCrawlError();
          return;
        }

        const { crawlId } = await res.json();
        setStatusText(`Crawl gestart, events ophalen...`);

        // Poll every 1s for new events
        pollTimer = setInterval(async () => {
          try {
            const pollRes = await fetch(`/api/admin/crawl?id=${crawlId}&after=${cursor}`, {
              signal: abortController.signal,
            });
            if (!pollRes.ok) return;

            const { events, done, total } = await pollRes.json();

            for (const event of events as CrawlEvent[]) {
              handleEvent(event);
            }
            cursor = total;

            if (done && pollTimer) {
              clearInterval(pollTimer);
              pollTimer = null;
            }
          } catch (err) {
            if ((err as Error).name === 'AbortError') return;
            // Network glitch — keep polling, don't crash
          }
        }, 1000);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        console.error('[crawl] Start failed:', err);
        setCrawlError();
      }
    })();

    return () => {
      abortController.abort();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCancel = () => {
    abortRef.current?.abort();
    const s = useOnboardingStore.getState();
    if (s.pages.length > 0 && s.branding) {
      // We have partial results — go to brand review
      setCrawlComplete(s.pages, s.branding);
    } else {
      // No results — go back to URL input so user can try again or close
      useOnboardingStore.getState().reset();
      useOnboardingStore.getState().open();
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
    { key: 'discovery', label: 'Ontdekken', progress: discoveryProgress, detail: totalUrls > 0 ? `${totalUrls} pagina's gevonden` : undefined },
    { key: 'scraping', label: 'Ophalen', progress: scrapingProgress, detail: totalUrls > 0 ? `${pagesScraped} / ${totalUrls} pagina's opgehaald` : undefined },
    { key: 'analysis', label: 'Analyseren', progress: analysisProgress, detail: analysisProgress > 0 ? 'Content categoriseren & omzetten naar Markdown' : undefined },
    { key: 'structuring', label: 'Structureren', progress: structuringProgress, detail: structuringProgress > 0 ? 'Kennisbank opbouwen' : undefined },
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

      {/* Live status */}
      <div className="rounded-[var(--radius)] border bg-muted/30 px-[0.75rem] py-[0.5rem]">
        <p className="text-[0.8125rem] text-foreground truncate">{statusText}</p>
        <p className="text-[0.6875rem] text-muted-foreground">{eventsReceived} events ontvangen</p>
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
      {pagesFailed > 0 && !isError && (
        <p className="text-[0.75rem] text-destructive">
          {pagesFailed} pagina{pagesFailed !== 1 ? 's' : ''} mislukt
        </p>
      )}

      {/* Error state — clear recovery options */}
      {isError && (
        <div className="rounded-[var(--radius)] border border-destructive/40 bg-destructive/5 px-[0.75rem] py-[0.625rem] space-y-[0.625rem]">
          <p className="text-[0.8125rem] font-medium text-destructive">Crawl mislukt</p>
          <p className="text-[0.75rem] text-muted-foreground">
            {pagesScraped > 0
              ? `${pagesScraped} pagina${pagesScraped !== 1 ? "'s" : ''} opgehaald vóór de fout. Je kunt doorgaan met deze resultaten of opnieuw proberen.`
              : 'Er konden geen pagina\'s worden opgehaald. Controleer de URL en probeer opnieuw.'}
          </p>
          <div className="flex gap-[0.5rem] flex-wrap">
            {pagesScraped > 0 && (
              <Button
                variant="default"
                size="sm"
                onClick={handleCancel}
                className="gap-[0.375rem]"
              >
                <Check className="h-[0.875rem] w-[0.875rem]" />
                Gebruik {pagesScraped} pagina{pagesScraped !== 1 ? "'s" : ''}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                abortRef.current?.abort();
                useOnboardingStore.getState().reset();
                useOnboardingStore.getState().open();
              }}
              className="gap-[0.375rem]"
            >
              Probeer opnieuw
            </Button>
          </div>
        </div>
      )}

      {/* Cancel button — visible during active crawl */}
      {!isDone && !isError && (
        <Button variant="outline" size="sm" onClick={handleCancel} className="self-center gap-[0.375rem]">
          <StopCircle className="h-[0.875rem] w-[0.875rem]" />
          Stop & ga door met huidige resultaten
        </Button>
      )}
    </div>
  );
}
