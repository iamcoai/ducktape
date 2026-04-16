'use client';

/**
 * Phase 3 Step 6 — Website scrape with real-time activity log.
 *
 * Uses the polling-based crawl API:
 * - POST /api/admin/crawl → { crawlId }
 * - GET /api/admin/crawl?id=xxx&after=N → { events, done, total }
 *
 * Displays a structured activity log inspired by ai-website-cloner-reference:
 * - Phase transitions shown as headers (not repeated per progress tick)
 * - Individual page loads shown with title + category
 * - Progress bar tracks pages scraped vs total
 * - Analysis phase shows percentage not repeated text
 *
 * CrawlEvent types from lib/crawl/types.ts:
 * - { type: 'phase', phase: 'discovery'|'analysis'|'structuring', progress, totalUrls? }
 * - { type: 'page-start', url, index, total }
 * - { type: 'page-done', url, title, category, index, total }
 * - { type: 'page-error', url, error, index, total }
 * - { type: 'complete', pages[], branding }
 * - { type: 'error', message }
 */

import { useEffect, useRef, useState } from 'react';
import { Globe, Loader2, Check, ArrowRight, FileText, AlertCircle, Search, FileCode, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSetupStore } from '@/lib/stores/setup-store';

interface LogEntry {
  time: string;
  text: string;
  type: 'info' | 'success' | 'error' | 'phase' | 'page';
}

