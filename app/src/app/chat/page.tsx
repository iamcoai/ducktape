'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  MessageSquare, Search, Clock, Trash2, Loader2, Users, Zap,
} from 'lucide-react';
import {
  FOUNDERS,
  SPECIALISTS,
  DEV_TEAM,
  type Founder,
  type Specialist,
} from '@/lib/onboard/team';

type Character = Founder | Specialist;

interface ChatSession {
  id: string;
  title: string;
  model: string;
  createdAt: string;
  updatedAt: string;
}

const ALL_CHARACTERS: Character[] = [...FOUNDERS, ...SPECIALISTS, ...DEV_TEAM];

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'nu';
  if (min < 60) return `${min}m`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}u`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
}

export default function ChatPage() {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set(['alex', 'sanne', 'max', 'mark']));
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');

  // Load chat history
  useEffect(() => {
    fetch('/api/chat?take=30')
      .then((r) => r.json())
      .then((d) => { setSessions(d.sessions ?? []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  function toggleCharacter(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleStart() {
    if (selected.size === 0 || creating) return;
    setCreating(true);
    try {
      const teamIds = Array.from(selected);
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `Gesprek met ${teamIds.map((id) => ALL_CHARACTERS.find((c) => c.id === id)?.name).filter(Boolean).join(', ')}`,
          teamMemberIds: teamIds,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const id = data.id ?? data.session?.id;
        if (id) window.location.href = `/chat/${id}`;
      }
    } finally {
      setCreating(false);
    }
  }

  const filteredSessions = search.trim()
    ? sessions.filter((s) => s.title.toLowerCase().includes(search.toLowerCase()))
    : sessions;

  return (
    <div className="flex h-[calc(100vh-3rem)]">
      {/* ══════ SIDEBAR — Gesprekgeschiedenis ══════ */}
      <div className="w-[16rem] shrink-0 border-r border-[#E2E8F0] bg-white/80 backdrop-blur-sm flex flex-col">
        <div className="p-[1.25rem] pb-[0.75rem]">
          <h2 className="sf-display text-[1.25rem] text-[#0F172A] flex items-center gap-[0.5rem]">
            <MessageSquare className="h-[1.25rem] w-[1.25rem] text-[#3BA7E0]" />
            Gesprekken
          </h2>
        </div>

        {/* Search */}
        <div className="px-[0.75rem] mb-[0.5rem]">
          <div className="relative">
            <Search className="absolute left-[0.625rem] top-1/2 h-[0.75rem] w-[0.75rem] -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Zoek gesprek..."
              className="w-full rounded-[0.5rem] border border-[#E2E8F0] bg-white py-[0.4375rem] pl-[1.75rem] pr-[0.625rem] text-[0.75rem] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#3BA7E0] focus:outline-none transition"
            />
          </div>
        </div>

        {/* Session list */}
        <div className="flex-1 overflow-y-auto px-[0.5rem]">
          {loading && (
            <div className="flex justify-center py-[2rem]">
              <Loader2 className="h-[1.25rem] w-[1.25rem] text-[#3BA7E0] animate-spin" />
            </div>
          )}

          {!loading && filteredSessions.length === 0 && (
            <div className="text-center py-[2rem] px-[1rem]">
              <MessageSquare className="h-[1.5rem] w-[1.5rem] text-[#CBD5E1] mx-auto mb-[0.5rem]" />
              <p className="text-[0.75rem] text-[#94A3B8]">
                {sessions.length === 0 ? 'Nog geen gesprekken' : 'Geen resultaten'}
              </p>
            </div>
          )}

          <div className="space-y-[0.125rem]">
            {filteredSessions.map((s) => (
              <Link
                key={s.id}
                href={`/chat/${s.id}`}
                className="flex items-center gap-[0.5rem] px-[0.75rem] py-[0.5rem] rounded-[0.5rem] text-[0.8125rem] text-[#475569] no-underline hover:bg-[#F1F5F9] transition-colors group"
              >
                <MessageSquare className="h-[0.875rem] w-[0.875rem] text-[#94A3B8] shrink-0" />
                <span className="flex-1 truncate">{s.title || 'Nieuw gesprek'}</span>
                <span className="text-[0.625rem] text-[#CBD5E1] shrink-0">{timeAgo(s.updatedAt)}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Session count */}
        <div className="p-[0.75rem] border-t border-[#F1F5F9] text-[0.625rem] text-[#94A3B8] text-center">
          {sessions.length} gesprek{sessions.length !== 1 ? 'ken' : ''}
        </div>
      </div>

      {/* ══════ MAIN — Character Picker ══════ */}
      <div className="flex-1 min-w-0 overflow-y-auto sf-canvas sf-ctx-chat">
        <div className="px-[2rem] py-[2rem] max-w-[64rem] mx-auto">

          {/* Header */}
          <div className="text-center mb-[2rem] sf-animate-in">
            <h1 className="sf-display text-[2.5rem] text-[#0F172A] mb-[0.5rem]">
              Wie wil je spreken?
            </h1>
            <p className="text-[1.0625rem] text-[#64748B]">
              Selecteer je team en start het gesprek
            </p>
          </div>

          {/* Character Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-[1rem] gap-y-[0.75rem] mb-[2rem]">
            {ALL_CHARACTERS.map((char) => {
              const isSelected = selected.has(char.id);
              const color = char.color;
              const isFounder = FOUNDERS.some((f) => f.id === char.id);

              return (
                <button
                  key={char.id}
                  onClick={() => toggleCharacter(char.id)}
                  className="group text-left transition-all duration-300"
                  style={{ transform: 'skewX(-3deg)' }}
                >
                  <div
                    className="relative overflow-hidden rounded-[0.75rem] transition-all duration-300"
                    style={{
                      background: isSelected ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.6)',
                      border: isSelected ? `3px solid ${color.dominant}` : '2px solid rgba(226,232,240,0.6)',
                      boxShadow: isSelected
                        ? `0 0.5rem 2rem ${color.dominant}20, 0 0 0 1px ${color.dominant}10 inset`
                        : '0 0.125rem 0.5rem rgba(0,0,0,0.03)',
                      minHeight: '14rem',
                    }}
                  >
                    {/* Portrait */}
                    <div className="relative h-[10rem] overflow-hidden">
                      <img
                        src={`/api/team-image/${char.id}`}
                        alt={char.name}
                        className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.05]"
                        style={{ transform: 'skewX(3deg) scale(1.06)' }}
                      />
                      {/* Bottom gradient */}
                      <div
                        className="absolute bottom-0 left-0 right-0 h-[4rem]"
                        style={{
                          background: isSelected
                            ? `linear-gradient(transparent, ${color.dominant}CC)`
                            : 'linear-gradient(transparent, rgba(0,0,0,0.4))',
                        }}
                      />
                      {/* Selected checkmark */}
                      {isSelected && (
                        <div
                          className="absolute top-[0.5rem] right-[0.5rem] w-[1.5rem] h-[1.5rem] rounded-full flex items-center justify-center"
                          style={{ background: color.dominant, boxShadow: `0 0 0.75rem ${color.dominant}50` }}
                        >
                          <Zap className="h-[0.75rem] w-[0.75rem] text-white" />
                        </div>
                      )}
                      {/* Founder badge */}
                      {isFounder && (
                        <div className="absolute top-[0.5rem] left-[0.5rem] px-[0.375rem] py-[0.125rem] rounded-[0.25rem] backdrop-blur text-[0.5rem] font-black uppercase tracking-[0.1em] text-white" style={{ background: 'rgba(0,0,0,0.4)' }}>
                          CEO
                        </div>
                      )}
                      {/* Name on portrait */}
                      <div className="absolute bottom-[0.375rem] left-[0.5rem]" style={{ transform: 'skewX(3deg)' }}>
                        <p className="text-[1rem] font-black uppercase text-white drop-shadow-md">{char.name}</p>
                      </div>
                    </div>

                    {/* Info */}
                    <div className="p-[0.75rem]" style={{ transform: 'skewX(3deg)' }}>
                      <p className="text-[0.6875rem] font-bold uppercase tracking-[0.04em]" style={{ color: color.dominant }}>
                        {char.role}
                      </p>
                      <p className="text-[0.75rem] text-[#64748B] mt-[0.125rem] line-clamp-1">
                        {char.tagline}
                      </p>
                    </div>

                    {/* Unselected overlay */}
                    {!isSelected && (
                      <div className="absolute inset-0 bg-white/20 transition-opacity group-hover:opacity-0" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* ══ START BUTTON — Fortnite CTA ══ */}
          <div className="text-center sf-animate-in">
            <button
              onClick={handleStart}
              disabled={selected.size === 0 || creating}
              className="sf-btn-approve inline-flex items-center gap-[0.75rem] px-[3rem] py-[1.125rem] text-[1.25rem] font-black uppercase tracking-[0.06em] text-white transition-all duration-200 hover:scale-[1.03] active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed"
              style={{
                background: 'linear-gradient(135deg, #3BA7E0, #2563EB)',
                boxShadow: '0 0.5rem 2.5rem rgba(59,167,224,0.35), inset 0 1px 0 rgba(255,255,255,0.25)',
                clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 0.875rem), calc(100% - 0.875rem) 100%, 0 100%)',
              }}
            >
              {creating ? (
                <Loader2 className="h-[1.25rem] w-[1.25rem] animate-spin" />
              ) : (
                <MessageSquare className="h-[1.25rem] w-[1.25rem]" />
              )}
              Start gesprek met {selected.size} medewerker{selected.size !== 1 ? 's' : ''}
            </button>

            <p className="text-[0.8125rem] text-[#94A3B8] mt-[0.75rem]">
              Klik op een medewerker om {selected.size > 0 ? 'toe te voegen of te verwijderen' : 'te selecteren'}
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}
