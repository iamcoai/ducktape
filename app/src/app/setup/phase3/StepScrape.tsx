'use client';

/**
 * Phase 3 Step 6 — Website scrape with activity log.
 *
 * Uses the polling-based crawl API:
 * - POST /api/admin/crawl → { crawlId }
 * - GET /api/admin/crawl?id=xxx&after=N → { events, done, total }
 *
 * Shows a real-time activity log so the user sees exactly what's happening.
 */

import { useEffect, useRef, useState } from 'react';
import { Globe, Loader2, Check, ArrowRight, FileText, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSetupStore } from '@/lib/stores/setup-store';

interface LogEntry {
  time: string;
  text: string;
  type: 'info' | 'success' | 'error' | 'phase';
}

export function StepScrape({ onNext }: { onNext: () => void }) {
  const { websiteUrl, inputMethod, setScrapeStatus, setScrapeData, scrapeStatus } = useSetupStore();
  const [pagesFound, setPagesFound] = useState(0);
  const [pagesScraped, setPagesScraped] = useState(0);
  const [pagesTotal, setPagesTotal] = useState(0);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [currentPhase, setCurrentPhase] = useState('');
  const logRef = useRef<HTMLDivElement>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function addLog(text: string, type: LogEntry['type'] = 'info') {
    const time = new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setLog((prev) => [...prev, { time, text, type }]);
  }

  // Auto-scroll log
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
    if (scrapeStatus !== 'idle' || !websiteUrl) return;

    setScrapeStatus('running');
    setCurrentPhase('discovery');
    addLog(`Website ontdekken: ${websiteUrl}`, 'phase');

    let crawlId: string | null = null;
    let eventIndex = 0;
    let stopped = false;

    (async () => {
      try {
        // Start crawl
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
        addLog(`Crawl gestart (${crawlId})`, 'info');

        // Poll for events
        pollingRef.current = setInterval(async () => {
          if (stopped || !crawlId) return;

          try {
            const pollRes = await fetch(`/api/admin/crawl?id=${crawlId}&after=${eventIndex}`);
            if (!pollRes.ok) return;
            const pollData = await pollRes.json();

            for (const event of pollData.events) {
              eventIndex++;
              processEvent(event);
            }

            if (pollData.done && pollData.events.length === 0) {
              // All events processed and crawl is done
              if (pollingRef.current) clearInterval(pollingRef.current);
            }
          } catch { /* retry next tick */ }
        }, 800);
      } catch (err) {
        addLog(`Verbinding mislukt: ${(err as Error).message}`, 'error');
        setScrapeStatus('error');
      }
    })();

    function processEvent(event: Record<string, unknown>) {
      switch (event.type) {
        case 'phase': {
          const phase = event.phase as string;
          setCurrentPhase(phase);
          if (phase === 'discovery') {
            const total = event.totalUrls as number | undefined;
            if (total) {
              setPagesFound(total);
              addLog(`${total} pagina's gevonden`, 'success');
            } else {
              addLog('Website structuur ontdekken...', 'info');
            }
          } else if (phase === 'analysis') {
            addLog('Content analyseren...', 'phase');
          } else if (phase === 'structuring') {
            addLog('Structuur opbouwen...', 'phase');
          }
          break;
        }

        case 'page-start': {
          const url = event.url as string;
          const idx = event.index as number;
          const total = event.total as number;
          setPagesTotal(total);
          const shortUrl = new URL(url).pathname || '/';
          addLog(`[${idx + 1}/${total}] Laden: ${shortUrl}`, 'info');
          break;
        }

        case 'page-done': {
          const url = event.url as string;
          const title = event.title as string;
          const category = event.category as string;
          const idx = event.index as number;
          const total = event.total as number;
          setPagesScraped((n) => n + 1);
          setPagesTotal(total);
          const shortUrl = new URL(url).pathname || '/';
          addLog(`[${idx + 1}/${total}] ✓ ${title || shortUrl} (${category})`, 'success');
          break;
        }

        case 'page-error': {
          const url = event.url as string;
          const error = event.error as string;
          const idx = event.index as number;
          const total = event.total as number;
          const shortUrl = new URL(url).pathname || '/';
          addLog(`[${idx + 1}/${total}] ✗ ${shortUrl}: ${error}`, 'error');
          break;
        }

        case 'complete': {
          const pages = event.pages as unknown[];
          setScrapeData(pages);
          setScrapeStatus('done');
          addLog(`Klaar! ${pages.length} pagina's geanalyseerd`, 'success');
          setCurrentPhase('done');
          if (pollingRef.current) clearInterval(pollingRef.current);
          break;
        }

        case 'error': {
          addLog(`Fout: ${event.message}`, 'error');
          setScrapeStatus('error');
          if (pollingRef.current) clearInterval(pollingRef.current);
          break;
        }
      }
    }

    return () => {
      stopped = true;
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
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
  const progress = pagesTotal > 0 ? (pagesScraped / pagesTotal) * 100 : 0;

  return (
    <div className="sf-card mx-auto max-w-[36rem] p-[2rem]">
      {/* Header */}
      <div className="mb-[1rem] flex items-center gap-[0.75rem]">
        <div className="flex h-[2.5rem] w-[2.5rem] shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary-15)]">
          {isDone ? (
            <Check className="h-[1.25rem] w-[1.25rem] text-emerald-500" />
          ) : isError ? (
            <AlertCircle className="h-[1.25rem] w-[1.25rem] text-red-500" />
          ) : (
            <Loader2 className="h-[1.25rem] w-[1.25rem] animate-spin text-[var(--brand-primary)]" />
          )}
        </div>
        <div className="flex-1">
          <h2 className="sf-heading text-[1.125rem]">
            {isDone ? 'Website geanalyseerd' : isError ? 'Scrape mislukt' : 'Website wordt bekeken...'}
          </h2>
          <p className="text-[0.75rem] text-zinc-500">
            {isDone
              ? `${pagesScraped} pagina's verwerkt`
              : currentPhase === 'discovery'
                ? 'Pagina\'s ontdekken...'
                : `${pagesScraped}/${pagesTotal} pagina's gelezen`}
          </p>
        </div>
        {pagesTotal > 0 && (
          <span className="sf-mono text-[0.875rem] font-semibold text-[var(--brand-primary)]">
            {Math.round(progress)}%
          </span>
        )}
      </div>

      {/* Progress bar */}
      {pagesTotal > 0 && (
        <div className="mb-[1rem] h-[0.25rem] overflow-hidden rounded-full bg-zinc-200">
          <div
            className="h-full rounded-full bg-[var(--brand-primary)] transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {/* Activity log */}
      <div
        ref={logRef}
        className="h-[16rem] overflow-y-auto rounded-[0.375rem] border border-zinc-200 bg-zinc-50 p-[0.75rem] font-mono text-[0.6875rem] leading-[1.6]"
      >
        {log.length === 0 && (
          <div className="flex h-full items-center justify-center text-zinc-400">
            Wachten op events...
          </div>
        )}
        {log.map((entry, i) => (
          <div
            key={i}
            className={`flex gap-[0.5rem] ${
              entry.type === 'error'
                ? 'text-red-600'
                : entry.type === 'success'
                  ? 'text-emerald-700'
                  : entry.type === 'phase'
                    ? 'font-semibold text-[var(--brand-primary)]'
                    : 'text-zinc-600'
            }`}
          >
            <span className="shrink-0 text-zinc-400">{entry.time}</span>
            <span>{entry.text}</span>
          </div>
        ))}
        {!isDone && !isError && (
          <div className="flex items-center gap-[0.375rem] text-zinc-400">
            <Loader2 className="h-[0.625rem] w-[0.625rem] animate-spin" />
            <span>{currentPhase === 'discovery' ? 'Ontdekken...' : 'Laden...'}</span>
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
