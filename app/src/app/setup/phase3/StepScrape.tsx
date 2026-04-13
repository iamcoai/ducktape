'use client';

/**
 * Phase 3 Step 6 — Website scrape with Co-CEO hosting.
 *
 * For website path: calls POST /api/admin/crawl SSE endpoint, shows progress.
 * For manual path: skips directly to next step.
 */

import { useEffect, useState } from 'react';
import { Globe, Loader2, Check, ArrowRight, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSetupStore } from '@/lib/stores/setup-store';

export function StepScrape({ onNext }: { onNext: () => void }) {
  const { websiteUrl, inputMethod, setScrapeStatus, setScrapeData, scrapeStatus } = useSetupStore();
  const [pagesFound, setPagesFound] = useState(0);
  const [pagesScraped, setPagesScraped] = useState(0);
  const [statusText, setStatusText] = useState('Starten...');

  // Skip for manual path
  useEffect(() => {
    if (inputMethod === 'manual' || !websiteUrl) {
      setScrapeStatus('skipped');
    }
  }, [inputMethod, websiteUrl, setScrapeStatus]);

  // Auto-start scrape
  useEffect(() => {
    if (scrapeStatus !== 'idle' || !websiteUrl) return;

    setScrapeStatus('running');
    setStatusText('Website ontdekken...');

    const controller = new AbortController();

    (async () => {
      try {
        const res = await fetch('/api/admin/crawl', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: websiteUrl, maxPages: 20 }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          setScrapeStatus('error');
          setStatusText('Scrape mislukt');
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        const pages: unknown[] = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            try {
              const event = JSON.parse(line.slice(6));

              if (event.type === 'discovery' || event.type === 'discovered') {
                setPagesFound(event.total || event.urls?.length || pagesFound + 1);
                setStatusText(`${event.total || '?'} pagina's gevonden`);
              } else if (event.type === 'scraped' || event.type === 'page') {
                setPagesScraped((n) => n + 1);
                if (event.page || event.data) pages.push(event.page || event.data);
                setStatusText(`${pagesScraped + 1}/${pagesFound} pagina's gelezen`);
              } else if (event.type === 'complete' || event.type === 'done') {
                setScrapeData(pages);
                setScrapeStatus('done');
                setStatusText('Website geanalyseerd');
              } else if (event.type === 'error') {
                setScrapeStatus('error');
                setStatusText(event.message || 'Scrape mislukt');
              }
            } catch { /* skip parse errors */ }
          }
        }

        // If we get here without a 'complete' event, still save what we have
        if (pages.length > 0 && useSetupStore.getState().scrapeStatus === 'running') {
          setScrapeData(pages);
          setScrapeStatus('done');
          setStatusText('Website geanalyseerd');
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setScrapeStatus('error');
          setStatusText('Scrape mislukt');
        }
      }
    })();

    return () => controller.abort();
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

  return (
    <div className="sf-card mx-auto max-w-[28rem] p-[2rem] text-center">
      <div className="mb-[0.75rem] flex justify-center">
        <div className="flex h-[3rem] w-[3rem] items-center justify-center rounded-full bg-[var(--brand-primary-15)]">
          {scrapeStatus === 'done' ? (
            <Check className="h-[1.5rem] w-[1.5rem] text-emerald-500" />
          ) : scrapeStatus === 'error' ? (
            <Globe className="h-[1.5rem] w-[1.5rem] text-red-500" />
          ) : (
            <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-[var(--brand-primary)]" />
          )}
        </div>
      </div>

      <h2 className="sf-heading text-[1.25rem]">
        {scrapeStatus === 'done'
          ? 'Website geanalyseerd'
          : scrapeStatus === 'error'
            ? 'Scrape mislukt'
            : 'Website wordt bekeken...'}
      </h2>

      <p className="mt-[0.25rem] text-[0.875rem] text-zinc-500">
        {statusText}
      </p>

      {/* Progress bar */}
      {scrapeStatus === 'running' && pagesFound > 0 && (
        <div className="mt-[1rem]">
          <div className="h-[0.25rem] overflow-hidden rounded-full bg-zinc-200">
            <div
              className="h-full rounded-full bg-[var(--brand-primary)] transition-all duration-500"
              style={{ width: `${pagesFound > 0 ? (pagesScraped / pagesFound) * 100 : 0}%` }}
            />
          </div>
          <div className="mt-[0.375rem] flex justify-between text-[0.6875rem] text-zinc-400">
            <span>{pagesScraped} gelezen</span>
            <span>{pagesFound} gevonden</span>
          </div>
        </div>
      )}

      {(scrapeStatus === 'done' || scrapeStatus === 'error') && (
        <Button className="mt-[1.5rem] gap-[0.5rem]" onClick={onNext}>
          {scrapeStatus === 'done' ? 'Verder met je team' : 'Ga toch verder'}
          <ArrowRight className="h-[0.875rem] w-[0.875rem]" />
        </Button>
      )}
    </div>
  );
}
