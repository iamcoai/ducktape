'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bot, Crown, Search, Users, Sparkles, Shield, Clock, Zap,
} from 'lucide-react';
import {
  FOUNDERS,
  SPECIALISTS,
  DEV_TEAM,
  type Founder,
  type Specialist,
  type TeamColor,
} from '@/lib/onboard/team';

type CharacterEntry = (Founder | Specialist) & { isFounder: boolean };

type AgentRow = {
  id: string;
  name: string;
  role: string;
  status: string;
  heartbeatEnabled: boolean;
};

type MergedCard = {
  character: CharacterEntry | null;
  agent: AgentRow | null;
};

type AgentFilter = 'alle' | 'founders' | 'specialisten' | 'dev-team' | 'actief' | 'idle';

const ALL_CHARACTERS: CharacterEntry[] = [
  ...FOUNDERS.map((f) => ({ ...f, isFounder: true })),
  ...SPECIALISTS.map((s) => ({ ...s, isFounder: false, kind: undefined as never })),
  ...DEV_TEAM.map((d) => ({ ...d, isFounder: false, kind: undefined as never })),
];

const DEFAULT_COLOR: TeamColor = { dominant: '#71717A', secondary: '#A1A1AA', accent: '#D4D4D8' };

const SIDEBAR_ITEMS: { id: AgentFilter; label: string; icon: typeof Users; color: string }[] = [
  { id: 'alle', label: 'Alle', icon: Users, color: '#3BA7E0' },
  { id: 'founders', label: 'Co-Founders', icon: Crown, color: '#8B5CF6' },
  { id: 'specialisten', label: 'Specialisten', icon: Sparkles, color: '#22C55E' },
  { id: 'actief', label: 'Actief', icon: Zap, color: '#F59E0B' },
  { id: 'idle', label: 'Idle', icon: Clock, color: '#94A3B8' },
];

function normalizeStatus(s?: string | null): string {
  return (s ?? 'idle').toLowerCase();
}

function statusLabel(s: string): string {
  const map: Record<string, string> = { idle: 'Idle', active: 'Actief', running: 'Bezig', paused: 'Gepauzeerd', error: 'Fout' };
  return map[s] ?? s.charAt(0).toUpperCase() + s.slice(1);
}

function statusDotColor(s: string): string {
  if (['active', 'running', 'idle'].includes(s)) return '#22C55E';
  if (s === 'paused') return '#FACC15';
  if (s === 'error') return '#EF4444';
  return '#94A3B8';
}

