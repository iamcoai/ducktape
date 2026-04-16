'use client';

/**
 * Phase 3 Step 7 — Review Step (replaces 8 SpecialistStep screens).
 *
 * Shows a read-only overview of what the scraper extracted:
 * - 12 fixed source documents (from seed-sources)
 * - Downloaded brand assets (logo, hero, colors, fonts)
 *
 * User validates → clicks "Bevestig en bouw mijn bedrijf".
 * No AI input, no forms, no per-specialist field filling.
 */

import { useEffect, useRef, useState } from 'react';
import { FileText, Check, AlertCircle, Loader2, ArrowRight, Image as ImageIcon } from 'lucide-react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { useSetupStore } from '@/lib/stores/setup-store';

interface SourceDocSummary {
  filename: string;
  title: string;
  wordCount: number;
  sourcePageCount: number;
  isEmpty: boolean;
  action: 'created' | 'updated' | 'unchanged';
}

interface SeedResult {
  success: boolean;
  documents: SourceDocSummary[];
  stats: {
    total: number;
    created: number;
    updated: number;
    unchanged: number;
    totalSourcePages: number;
    emptyDocs: number;
  };
}

export function ReviewStep({ onNext }: { onNext: () => void }) {
  const { scrapeData, scrapeAssets, downloadedAssets } = useSetupStore();
  const [status, setStatus] = useState<'idle' | 'seeding' | 'done' | 'error'>('idle');
  const [seedResult, setSeedResult] = useState<SeedResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const startedRef = useRef(false);

  // Auto-trigger seed-sources on mount (strict-mode safe via startedRef)
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    setStatus('seeding');

    (async () => {
      try {
        const res = await fetch('/api/onboarding/seed-sources', { method: 'POST' });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: 'Seed failed' }));
          throw new Error(err.error ?? `HTTP ${res.status}`);
        }
        const data = (await res.json()) as SeedResult;
        setSeedResult(data);
        setStatus('done');
      } catch (err) {
        console.error('[review] seed-sources failed:', err);
        setErrorMsg(err instanceof Error ? err.message : 'Onbekende fout');
        setStatus('error');
      }
    })();
  }, []);

  const totalPages = Array.isArray(scrapeData) ? scrapeData.length : 0;
  const docsFilled = seedResult?.documents.filter((d) => !d.isEmpty).length ?? 0;
  const docsEmpty = seedResult?.documents.filter((d) => d.isEmpty).length ?? 0;
  const totalWords = seedResult?.documents.reduce((sum, d) => sum + d.wordCount, 0) ?? 0;

  return (
    <div className="mx-auto max-w-[56rem]">
      {/* Header */}
      <div className="mb-[1.5rem]">
        <h1 className="sf-heading text-[1.75rem]">Wat we hebben gevonden</h1>
        <p className="text-[0.9375rem] text-zinc-500">
          We hebben je website gescraped en omgezet naar 12 bron-documenten.
          Straks schrijven onze AI specialisten hun analyses hiervan.
        </p>
      </div>

      {/* Seeding loading state */}
      {status === 'seeding' && (
        <div className="sf-card p-[2rem] text-center">
          <Loader2 className="mx-auto mb-[1rem] h-[2rem] w-[2rem] animate-spin text-[var(--brand-primary)]" />
          <p className="text-[0.9375rem] text-zinc-600">
            Bron-documenten aanmaken in je kennisbank...
          </p>
        </div>
      )}

      {/* Error state */}
      {status === 'error' && (
        <div className="sf-card border-red-200 bg-red-50/50 p-[1.5rem]">
          <div className="flex items-start gap-[0.75rem]">
            <AlertCircle className="h-[1.25rem] w-[1.25rem] flex-shrink-0 text-red-600" />
            <div>
              <h3 className="font-medium text-red-900">Er ging iets mis</h3>
              <p className="mt-[0.25rem] text-[0.875rem] text-red-700">{errorMsg}</p>
              <Button
                variant="outline"
                className="mt-[0.75rem]"
                onClick={() => setStatus('idle')}
              >
                Opnieuw proberen
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Success state — main content */}
      {status === 'done' && seedResult && (
        <>
          {/* Summary stats */}
          <div className="grid grid-cols-4 gap-[0.75rem] mb-[1.5rem]">
            <SummaryCard label="Pagina's gescraped" value={totalPages} />
            <SummaryCard label="Bron-documenten" value={`${docsFilled}/12`} />
            <SummaryCard label="Totaal woorden" value={totalWords.toLocaleString('nl-NL')} />
            <SummaryCard label="Assets gedownload" value={downloadedAssets?.length ?? 0} />
          </div>

          {/* Source documents list */}
          <div className="sf-card p-[1.25rem] mb-[1rem]">
            <h2 className="sf-label text-[0.75rem] text-zinc-500 mb-[0.75rem]">
              Bron-documenten in /Kennisbank/Website/
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-[0.5rem]">
              {seedResult.documents.map((doc) => (
                <SourceDocCard key={doc.filename} doc={doc} />
              ))}
            </div>
          </div>

          {/* Brand assets preview */}
          {scrapeAssets && Object.keys(scrapeAssets).length > 0 && (
            <div className="sf-card p-[1.25rem] mb-[1rem]">
              <h2 className="sf-label text-[0.75rem] text-zinc-500 mb-[0.75rem]">
                Brand identiteit
              </h2>
              <BrandAssetsPreview assets={scrapeAssets} downloaded={downloadedAssets ?? []} />
            </div>
          )}

          {/* Empty docs warning */}
          {docsEmpty > 0 && (
            <div className="sf-card border-amber-200 bg-amber-50/30 p-[1rem] mb-[1rem]">
              <div className="flex items-start gap-[0.625rem]">
                <AlertCircle className="h-[1rem] w-[1rem] flex-shrink-0 text-amber-600 mt-[0.125rem]" />
                <p className="text-[0.8125rem] text-amber-900">
                  <strong>{docsEmpty} categorieën zonder content.</strong>{' '}
                  Deze pagina's zijn niet gevonden op je website. Je specialisten schrijven toch
                  een analyse — de ontbrekende secties kun je later handmatig aanvullen.
                </p>
              </div>
            </div>
          )}

          {/* What happens next */}
          <div className="sf-card p-[1.25rem] mb-[1.5rem]">
            <h2 className="sf-label text-[0.75rem] text-zinc-500 mb-[0.75rem]">
              Wat gaat er nu gebeuren?
            </h2>
            <ol className="space-y-[0.5rem] text-[0.875rem] text-zinc-700 list-decimal list-inside">
              <li>8 AI specialisten schrijven elk één analyse-document op basis van hun toegewezen bronnen</li>
              <li>Elke specialist gebruikt ALLEEN de bron-documenten die relevant zijn voor hun expertise</li>
              <li>Documenten komen in je wiki op <code className="bg-zinc-100 px-[0.25rem] rounded">/Wiki/Company/</code></li>
              <li>Je workspace wordt ingericht met afdelingen, CRM, en projecten</li>
              <li>Je AI team wordt geactiveerd met volledige kennis van je bedrijf</li>
            </ol>
          </div>

          {/* CTA */}
          <div className="flex justify-end">
            <Button onClick={onNext} className="gap-[0.5rem]">
              Bevestig en bouw mijn bedrijf
              <ArrowRight className="h-[1rem] w-[1rem]" />
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

/* ================================================================
   Subcomponents
   ================================================================ */

function SummaryCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="sf-card p-[0.875rem]">
      <div className="sf-label text-[0.625rem] text-zinc-500">{label}</div>
      <div className="sf-stat text-[1.5rem]">{value}</div>
    </div>
  );
}

function SourceDocCard({ doc }: { doc: SourceDocSummary }) {
  const Icon = doc.isEmpty ? AlertCircle : FileText;
  const tone = doc.isEmpty
    ? 'text-zinc-400 bg-zinc-50'
    : 'text-zinc-700 bg-white';
  return (
    <div className={`flex items-center gap-[0.625rem] rounded-[0.5rem] border border-zinc-200 p-[0.625rem] ${tone}`}>
      <Icon className="h-[1rem] w-[1rem] flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="text-[0.8125rem] font-medium truncate">{doc.title}</div>
        <div className="text-[0.6875rem] text-zinc-500 truncate">
          {doc.isEmpty
            ? 'Geen content gevonden'
            : `${doc.sourcePageCount} ${doc.sourcePageCount === 1 ? 'pagina' : 'pagina\'s'} · ${doc.wordCount.toLocaleString('nl-NL')} woorden`}
        </div>
      </div>
      {!doc.isEmpty && <Check className="h-[0.875rem] w-[0.875rem] text-emerald-500" />}
    </div>
  );
}

function BrandAssetsPreview({
  assets,
  downloaded,
}: {
  assets: Record<string, unknown>;
  downloaded: Array<{ name: string; path: string; src: string }>;
}) {
  const primary = assets.brandColors as { primary?: string; secondary?: string } | undefined;
  const fonts = assets.fonts as { heading?: string; body?: string } | undefined;
  const logoAsset = downloaded.find((a) => a.name?.toLowerCase().includes('logo'));

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-[0.75rem]">
      {/* Logo */}
      <div className="text-center">
        <div className="sf-label text-[0.625rem] text-zinc-500 mb-[0.375rem]">Logo</div>
        {logoAsset ? (
          <div className="flex h-[3rem] items-center justify-center rounded border border-zinc-200 bg-white p-[0.375rem]">
            <Image
              src={logoAsset.src || `/api/knowledge/download/${encodeURIComponent(logoAsset.path)}`}
              alt="Logo"
              width={80}
              height={32}
              className="max-h-[2rem] w-auto object-contain"
              unoptimized
            />
          </div>
        ) : (
          <div className="flex h-[3rem] items-center justify-center rounded border border-dashed border-zinc-200 text-zinc-400">
            <ImageIcon className="h-[1rem] w-[1rem]" />
          </div>
        )}
      </div>

      {/* Primary color */}
      <div className="text-center">
        <div className="sf-label text-[0.625rem] text-zinc-500 mb-[0.375rem]">Primair</div>
        <div
          className="h-[3rem] rounded border border-zinc-200"
          style={{ backgroundColor: primary?.primary || '#3BA7E0' }}
        />
        <div className="mt-[0.25rem] text-[0.6875rem] font-mono text-zinc-600">
          {primary?.primary || '#3BA7E0'}
        </div>
      </div>

      {/* Secondary color */}
      <div className="text-center">
        <div className="sf-label text-[0.625rem] text-zinc-500 mb-[0.375rem]">Secundair</div>
        <div
          className="h-[3rem] rounded border border-zinc-200"
          style={{ backgroundColor: primary?.secondary || '#8B5CF6' }}
        />
        <div className="mt-[0.25rem] text-[0.6875rem] font-mono text-zinc-600">
          {primary?.secondary || '#8B5CF6'}
        </div>
      </div>

      {/* Fonts */}
      <div className="text-center">
        <div className="sf-label text-[0.625rem] text-zinc-500 mb-[0.375rem]">Fonts</div>
        <div className="flex h-[3rem] flex-col items-center justify-center rounded border border-zinc-200 bg-white px-[0.25rem]">
          <div className="text-[0.75rem] font-semibold truncate max-w-full">
            {fonts?.heading || 'Standaard'}
          </div>
          <div className="text-[0.6875rem] text-zinc-500 truncate max-w-full">
            {fonts?.body || 'Standaard'}
          </div>
        </div>
      </div>
    </div>
  );
}
