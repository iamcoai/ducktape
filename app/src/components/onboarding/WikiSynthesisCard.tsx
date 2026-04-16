'use client';

/**
 * WikiSynthesisCard — live status banner voor de achtergrond wiki-synthese.
 *
 * Deze kaart pollt `/api/onboarding/seed-documents/status` en toont de voortgang
 * van de 8 specialisten terwijl de gebruiker doorgaat met de workspace. Zodra
 * alle documenten klaar zijn (óf expliciet geskipt wegens onvoldoende data)
 * verdwijnt de kaart automatisch.
 *
 * Verschijnt op dashboard + first-action scherm. Zelf-verbergend wanneer niet
 * van toepassing (complete of nooit gestart).
 */

import { useEffect, useRef, useState } from 'react';
import { FileText, Loader2, Check, SkipForward, ChevronRight } from 'lucide-react';
import Link from 'next/link';

interface SpecialistStatus {
  specialistId: string;
  displayName: string;
  filename: string;
  title: string;
  round: number;
  wordCount: number;
  status: 'pending' | 'done' | 'short';
  updatedAt: string | null;
}

interface StatusResponse {
  complete: number;
  total: number;
  totalWords: number;
  running: boolean;
  allComplete: boolean;
  lastUpdateAt: string | null;
  secondsSinceLastUpdate: number;
  specialists: SpecialistStatus[];
}

const POLL_INTERVAL_MS = 4000;
const STORAGE_KEY_DISMISSED = 'cocreators.wiki-synthesis.dismissedUntil';

export function WikiSynthesisCard() {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [hidden, setHidden] = useState(false);
  const pollRef = useRef<NodeJS.Timeout | null>(null);

  async function fetchStatus() {
    try {
      const res = await fetch('/api/onboarding/seed-documents/status', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as StatusResponse;
      setStatus(data);
    } catch {
      /* network hiccup */
    }
  }

  useEffect(() => {
    // Honor local "dismissed until" (user can close the finished toast)
    try {
      const dismissedUntilRaw = localStorage.getItem(STORAGE_KEY_DISMISSED);
      if (dismissedUntilRaw) {
        const dismissedUntil = parseInt(dismissedUntilRaw, 10);
        if (Date.now() < dismissedUntil) {
          setHidden(true);
        }
      }
    } catch { /* no storage */ }

    fetchStatus();
    pollRef.current = setInterval(fetchStatus, POLL_INTERVAL_MS);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  if (hidden) return null;
  if (!status) return null;

  // Niets te melden — geen enkele wiki doc + niet running → verberg
  if (status.complete === 0 && !status.running && !status.allComplete) {
    return null;
  }

  const percent = Math.round((status.complete / Math.max(status.total, 1)) * 100);
  const isComplete = status.allComplete || (!status.running && status.complete >= 1);
  const isRunning = status.running;

  function dismiss() {
    setHidden(true);
    try {
      // Verberg 24h — nieuwe onboarding geeft nieuwe state
      localStorage.setItem(STORAGE_KEY_DISMISSED, String(Date.now() + 24 * 3600_000));
    } catch { /* ignore */ }
  }

  return (
    <div className="sf-card mb-[1.25rem] p-[1rem]">
      <div className="flex items-start gap-[0.75rem]">
        <div className={`flex h-[2.25rem] w-[2.25rem] shrink-0 items-center justify-center rounded-full ${
          isComplete ? 'bg-emerald-100' : 'bg-[var(--brand-primary-15)]'
        }`}>
          {isComplete
            ? <Check className="h-[1rem] w-[1rem] text-emerald-600" />
            : <Loader2 className="h-[1rem] w-[1rem] animate-spin text-[var(--brand-primary)]" />
          }
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-[0.75rem]">
            <span className="sf-heading text-[0.95rem]">
              {isComplete
                ? 'Je kennisbank is klaar'
                : 'Je AI team bouwt je kennisbank op'
              }
            </span>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="sf-label text-[0.6875rem] text-zinc-500 hover:text-zinc-800"
              aria-label={expanded ? 'Inklappen' : 'Uitklappen'}
            >
              {expanded ? 'Minder' : 'Details'}
              <ChevronRight className={`ml-[0.25rem] inline-block h-[0.75rem] w-[0.75rem] transition-transform ${expanded ? 'rotate-90' : ''}`} />
            </button>
          </div>
          <div className="mt-[0.25rem] text-[0.8125rem] text-zinc-600">
            {isComplete
              ? `${status.complete}/${status.total} specialisten klaar — ${status.totalWords.toLocaleString('nl-NL')} woorden bedrijfskennis beschikbaar.`
              : `${status.complete}/${status.total} specialisten klaar — werkt op de achtergrond, je kunt gewoon doorgaan.`
            }
          </div>

          {/* Progress bar */}
          <div className="mt-[0.5rem] h-[0.25rem] overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${percent}%`,
                background: isComplete
                  ? 'linear-gradient(90deg, #10b981, #059669)'
                  : 'linear-gradient(90deg, var(--brand-primary), var(--brand-accent))',
              }}
            />
          </div>

          {expanded && (
            <div className="mt-[0.75rem] space-y-[0.25rem]">
              {status.specialists.map((s) => (
                <div
                  key={s.specialistId}
                  className="flex items-center gap-[0.5rem] rounded-[0.25rem] px-[0.5rem] py-[0.25rem] text-[0.75rem]"
                >
                  <div className="flex h-[1rem] w-[1rem] shrink-0 items-center justify-center">
                    {s.status === 'done' && <Check className="h-[0.75rem] w-[0.75rem] text-emerald-500" />}
                    {s.status === 'short' && <SkipForward className="h-[0.75rem] w-[0.75rem] text-amber-600" />}
                    {s.status === 'pending' && (
                      isRunning
                        ? <Loader2 className="h-[0.75rem] w-[0.75rem] animate-spin text-zinc-400" />
                        : <div className="h-[0.375rem] w-[0.375rem] rounded-full bg-zinc-300" />
                    )}
                  </div>
                  <span className="flex-1 truncate text-zinc-700">{s.title}</span>
                  <span className="shrink-0 text-zinc-400">{s.displayName}</span>
                  {s.wordCount > 0 && (
                    <span className="sf-mono shrink-0 text-[0.6875rem] text-zinc-500">
                      {s.wordCount.toLocaleString('nl-NL')}w
                    </span>
                  )}
                </div>
              ))}

              <div className="mt-[0.5rem] flex items-center justify-between pt-[0.5rem] border-t border-zinc-100">
                <Link
                  href="/knowledge"
                  className="inline-flex items-center gap-[0.25rem] text-[0.75rem] font-medium text-[var(--brand-primary)] hover:underline"
                >
                  <FileText className="h-[0.75rem] w-[0.75rem]" />
                  Open kennisbank
                </Link>
                {isComplete && (
                  <button
                    type="button"
                    onClick={dismiss}
                    className="text-[0.6875rem] text-zinc-500 hover:text-zinc-800"
                  >
                    Verbergen
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