export default function AgentsPage() {
  const [filter, setFilter] = useState<AgentFilter>('alle');
  const [search, setSearch] = useState('');
  const [agents, setAgents] = useState<AgentRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/agents')
      .then((r) => r.json())
      .then((data) => { setAgents(Array.isArray(data) ? data : []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const cards: MergedCard[] = useMemo(() => {
    const used = new Set<string>();
    const charCards: MergedCard[] = ALL_CHARACTERS.map((char) => {
      const matched = agents.find((a) => {
        if (used.has(a.id)) return false;
        return a.name.toLowerCase() === char.name.toLowerCase() || a.name.toLowerCase().includes(char.name.toLowerCase());
      });
      if (matched) used.add(matched.id);
      return { character: char, agent: matched ?? null };
    });
    const unmatched: MergedCard[] = agents.filter((a) => !used.has(a.id)).map((a) => ({ character: null, agent: a }));
    return [...charCards, ...unmatched];
  }, [agents]);

  const filtered = useMemo(() => {
    let list = cards;
    if (filter === 'founders') list = list.filter((c) => c.character?.isFounder);
    else if (filter === 'specialisten') list = list.filter((c) => c.character && !c.character.isFounder);
    else if (filter === 'actief') list = list.filter((c) => c.agent && ['active', 'running', 'idle'].includes(normalizeStatus(c.agent.status)));
    else if (filter === 'idle') list = list.filter((c) => !c.agent || normalizeStatus(c.agent.status) === 'idle');

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((c) => {
        const name = c.character?.name ?? c.agent?.name ?? '';
        const role = c.character?.role ?? c.agent?.role ?? '';
        return name.toLowerCase().includes(q) || role.toLowerCase().includes(q);
      });
    }
    return list;
  }, [cards, filter, search]);

  const totalAgents = agents.length;
  const activeCount = agents.filter((a) => ['active', 'running', 'idle'].includes(normalizeStatus(a.status))).length;
  const founderCount = cards.filter((c) => c.character?.isFounder).length;
  const specialistCount = cards.filter((c) => c.character && !c.character.isFounder).length;

  return (
    <div className="flex h-[calc(100vh-3rem)]">
      {/* ══ SIDEBAR ══ */}
      <div className="w-[16rem] shrink-0 border-r border-[#E2E8F0] bg-white/80 backdrop-blur-sm flex flex-col">
        <div className="p-[1.25rem] pb-[0.75rem]">
          <h1 className="sf-display text-[1.5rem] text-[#0F172A] flex items-center gap-[0.5rem]">
            <Bot className="h-[1.5rem] w-[1.5rem] text-[#8B5CF6]" />
            AI Team
          </h1>
          <p className="text-[0.8125rem] text-[#94A3B8] mt-[0.25rem]">
            {totalAgents > 0 ? `${totalAgents} teamleden` : '12 AI specialisten'}
          </p>
        </div>

        {/* Search */}
        <div className="px-[0.75rem] mb-[0.5rem]">
          <div className="relative">
            <Search className="absolute left-[0.625rem] top-1/2 h-[0.875rem] w-[0.875rem] -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Zoek teamlid..."
              className="w-full rounded-[0.5rem] border border-[#E2E8F0] bg-white py-[0.5rem] pl-[2rem] pr-[0.75rem] text-[0.8125rem] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#3BA7E0] focus:outline-none transition"
            />
          </div>
        </div>

        <nav className="flex-1 px-[0.75rem] space-y-[0.25rem]">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = filter === item.id;
            const count = item.id === 'alle' ? cards.length
              : item.id === 'founders' ? founderCount
              : item.id === 'specialisten' ? specialistCount
              : item.id === 'actief' ? activeCount
              : cards.length - activeCount;
            return (
              <button
                key={item.id}
                onClick={() => setFilter(item.id)}
                className="w-full flex items-center gap-[0.75rem] px-[1rem] py-[0.75rem] rounded-[0.75rem] text-[0.9375rem] font-semibold transition-all duration-200"
                style={isActive ? {
                  background: `linear-gradient(135deg, ${item.color}15, ${item.color}08)`,
                  color: item.color,
                  boxShadow: `0 0 0 2px ${item.color}20`,
                } : { color: '#64748B' }}
              >
                <div
                  className="w-[2.25rem] h-[2.25rem] rounded-[0.5rem] flex items-center justify-center shrink-0"
                  style={isActive ? { background: `${item.color}20` } : { background: '#F1F5F9' }}
                >
                  <Icon className="h-[1.125rem] w-[1.125rem]" style={{ color: isActive ? item.color : '#94A3B8' }} />
                </div>
                <span className="flex-1 text-left sf-heading">{item.label}</span>
                <span
                  className="inline-flex items-center justify-center min-w-[1.625rem] h-[1.625rem] px-[0.375rem] rounded-[0.5rem] text-[0.75rem] font-black"
                  style={isActive ? { background: item.color, color: 'white' } : { background: '#E2E8F0', color: '#64748B' }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* ══ MAIN CONTENT ══ */}
      <div className="flex-1 min-w-0 overflow-y-auto sf-canvas sf-ctx-agents">
        <div className="px-[1rem] py-[2rem]">

          {/* Hero stats */}
          <div className="flex items-center gap-[1rem] mb-[2rem] sf-animate-in">
            {[
              { label: 'Totaal', value: cards.length, color: '#8B5CF6', icon: Users },
              { label: 'Co-Founders', value: founderCount, color: '#3BA7E0', icon: Crown },
              { label: 'Specialisten', value: specialistCount, color: '#22C55E', icon: Sparkles },
              { label: 'Actief', value: activeCount, color: '#F59E0B', icon: Zap },
            ].map((stat) => {
              const StatIcon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="flex-1 rounded-[1rem] p-[1.25rem]"
                  style={{
                    background: 'rgba(255,255,255,0.75)',
                    backdropFilter: 'blur(16px)',
                    border: `2px solid ${stat.color}15`,
                  }}
                >
                  <div className="flex items-center gap-[0.75rem]">
                    <div
                      className="w-[2.75rem] h-[2.75rem] rounded-[0.75rem] flex items-center justify-center"
                      style={{ background: `linear-gradient(135deg, ${stat.color}20, ${stat.color}08)` }}
                    >
                      <StatIcon className="h-[1.25rem] w-[1.25rem]" style={{ color: stat.color }} />
                    </div>
                    <div>
                      <div
                        className="text-[1.75rem] font-black leading-none"
                        style={{
                          background: `linear-gradient(135deg, ${stat.color}, ${stat.color}CC)`,
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                        }}
                      >{stat.value}</div>
                      <div className="sf-label text-[0.625rem] text-[#94A3B8] mt-[0.125rem]">{stat.label}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Loading */}
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-[1.5rem] gap-y-[1rem]">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-[16rem] animate-pulse rounded-[0.75rem] bg-white/50" />
              ))}
            </div>
          )}

          {/* Agent AVATARFRAME cards */}
          {!loading && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-[1.5rem] gap-y-[1rem]">
              {filtered.map((card, idx) => (
                <AgentAvatarCard key={card.character?.id ?? card.agent?.id ?? idx} card={card} />
              ))}
              {filtered.length === 0 && (
                <div className="col-span-full flex flex-col items-center justify-center py-[4rem]">
                  <Bot className="h-[2.5rem] w-[2.5rem] text-[#94A3B8] mb-[0.75rem]" />
                  <p className="sf-heading text-[1rem] text-[#94A3B8]">Geen teamleden gevonden</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ══ AVATARFRAME Agent Card ══ */
function AgentAvatarCard({ card }: { card: MergedCard }) {
  const { character, agent } = card;
  const color = character?.color ?? DEFAULT_COLOR;
  const isFounder = character?.isFounder ?? false;
  const name = character?.name ?? agent?.name ?? 'Agent';
  const role = character?.role ?? agent?.role ?? '';
  const tagline = character?.tagline ?? '';
  const title = character?.title ?? '';
  const image = character?.id ? `/api/team-image/${character.id}` : null;
  const status = normalizeStatus(agent?.status);
  const hasAgent = !!agent;
  const linkHref = character ? `/agents/team/${character.id}` : agent ? `/agents/${agent.id}` : '#';
  const dotColor = statusDotColor(status);

  return (
    <Link href={linkHref} className="block no-underline">
      <div
        className="group flex overflow-hidden transition-all duration-300 hover:translate-y-[-0.25rem] rounded-[0.75rem]"
        style={{
          background: 'rgba(255,255,255,0.82)',
          backdropFilter: 'blur(24px)',
          border: `2px solid ${color.dominant}25`,
          transform: 'skewX(-3deg)',
          boxShadow: `0 0.25rem 1.5rem ${color.dominant}12`,
          minHeight: '16rem',
        }}
      >
        {/* ── LEFT: PORTRAIT ── */}
        <div
          className="w-[12rem] shrink-0 relative overflow-hidden"
          style={{ background: `linear-gradient(180deg, ${color.dominant}20, ${color.dominant}08)` }}
        >
          {image ? (
            <img
              src={image}
              alt={name}
              className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.05]"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <Bot className="h-[2.5rem] w-[2.5rem]" style={{ color: color.dominant, opacity: 0.3 }} />
            </div>
          )}
          {/* Bottom gradient + name */}
          <div
            className="absolute bottom-0 left-0 right-0 px-[0.5rem] py-[0.375rem] text-center"
            style={{ background: `linear-gradient(transparent, ${color.dominant}DD)` }}
          >
            <span className="text-[0.9375rem] font-black uppercase tracking-[0.06em] text-white drop-shadow-sm">
              {name}
            </span>
          </div>

          {/* Founder crown */}
          {isFounder && (
            <div
              className="absolute top-[0.375rem] left-[0.375rem] z-10 flex items-center gap-[0.125rem] px-[0.3125rem] py-[0.125rem] rounded-[0.25rem] backdrop-blur"
              style={{ background: 'rgba(255,255,255,0.9)', color: color.dominant }}
            >
              <Crown className="h-[0.5rem] w-[0.5rem]" />
              <span className="text-[0.4375rem] font-black uppercase tracking-[0.1em]">CEO</span>
            </div>
          )}
        </div>

        {/* ── RIGHT: CONTENT (counter-skew) ── */}
        <div className="flex-1 min-w-0 p-[1.75rem]" style={{ transform: 'skewX(3deg)' }}>
          {/* Status + role badges */}
          <div className="flex items-center gap-[0.5rem] mb-[0.5rem] flex-wrap">
            {hasAgent && (
              <span
                className="inline-flex items-center gap-[0.3125rem] px-[0.75rem] py-[0.3125rem] rounded-[0.5rem] text-[0.75rem] font-black uppercase tracking-[0.06em]"
                style={{ background: `${dotColor}15`, color: dotColor }}
              >
                <span className="h-[0.4375rem] w-[0.4375rem] rounded-full" style={{ background: dotColor }} />
                {statusLabel(status)}
              </span>
            )}
            {!hasAgent && (
              <span className="inline-flex px-[0.75rem] py-[0.3125rem] rounded-[0.5rem] text-[0.75rem] font-black uppercase tracking-[0.06em] bg-[#F1F5F9] text-[#94A3B8]">
                Niet gekoppeld
              </span>
            )}
            {isFounder && (
              <span
                className="inline-flex items-center gap-[0.25rem] px-[0.75rem] py-[0.3125rem] rounded-[0.5rem] text-[0.75rem] font-black uppercase"
                style={{ background: `${color.accent}15`, color: color.accent }}
              >
                <Crown className="h-[0.75rem] w-[0.75rem]" />
                Co-Founder
              </span>
            )}
          </div>

          {/* Role */}
          <p className="text-[1rem] font-bold" style={{ color: color.dominant }}>
            {role}
          </p>

          {/* Title */}
          {title && (
            <p className="sf-display text-[1.5rem] text-[#0F172A] leading-tight mt-[0.25rem]">
              &ldquo;{title}&rdquo;
            </p>
          )}

          {/* Tagline */}
          {tagline && (
            <p className="text-[0.9375rem] text-[#64748B] mt-[0.375rem] line-clamp-2 leading-relaxed">
              {tagline}
            </p>
          )}

          {/* Signature moves preview */}
          {character?.signatureMoves && character.signatureMoves.length > 0 && (
            <div className="flex flex-wrap gap-[0.375rem] mt-[0.75rem]">
              {character.signatureMoves.slice(0, 3).map((move) => (
                <span
                  key={move}
                  className="inline-flex px-[0.5rem] py-[0.1875rem] rounded-[0.375rem] text-[0.6875rem] font-semibold"
                  style={{ background: `${color.dominant}10`, color: `${color.dominant}` }}
                >
                  {move}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
