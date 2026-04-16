'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft, Bot, Crown, Zap, FolderKanban, CheckCircle2,
  Clock, XCircle, Loader2, BookOpen, Target, Brain, MessageSquare,
  Shield, Sparkles, Users,
} from 'lucide-react';
import {
  FOUNDERS,
  SPECIALISTS,
  DEV_TEAM,
  type Founder,
  type Specialist,
} from '@/lib/onboard/team';

type Character = Founder | Specialist;

interface TaskRow {
  id: string;
  task: string;
  label: string | null;
  status: string;
  priority: string;
  progress: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

interface ProjectRow {
  id: string;
  name: string;
  status: string;
  description: string | null;
  role: string;
}

interface TeamData {
  characterId: string;
  soulTemplate: string | null;
  agent: { id: string; name: string; status: string; role: string; model: string; heartbeatEnabled: boolean } | null;
  tasks: TaskRow[];
  projects: ProjectRow[];
  counts: { tasks: number; approvals: number; projects: number };
}

const ALL = [...FOUNDERS, ...SPECIALISTS, ...DEV_TEAM];
const STATUS_COLORS: Record<string, { color: string; label: string }> = {
  QUEUED: { color: '#F59E0B', label: 'In wachtrij' },
  RUNNING: { color: '#3BA7E0', label: 'Bezig' },
  SUCCEEDED: { color: '#22C55E', label: 'Voltooid' },
  FAILED: { color: '#EF4444', label: 'Mislukt' },
  CANCELLED: { color: '#94A3B8', label: 'Geannuleerd' },
};

function parseSoulSections(md: string): Record<string, string> {
  const sections: Record<string, string> = {};
  const lines = md.split('\n');
  let currentKey = '';
  let currentLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith('## ')) {
      if (currentKey) sections[currentKey] = currentLines.join('\n').trim();
      currentKey = line.replace('## ', '').trim();
      currentLines = [];
    } else if (currentKey) {
      currentLines.push(line);
    }
  }
  if (currentKey) sections[currentKey] = currentLines.join('\n').trim();
  return sections;
}

function parseTraitLine(line: string): { name: string; value: number }[] {
  return line.split(' · ').map((part) => {
    const match = part.trim().match(/^(.+?)\s+(\d+)$/);
    return match ? { name: match[1], value: parseInt(match[2]) } : null;
  }).filter(Boolean) as { name: string; value: number }[];
}

