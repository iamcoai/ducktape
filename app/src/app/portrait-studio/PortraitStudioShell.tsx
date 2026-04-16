'use client';

/**
 * Portrait Studio top-level client component.
 *
 * Layout: Fortnite-style diagonal clipped hero on top, two-column body with
 * RosterList on the left + CharacterEditor on the right. Budget banner pinned
 * at the top-right. Listens to Socket.IO for live variant updates.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { getAllCharacters } from '@/lib/chat/character-routing';
import { TEAM_12_CHARACTER_IDS } from '@/lib/portrait-studio/identity-seeds';
import { RosterList } from './RosterList';
import { CharacterEditor } from './CharacterEditor';
import { BudgetBanner } from './BudgetBanner';
import { FallbackToast } from './FallbackToast';
import { usePortraitSocket, type FallbackEvent } from './hooks/usePortraitSocket';
import { Sparkles } from 'lucide-react';

const qc = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, refetchOnWindowFocus: false },
  },
});

function useProviders() {
  return useQuery({
    queryKey: ['portrait-providers'],
    queryFn: async () => {
      const res = await fetch('/api/portrait-studio/providers');
      if (!res.ok) throw new Error('providers');
      return res.json() as Promise<{
        providers: Array<{
          id: string;
          displayName: string;
          modality: 'image' | 'video';
          configured: boolean;
          capabilities: Record<string, unknown>;
        }>;
        credentials: { openai: boolean; fal: boolean };
      }>;
    },
  });
}

export function PortraitStudioShell(props: { userEmail: string }) {
  return (
    <QueryClientProvider client={qc}>
      <Inner userEmail={props.userEmail} />
    </QueryClientProvider>
  );
}

function Inner(props: { userEmail: string }) {
  const characters = useMemo(
    () => getAllCharacters().filter((c) => TEAM_12_CHARACTER_IDS.includes(c.id)),
    []
  );
  const [selectedId, setSelectedId] = useState<string>(characters[0]?.id ?? 'alex');
  const [fallback, setFallback] = useState<FallbackEvent | null>(null);

  const providers = useProviders();

  const onFallback = useCallback((evt: FallbackEvent) => {
    setFallback(evt);
    // Auto-dismiss after 6 seconds
    setTimeout(() => setFallback((f) => (f?.requestId === evt.requestId ? null : f)), 6000);
  }, []);

  const { connected } = usePortraitSocket({ onFallback });

  useEffect(() => {
    document.title = 'Portret Studio · COCREATORS';
  }, []);

  const selectedChar = characters.find((c) => c.id === selectedId) ?? characters[0]!;
  const openaiReady = !!providers.data?.credentials.openai;
  const falReady = !!providers.data?.credentials.fal;

  return (
    <div className="sf-canvas min-h-screen relative" data-app="portrait-studio">
      {/* Hero */}
      <div className="px-[2rem] pt-[1.5rem]">
        <div
          className="relative overflow-hidden rounded-[1rem] border border-white/40 bg-white/70 backdrop-blur-[12px] shadow-[0_1rem_2rem_rgba(59,167,224,0.12)]"
          style={{ clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 2rem), 2rem 100%, 0 100%)' }}
        >
          <div className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(120% 160% at 90% 10%, rgba(59,167,224,0.15), transparent 60%)',
            }}
          />
          <div className="relative flex items-stretch gap-[1.5rem] p-[1.5rem_2rem]">
            <div className="h-[6rem] w-[6rem] rounded-[0.75rem] overflow-hidden border-2 border-[#3BA7E0]/40 flex-shrink-0">
              <img
                src={`/api/team-image/${selectedChar.id}`}
                alt={selectedChar.name}
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="sf-label text-[#3BA7E0]">Admin app · Portret Studio</p>
              <h1 className="sf-display text-[2.5rem] leading-[1.05] text-slate-900">
                Portret Studio
              </h1>
              <p className="text-slate-600 text-[1rem]">
                Geef je AI team een nieuw gezicht — en een nieuwe stem.
              </p>
            </div>
            <BudgetBanner />
          </div>
          <div className="relative px-[2rem] pb-[1rem] flex flex-wrap gap-[0.75rem] text-[0.8125rem]">
            <ProviderPill
              label="OpenAI gpt-image-1.5"
              ready={openaiReady}
              hint={openaiReady ? 'API key actief' : 'Voeg OpenAI API key toe in Beheer → AI Provider'}
            />
            <ProviderPill
              label="Seedream 4.5 (fal.ai)"
              ready={falReady}
              hint={falReady ? 'fal.ai key actief' : 'Voeg fal.ai API key toe in Beheer → AI Provider'}
            />
            <ProviderPill
              label="Seedance 2.0 (fal.ai)"
              ready={falReady}
              hint={falReady ? 'Intro clips klaar' : 'fal.ai key vereist voor intro clips'}
            />
            <div className="ml-auto flex items-center gap-[0.5rem] text-slate-500">
              <span
                className={`inline-block h-[0.5rem] w-[0.5rem] rounded-full ${
                  connected ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
                aria-label={connected ? 'Live verbinding actief' : 'Verbinding wacht'}
              />
              <span>{connected ? 'Live verbinding' : 'Verbinden…'}</span>
              <span className="mx-[0.25rem]">·</span>
              <span>{props.userEmail}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="mt-[1.5rem] grid grid-cols-[22rem_1fr] gap-[1.5rem] px-[2rem] pb-[4rem]">
        <aside className="sf-card h-fit sticky top-[1rem] max-h-[calc(100vh-2rem)] overflow-y-auto">
          <div className="px-[1rem] py-[0.75rem] border-b border-slate-200/70">
            <p className="sf-label text-slate-500">Team ({characters.length})</p>
            <p className="text-[0.75rem] text-slate-500 mt-[0.125rem]">
              Klik een medewerker om het portret te bewerken.
            </p>
          </div>
          <RosterList
            selectedId={selectedChar.id}
            onSelect={setSelectedId}
          />
        </aside>

        <main className="min-w-0">
          <CharacterEditor
            key={selectedChar.id}
            character={selectedChar}
            openaiReady={openaiReady}
            falReady={falReady}
          />
        </main>
      </div>

      {fallback && (
        <FallbackToast
          event={fallback}
          onClose={() => setFallback(null)}
        />
      )}
    </div>
  );
}

function ProviderPill(props: { label: string; ready: boolean; hint: string }) {
  return (
    <div
      className={`inline-flex items-center gap-[0.375rem] px-[0.625rem] py-[0.25rem] rounded-full border ${
        props.ready
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-amber-50 text-amber-700 border-amber-200'
      }`}
      title={props.hint}
    >
      <Sparkles className="h-[0.75rem] w-[0.75rem]" />
      <span>{props.label}</span>
      <span className="opacity-60">{props.ready ? '●' : '○'}</span>
    </div>
  );
}