function timestamp(): string {
  return new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function StepScrape({ onNext }: { onNext: () => void }) {
  const { websiteUrl, inputMethod, setScrapeStatus, setScrapeData, scrapeStatus } = useSetupStore();
  const [pagesScraped, setPagesScraped] = useState(0);
  const [pagesTotal, setPagesTotal] = useState(0);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [currentPhase, setCurrentPhase] = useState<string>('');
  const lastPhaseRef = useRef<string>('');
  const logRef = useRef<HTMLDivElement>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedRef = useRef(false);

  function addLog(text: string, type: LogEntry['type'] = 'info') {
    setLog((prev) => [...prev, { time: timestamp(), text, type }]);
  }

  // Auto-scroll log to bottom
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [log]);

  // Skip for manual path
  useEffect(() => {
    if (inputMethod === 'manual' || !websiteUrl) {
      setScrapeStatus('skipped');
    }
  }, [inputMethod, websiteUrl, setScrapeStatus]);

  // Start crawl + polling
  useEffect(() => {
    if (startedRef.current || scrapeStatus !== 'idle' || !websiteUrl) return;
    startedRef.current = true;

    setScrapeStatus('running');
    setCurrentPhase('discovery');
    addLog(`🌐 Website ontdekken: ${websiteUrl}`, 'phase');

    let crawlId: string | null = null;
    let eventIndex = 0;

    (async () => {
      try {
        const res = await fetch('/api/admin/crawl', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: websiteUrl }),
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: 'Onbekende fout' }));
          addLog(`Fout: ${err.error || 'Crawl starten mislukt'}`, 'error');
          setScrapeStatus('error');
          return;
        }

        const data = await res.json();
        crawlId = data.crawlId;

        // Poll for events every 600ms
        pollingRef.current = setInterval(async () => {
          if (!crawlId) return;

          try {
            const pollRes = await fetch(`/api/admin/crawl?id=${crawlId}&after=${eventIndex}`);
            if (!pollRes.ok) return;
            const pollData = await pollRes.json();

            for (const event of pollData.events) {
              eventIndex++;
              processEvent(event);
            }

            if (pollData.done && pollData.events.length === 0) {
              if (pollingRef.current) clearInterval(pollingRef.current);
            }
          } catch { /* retry next tick */ }
        }, 600);
      } catch (err) {
        addLog(`Verbinding mislukt: ${(err as Error).message}`, 'error');
        setScrapeStatus('error');
      }
    })();

    function processEvent(event: Record<string, unknown>) {
      switch (event.type) {
        case 'phase': {
          const phase = event.phase as string;
          const progress = event.progress as number;

          // Only log phase TRANSITIONS, not every progress update
          if (phase !== lastPhaseRef.current) {
            lastPhaseRef.current = phase;
            setCurrentPhase(phase);

            if (phase === 'discovery') {
              const totalUrls = event.totalUrls as number | undefined;
              if (totalUrls && totalUrls > 0) {
                setPagesTotal(totalUrls);
                addLog(`📋 ${totalUrls} pagina's gevonden`, 'success');
              }
            } else if (phase === 'analysis') {
              addLog(`🔍 Content analyseren...`, 'phase');
            } else if (phase === 'structuring') {
              addLog(`📦 Structuur opbouwen...`, 'phase');
            }
          }

          // Update discovery totals on any discovery event with totalUrls
          if (phase === 'discovery' && event.totalUrls) {
            const total = event.totalUrls as number;
            if (total > 0) setPagesTotal(total);
          }

          // Track analysis progress silently (update bar, not log)
          if (phase === 'analysis') {
            setAnalysisProgress(progress);
          }

          break;
        }

        case 'page-start': {
          const url = event.url as string;
          const idx = (event.index as number) ?? 0;
          const total = (event.total as number) ?? pagesTotal;
          if (total > 0) setPagesTotal(total);
          addLog(`[${idx}/${total}] ⏳ ${url}`, 'page');
          break;
        }

        case 'page-done': {
          const url = event.url as string;
          const title = event.title as string;
          const category = event.category as string;
          const idx = (event.index as number) ?? 0;
          const total = (event.total as number) ?? pagesTotal;
          setPagesScraped((n) => n + 1);
          if (total > 0) setPagesTotal(total);

          const displayName = title || url;
          const categoryLabel = translateCategory(category);
          addLog(`[${idx}/${total}] ✓ ${displayName} → ${categoryLabel}`, 'success');
          break;
        }

        case 'page-error': {
          const url = event.url as string;
          const error = event.error as string;
          const idx = (event.index as number) ?? 0;
          const total = (event.total as number) ?? pagesTotal;
          addLog(`[${idx}/${total}] ✗ ${url}: ${error}`, 'error');
          break;
        }

        case 'complete': {
          const pages = event.pages as unknown[];
          const branding = event.branding as Record<string, unknown> | undefined;
          const contentBlocks = event.contentBlocks as Record<string, unknown> | undefined;
          const downloadedAssets = (event.downloadedAssets as Array<{ name: string; path: string; src: string }> | undefined) ?? [];

          setScrapeData(pages);
          if (branding || contentBlocks) {
            useSetupStore.getState().setScrapeAssets({
              ...(branding ? { branding } : {}),
              ...(contentBlocks ? { contentBlocks } : {}),
            });
          }
          if (downloadedAssets.length > 0) {
            useSetupStore.getState().setDownloadedAssets(downloadedAssets);
          }

          setScrapeStatus('done');
          addLog(`✅ Klaar! ${pages.length} pagina's geanalyseerd, ${downloadedAssets.length} assets gedownload`, 'success');
          setCurrentPhase('done');
          if (pollingRef.current) clearInterval(pollingRef.current);

          // Persist scrape data + enrichment to backend for seed-sources + seed-documents
          fetch('/api/onboarding/intelligence', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              scrapeData: pages,
              websiteUrl: useSetupStore.getState().websiteUrl,
              scrapeAssets: {
                ...(branding ? { branding } : {}),
                ...(contentBlocks ? { contentBlocks } : {}),
                ...(downloadedAssets.length > 0 ? { downloadedAssets } : {}),
              },
            }),
          }).catch(() => {});
          break;
        }

        case 'error': {
          addLog(`❌ ${event.message}`, 'error');
          setScrapeStatus('error');
          if (pollingRef.current) clearInterval(pollingRef.current);
          break;
        }
      }
    }

    // NOTE: no cleanup here. React 18 strict mode double-mounts would cancel
    // the polling on first unmount, and the startedRef guard prevents the
    // second mount from restarting it. The polling is cleaned up by:
    // - processEvent('complete') → clearInterval
    // - processEvent('error') → clearInterval
    // - Browser navigation (whole component torn down)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Manual/skipped path
  if (scrapeStatus === 'skipped') {
    return (
      <div className="sf-card mx-auto max-w-[28rem] p-[2rem] text-center">
        <div className="mb-[0.75rem] flex justify-center">
          <div className="flex h-[3rem] w-[3rem] items-center justify-center rounded-full bg-zinc-100">
            <FileText className="h-[1.5rem] w-[1.5rem] text-zinc-500" />
          </div>
        </div>
        <h2 className="sf-heading text-[1.25rem]">Handmatig starten</h2>
        <p className="mt-[0.25rem] text-[0.875rem] text-zinc-500">
          Geen website om te analyseren. Je AI team stelt je direct de vragen.
        </p>
        <Button className="mt-[1.5rem] gap-[0.5rem]" onClick={onNext}>
          Start met je team
          <ArrowRight className="h-[0.875rem] w-[0.875rem]" />
        </Button>
      </div>
    );
  }

  const isDone = scrapeStatus === 'done';
  const isError = scrapeStatus === 'error';
  const scrapeProgress = pagesTotal > 0 ? (pagesScraped / pagesTotal) * 100 : 0;

  // Overall progress combines scrape + analysis
  const overallProgress = currentPhase === 'discovery'
    ? Math.min(scrapeProgress * 0.1, 10) // discovery = 0-10%
    : currentPhase === 'analysis' || currentPhase === 'structuring'
      ? 60 + (analysisProgress * 0.4) // analysis = 60-100%
      : isDone
        ? 100
        : Math.min(10 + scrapeProgress * 0.5, 60); // scraping = 10-60%

  return (
    <div className="sf-card mx-auto max-w-[40rem] p-[2rem]">
      {/* Header with phase indicator */}
      <div className="mb-[1rem] flex items-center gap-[0.75rem]">
        <div className="flex h-[2.5rem] w-[2.5rem] shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary-15)]">
          {isDone ? (
            <Check className="h-[1.25rem] w-[1.25rem] text-emerald-500" />
          ) : isError ? (
            <AlertCircle className="h-[1.25rem] w-[1.25rem] text-red-500" />
          ) : (
            <Globe className="h-[1.25rem] w-[1.25rem] animate-pulse text-[var(--brand-primary)]" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="sf-heading text-[1.125rem]">
            {isDone ? 'Website geanalyseerd' : isError ? 'Scrape mislukt' : 'Website wordt bekeken...'}
          </h2>
          <p className="text-[0.75rem] text-zinc-500">
            {isDone
              ? `${pagesScraped} pagina's succesvol verwerkt`
              : phaseLabel(currentPhase, pagesScraped, pagesTotal)}
          </p>
        </div>
        <span className="sf-mono text-[1rem] font-bold text-[var(--brand-primary)]">
          {Math.round(overallProgress)}%
        </span>
      </div>

      {/* Multi-segment progress bar */}
      <div className="mb-[0.75rem] flex h-[0.375rem] gap-[0.125rem] overflow-hidden rounded-full">
        {/* Discovery segment (0-10%) */}
        <div className="flex-[1] overflow-hidden rounded-l-full bg-zinc-200">
          <div
            className="h-full rounded-l-full bg-sky-400 transition-all duration-300"
            style={{ width: currentPhase !== 'discovery' ? '100%' : `${Math.min(scrapeProgress, 100)}%` }}
          />
        </div>
        {/* Scraping segment (10-60%) */}
        <div className="flex-[5] overflow-hidden bg-zinc-200">
          <div
            className="h-full bg-[var(--brand-primary)] transition-all duration-300"
            style={{ width: `${Math.min(scrapeProgress, 100)}%` }}
          />
        </div>
        {/* Analysis segment (60-100%) */}
        <div className="flex-[4] overflow-hidden rounded-r-full bg-zinc-200">
          <div
            className="h-full rounded-r-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${analysisProgress}%` }}
          />
        </div>
      </div>

      {/* Phase labels under progress bar */}
      <div className="mb-[1rem] flex text-[0.5625rem] uppercase tracking-[0.1em]">
        <span className={`flex-[1] ${currentPhase === 'discovery' ? 'font-bold text-sky-600' : 'text-zinc-400'}`}>
          Ontdekken
        </span>
        <span className={`flex-[5] text-center ${!['discovery', 'analysis', 'structuring', 'done'].includes(currentPhase) ? 'font-bold text-[var(--brand-primary)]' : 'text-zinc-400'}`}>
          Pagina's laden ({pagesScraped}/{pagesTotal || '?'})
        </span>
        <span className={`flex-[4] text-right ${['analysis', 'structuring'].includes(currentPhase) ? 'font-bold text-emerald-600' : 'text-zinc-400'}`}>
          Analyseren
        </span>
      </div>

      {/* Activity log */}
      <div
        ref={logRef}
        className="h-[18rem] overflow-y-auto rounded-[0.375rem] border border-zinc-200 bg-[#FAFBFC]"
      >
        {log.length === 0 && (
          <div className="flex h-full items-center justify-center text-[0.8125rem] text-zinc-400">
            <Loader2 className="mr-[0.5rem] h-[0.875rem] w-[0.875rem] animate-spin" />
            Verbinden met crawler...
          </div>
        )}
        <div className="p-[0.625rem] space-y-[0.125rem]">
          {log.map((entry, i) => (
            <div
              key={i}
              className={`flex gap-[0.5rem] rounded-[0.25rem] px-[0.375rem] py-[0.1875rem] font-mono text-[0.6875rem] leading-[1.5] ${
                entry.type === 'error'
                  ? 'bg-red-50 text-red-700'
                  : entry.type === 'success'
                    ? 'text-emerald-700'
                    : entry.type === 'phase'
                      ? 'mt-[0.25rem] bg-[var(--brand-primary-5)] font-semibold text-[var(--brand-primary)]'
                      : entry.type === 'page'
                        ? 'text-zinc-500'
                        : 'text-zinc-600'
              }`}
            >
              <span className="shrink-0 text-zinc-400 select-none">{entry.time}</span>
              <span className="min-w-0 break-all">{entry.text}</span>
            </div>
          ))}
        </div>
        {!isDone && !isError && (
          <div className="sticky bottom-0 flex items-center gap-[0.375rem] border-t border-zinc-100 bg-white/90 px-[1rem] py-[0.375rem] text-[0.6875rem] text-zinc-400 backdrop-blur">
            <Loader2 className="h-[0.625rem] w-[0.625rem] animate-spin" />
            <span>
              {currentPhase === 'discovery' ? 'Pagina\'s ontdekken...'
                : currentPhase === 'analysis' ? `Content analyseren (${analysisProgress}%)...`
                : currentPhase === 'structuring' ? 'Structuur afronden...'
                : `Pagina laden...`}
            </span>
          </div>
        )}
      </div>

      {/* Actions */}
      {(isDone || isError) && (
        <Button className="mt-[1rem] w-full gap-[0.5rem]" onClick={onNext}>
          {isDone ? 'Verder met je team' : 'Ga toch verder'}
          <ArrowRight className="h-[0.875rem] w-[0.875rem]" />
        </Button>
      )}
    </div>
  );
}

function phaseLabel(phase: string, scraped: number, total: number): string {
  switch (phase) {
    case 'discovery': return 'Website structuur ontdekken...';
    case 'analysis': return `Content van ${scraped} pagina's analyseren...`;
    case 'structuring': return 'Resultaten structureren...';
    case 'done': return `${scraped} pagina's verwerkt`;
    default: return total > 0 ? `${scraped}/${total} pagina's geladen` : 'Pagina\'s laden...';
  }
}

function translateCategory(cat: string): string {
  const map: Record<string, string> = {
    homepage: 'Startpagina',
    about: 'Over ons',
    services: 'Diensten',
    products: 'Producten',
    blog: 'Blog',
    contact: 'Contact',
    faq: 'FAQ',
    pricing: 'Prijzen',
    portfolio: 'Portfolio',
    team: 'Team',
    testimonials: 'Reviews',
    privacy: 'Privacy',
    terms: 'Voorwaarden',
    careers: 'Vacatures',
    other: 'Overig',
  };
  return map[cat] || cat;
}