export default function TeamMemberPage() {
  const params = useParams();
  const characterId = params.characterId as string;
  const [data, setData] = useState<TeamData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'profiel' | 'taken' | 'projecten'>('profiel');

  const character = useMemo(() => ALL.find((c) => c.id === characterId), [characterId]);
  const isFounder = FOUNDERS.some((f) => f.id === characterId);
  const color = character?.color ?? { dominant: '#3BA7E0', secondary: '#6EC1E4', accent: '#8B5CF6' };

  useEffect(() => {
    fetch(`/api/agents/team/${characterId}`)
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [characterId]);

  const soul = useMemo(() => data?.soulTemplate ? parseSoulSections(data.soulTemplate) : {}, [data?.soulTemplate]);

  // Parse traits from soul
  const traits = useMemo(() => {
    const traitSection = soul['TRAITS (62 trait archetype, 0-20 schaal)'] ?? '';
    const allTraits: { name: string; value: number; layer: string }[] = [];
    let currentLayer = '';
    for (const line of traitSection.split('\n')) {
      if (line.startsWith('### ')) currentLayer = line.replace('### ', '').trim();
      else if (line.includes(' · ')) {
        for (const t of parseTraitLine(line)) {
          allTraits.push({ ...t, layer: currentLayer });
        }
      }
    }
    return allTraits;
  }, [soul]);

  const topTraits = useMemo(() => [...traits].sort((a, b) => b.value - a.value).slice(0, 8), [traits]);

  if (!character) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-3rem)]">
        <p className="sf-heading text-[1rem] text-[#94A3B8]">Karakter niet gevonden</p>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-3rem)] overflow-y-auto sf-canvas sf-ctx-agents">
      <div className="px-[1.5rem] py-[1.5rem]">

        {/* ══ BACK + HEADER ══ */}
        <Link href="/agents" className="inline-flex items-center gap-[0.375rem] text-[0.875rem] text-[#64748B] no-underline hover:text-[#0F172A] mb-[1rem] transition-colors">
          <ArrowLeft className="h-[1rem] w-[1rem]" />
          Terug naar team
        </Link>

        {/* ══ HERO — AVATARFRAME ══ */}
        <div
          className="group flex overflow-hidden rounded-[0.75rem] mb-[1.5rem] sf-animate-in"
          style={{
            background: 'rgba(255,255,255,0.82)',
            backdropFilter: 'blur(24px)',
            border: `2px solid ${color.dominant}25`,
            transform: 'skewX(-3deg)',
            boxShadow: `0 0.5rem 2.5rem ${color.dominant}10`,
            minHeight: '18rem',
          }}
        >
          {/* Portrait — BIG */}
          <div
            className="w-[16rem] shrink-0 relative overflow-hidden"
            style={{ background: `linear-gradient(180deg, ${color.dominant}20, ${color.dominant}05)` }}
          >
            <img
              src={`/api/team-image/${character.id}`}
              alt={character.name}
              className="absolute inset-0 w-full h-full object-cover object-top"
            />
            <div
              className="absolute bottom-0 left-0 right-0 px-[0.75rem] py-[0.75rem] text-center"
              style={{ background: `linear-gradient(transparent, ${color.dominant}DD)` }}
            >
              {isFounder && (
                <span className="inline-flex items-center gap-[0.25rem] text-[0.5625rem] font-black uppercase tracking-[0.1em] text-white/70 mb-[0.125rem]">
                  <Crown className="h-[0.5rem] w-[0.5rem]" /> Co-Founder
                </span>
              )}
              <div className="text-[1.25rem] font-black uppercase tracking-[0.04em] text-white">{character.name}</div>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0 p-[2rem]" style={{ transform: 'skewX(3deg)' }}>
            <div className="flex items-center gap-[0.5rem] mb-[0.5rem]">
              <span
                className="inline-flex items-center gap-[0.25rem] px-[0.75rem] py-[0.25rem] rounded-[0.5rem] text-[0.75rem] font-black uppercase tracking-[0.06em]"
                style={{ background: `${color.dominant}15`, color: color.dominant }}
              >
                {character.role}
              </span>
              {data?.agent && (
                <span
                  className="inline-flex items-center gap-[0.25rem] px-[0.5rem] py-[0.25rem] rounded-[0.375rem] text-[0.6875rem] font-bold uppercase"
                  style={{ background: '#22C55E15', color: '#22C55E' }}
                >
                  <span className="h-[0.375rem] w-[0.375rem] rounded-full bg-[#22C55E]" />
                  {data.agent.status}
                </span>
              )}
            </div>

            <h1 className="sf-display text-[2.25rem] text-[#0F172A] leading-none mb-[0.25rem]">
              &ldquo;{character.title}&rdquo;
            </h1>
            <p className="text-[1.125rem] text-[#64748B] italic mb-[0.75rem]">{character.tagline}</p>

            {/* Stats bar (founders only) */}
            {'stats' in character && (character as Founder).stats && (
              <div className="flex gap-[1.5rem] mb-[0.75rem]">
                {(character as Founder).stats.map((stat) => (
                  <div key={stat.label}>
                    <div
                      className="text-[1.5rem] font-black leading-none"
                      style={{
                        background: `linear-gradient(135deg, ${color.dominant}, ${color.accent})`,
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                      }}
                    >{stat.value}</div>
                    <div className="sf-label text-[0.5625rem] text-[#94A3B8]">{stat.label}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Signature moves */}
            <div className="flex flex-wrap gap-[0.375rem]">
              {character.signatureMoves.map((move) => (
                <span
                  key={move}
                  className="inline-flex px-[0.625rem] py-[0.25rem] rounded-[0.375rem] text-[0.75rem] font-semibold"
                  style={{ background: `${color.dominant}10`, color: color.dominant }}
                >
                  {move}
                </span>
              ))}
            </div>

            {/* KPI strip */}
            {data && (
              <div className="flex gap-[1.5rem] mt-[1rem]">
                {[
                  { label: 'Taken', value: data.counts.tasks, icon: Zap },
                  { label: 'Projecten', value: data.counts.projects, icon: FolderKanban },
                  { label: 'Goedkeuringen', value: data.counts.approvals, icon: Shield },
                ].map((s) => {
                  const I = s.icon;
                  return (
                    <div key={s.label} className="flex items-center gap-[0.375rem]">
                      <I className="h-[0.875rem] w-[0.875rem] text-[#94A3B8]" />
                      <span className="text-[0.875rem] font-bold text-[#0F172A]">{s.value}</span>
                      <span className="text-[0.75rem] text-[#94A3B8]">{s.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ══ TAB NAV ══ */}
        <div className="flex gap-[0.25rem] mb-[1.5rem]">
          {([
            { id: 'profiel' as const, label: 'Profiel', icon: Brain },
            { id: 'taken' as const, label: 'Taken', icon: Zap },
            { id: 'projecten' as const, label: 'Projecten', icon: FolderKanban },
          ]).map((tab) => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="inline-flex items-center gap-[0.375rem] px-[1.25rem] py-[0.625rem] text-[0.875rem] font-bold uppercase tracking-[0.04em] transition-all duration-200"
                style={isActive ? {
                  background: `linear-gradient(135deg, ${color.dominant}15, ${color.dominant}08)`,
                  color: color.dominant,
                  borderBottom: `3px solid ${color.dominant}`,
                  clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 0.375rem), calc(100% - 0.375rem) 100%, 0 100%)',
                } : {
                  color: '#94A3B8',
                  clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 0.375rem), calc(100% - 0.375rem) 100%, 0 100%)',
                }}
              >
                <TabIcon className="h-[1rem] w-[1rem]" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {loading && (
          <div className="flex items-center justify-center py-[4rem]">
            <Loader2 className="h-[2rem] w-[2rem] animate-spin" style={{ color: color.dominant }} />
          </div>
        )}

        {/* ══ PROFIEL TAB ══ */}
        {!loading && activeTab === 'profiel' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-[1rem] sf-animate-in">

            {/* CV / Bio */}
            {(soul['MIJN CV'] || character.experience) && (
              <div
                className="rounded-[0.75rem] p-[1.5rem]"
                style={{
                  background: 'rgba(255,255,255,0.75)',
                  backdropFilter: 'blur(16px)',
                  border: `2px solid ${color.dominant}10`,
                }}
              >
                <div className="flex items-center gap-[0.5rem] mb-[1rem]">
                  <BookOpen className="h-[1.125rem] w-[1.125rem]" style={{ color: color.dominant }} />
                  <h2 className="sf-heading text-[1rem] text-[#0F172A]">CV</h2>
                </div>
                {soul['MIJN CV'] ? (
                  <div className="space-y-[0.375rem]">
                    {soul['MIJN CV'].split('\n').filter((l) => l.startsWith('- ')).map((line, i) => (
                      <p key={i} className="text-[0.8125rem] text-[#475569] leading-relaxed pl-[0.75rem]" style={{ borderLeft: `2px solid ${color.dominant}20` }}>
                        {line.replace('- ', '')}
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="text-[0.875rem] text-[#475569]">{character.experience}</p>
                )}
              </div>
            )}

            {/* Persoonlijkheid */}
            <div
              className="rounded-[0.75rem] p-[1.5rem]"
              style={{
                background: 'rgba(255,255,255,0.75)',
                backdropFilter: 'blur(16px)',
                border: `2px solid ${color.accent}10`,
              }}
            >
              <div className="flex items-center gap-[0.5rem] mb-[1rem]">
                <Brain className="h-[1.125rem] w-[1.125rem]" style={{ color: color.accent }} />
                <h2 className="sf-heading text-[1rem] text-[#0F172A]">Persoonlijkheid</h2>
              </div>
              <p className="text-[0.875rem] text-[#475569] leading-relaxed mb-[0.75rem]">{character.personality}</p>
              {soul['WIE IK BEN'] && (
                <p className="text-[0.8125rem] text-[#64748B] leading-relaxed italic">
                  {soul['WIE IK BEN'].slice(0, 300)}{soul['WIE IK BEN'].length > 300 ? '...' : ''}
                </p>
              )}
              {soul['HOE IK COMMUNICEER'] && (
                <div className="mt-[0.75rem] pt-[0.75rem]" style={{ borderTop: `1px solid ${color.accent}10` }}>
                  <p className="sf-label text-[0.625rem] text-[#94A3B8] mb-[0.25rem]">Communicatiestijl</p>
                  <p className="text-[0.8125rem] text-[#475569] leading-relaxed">
                    {soul['HOE IK COMMUNICEER'].slice(0, 250)}{soul['HOE IK COMMUNICEER'].length > 250 ? '...' : ''}
                  </p>
                </div>
              )}
            </div>

            {/* Top Traits */}
            {topTraits.length > 0 && (
              <div
                className="rounded-[0.75rem] p-[1.5rem]"
                style={{
                  background: 'rgba(255,255,255,0.75)',
                  backdropFilter: 'blur(16px)',
                  border: `2px solid ${color.secondary}10`,
                }}
              >
                <div className="flex items-center gap-[0.5rem] mb-[1rem]">
                  <Sparkles className="h-[1.125rem] w-[1.125rem]" style={{ color: color.dominant }} />
                  <h2 className="sf-heading text-[1rem] text-[#0F172A]">Top Vaardigheden</h2>
                </div>
                <div className="space-y-[0.625rem]">
                  {topTraits.map((trait) => (
                    <div key={trait.name}>
                      <div className="flex justify-between mb-[0.125rem]">
                        <span className="text-[0.8125rem] font-semibold text-[#0F172A]">{trait.name}</span>
                        <span className="text-[0.8125rem] font-black" style={{ color: color.dominant }}>{trait.value}/20</span>
                      </div>
                      <div className="h-[0.375rem] rounded-full overflow-hidden" style={{ background: `${color.dominant}10` }}>
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: `${(trait.value / 20) * 100}%`,
                            background: `linear-gradient(90deg, ${color.dominant}, ${color.accent})`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Expertise / Frameworks */}
            {soul['MIJN EXPERTISE'] && (
              <div
                className="rounded-[0.75rem] p-[1.5rem]"
                style={{
                  background: 'rgba(255,255,255,0.75)',
                  backdropFilter: 'blur(16px)',
                  border: `2px solid ${color.dominant}10`,
                }}
              >
                <div className="flex items-center gap-[0.5rem] mb-[1rem]">
                  <Target className="h-[1.125rem] w-[1.125rem]" style={{ color: color.dominant }} />
                  <h2 className="sf-heading text-[1rem] text-[#0F172A]">Expertise</h2>
                </div>
                <div className="space-y-[0.375rem]">
                  {soul['MIJN EXPERTISE'].split('\n').filter((l) => l.startsWith('- **')).slice(0, 8).map((line, i) => {
                    const match = line.match(/- \*\*(.+?)\*\*\s*—?\s*(.*)/);
                    return match ? (
                      <div key={i} className="pl-[0.75rem]" style={{ borderLeft: `2px solid ${color.dominant}20` }}>
                        <p className="text-[0.8125rem] font-bold" style={{ color: color.dominant }}>{match[1]}</p>
                        {match[2] && <p className="text-[0.75rem] text-[#64748B]">{match[2]}</p>}
                      </div>
                    ) : null;
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══ TAKEN TAB ══ */}
        {!loading && activeTab === 'taken' && (
          <div className="space-y-[0.75rem] sf-animate-in">
            {data?.tasks.length === 0 && (
              <div
                className="rounded-[1rem] p-[3rem] text-center"
                style={{ background: 'rgba(255,255,255,0.7)', backdropFilter: 'blur(16px)', border: `2px solid ${color.dominant}10` }}
              >
                <Zap className="h-[2rem] w-[2rem] mx-auto mb-[0.5rem]" style={{ color: color.dominant }} />
                <p className="sf-heading text-[1rem] text-[#94A3B8]">Nog geen taken voor {character.name}</p>
              </div>
            )}
            {data?.tasks.map((task) => {
              const sc = STATUS_COLORS[task.status] || STATUS_COLORS.QUEUED;
              return (
                <div
                  key={task.id}
                  className="group flex overflow-hidden rounded-[0.75rem] transition-all duration-300 hover:translate-y-[-0.125rem]"
                  style={{
                    background: 'rgba(255,255,255,0.8)',
                    backdropFilter: 'blur(16px)',
                    border: `2px solid ${color.dominant}15`,
                    transform: 'skewX(-3deg)',
                  }}
                >
                  <div className="w-[0.375rem] shrink-0" style={{ background: sc.color }} />
                  <div className="flex-1 p-[1.25rem]" style={{ transform: 'skewX(3deg)' }}>
                    <div className="flex items-center gap-[0.5rem] mb-[0.25rem]">
                      <span
                        className="px-[0.5rem] py-[0.125rem] rounded-[0.375rem] text-[0.6875rem] font-bold uppercase"
                        style={{ background: `${sc.color}15`, color: sc.color }}
                      >{sc.label}</span>
                      <span className="text-[0.75rem] text-[#94A3B8] ml-auto">
                        {new Date(task.updatedAt).toLocaleDateString('nl-NL')}
                      </span>
                    </div>
                    <p className="sf-heading text-[1rem] text-[#0F172A]">{task.label || task.task}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ══ PROJECTEN TAB ══ */}
        {!loading && activeTab === 'projecten' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-[0.75rem] sf-animate-in">
            {data?.projects.length === 0 && (
              <div
                className="col-span-full rounded-[1rem] p-[3rem] text-center"
                style={{ background: 'rgba(255,255,255,0.7)', backdropFilter: 'blur(16px)', border: `2px solid ${color.dominant}10` }}
              >
                <FolderKanban className="h-[2rem] w-[2rem] mx-auto mb-[0.5rem]" style={{ color: color.dominant }} />
                <p className="sf-heading text-[1rem] text-[#94A3B8]">Nog geen projecten voor {character.name}</p>
              </div>
            )}
            {data?.projects.map((project) => (
              <Link key={project.id} href={`/projects/${project.id}`} className="block no-underline">
                <div
                  className="group rounded-[0.75rem] p-[1.25rem] transition-all duration-300 hover:translate-y-[-0.125rem]"
                  style={{
                    background: 'rgba(255,255,255,0.8)',
                    backdropFilter: 'blur(16px)',
                    border: `2px solid ${color.dominant}15`,
                    transform: 'skewX(-3deg)',
                  }}
                >
                  <div style={{ transform: 'skewX(3deg)' }}>
                    <div className="flex items-center gap-[0.5rem] mb-[0.375rem]">
                      <span
                        className="px-[0.5rem] py-[0.125rem] rounded-[0.375rem] text-[0.6875rem] font-bold uppercase"
                        style={{ background: `${color.dominant}15`, color: color.dominant }}
                      >{project.role}</span>
                      <span className="text-[0.6875rem] text-[#94A3B8] uppercase">{project.status}</span>
                    </div>
                    <p className="sf-heading text-[1rem] text-[#0F172A]">{project.name}</p>
                    {project.description && (
                      <p className="text-[0.8125rem] text-[#64748B] mt-[0.25rem] line-clamp-2">{project.description}</p>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}
