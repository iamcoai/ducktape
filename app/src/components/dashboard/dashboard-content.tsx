'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bot, MessageSquare, ShieldCheck, FolderKanban, Zap,
  BookOpen, Users, ArrowRight, Inbox, BarChart3, Loader2,
} from 'lucide-react';
import { FOUNDERS, SPECIALISTS, DEV_TEAM, getFounder } from '@/lib/onboard/team';
import { getCharacterById, getCharacterMeta } from '@/lib/chat/character-routing';
import { WikiSynthesisCard } from '@/components/onboarding/WikiSynthesisCard';

interface DashboardData {
  agents: number;
  projects: number;
  approvals: number;
  notifications: number;
  tasks: number;
  documents: number;
  contacts: number;
  sessions: number;
}

const ALL_CHARACTERS = [...FOUNDERS, ...SPECIALISTS, ...DEV_TEAM];

export function DashboardContent() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedFounderId, setSelectedFounderId] = useState<string>('alex');

  useEffect(() => {
    async function fetchStats() {
      try {
        const [agentsRes, projectsRes, inboxRes, knowledgeRes, contactsRes, sessionsRes, brandingRes] = await Promise.all([
          fetch('/api/agents').then((r) => r.json()).catch(() => []),
          fetch('/api/projects').then((r) => r.json()).catch(() => []),
          fetch('/api/inbox').then((r) => r.json()).catch(() => ({ counts: { pendingApprovals: 0, unreadNotifications: 0, activeTasks: 0 } })),
          fetch('/api/knowledge/files').then((r) => r.json()).catch(() => []),
          fetch('/api/contacts').then((r) => r.json()).catch(() => []),
          fetch('/api/chat').then((r) => r.json()).catch(() => []),
          fetch('/api/admin/branding').then((r) => r.json()).catch(() => null),
        ]);

        if (brandingRes?.selectedCoFounder) {
          setSelectedFounderId(brandingRes.selectedCoFounder);
        }

        setData({
          agents: Array.isArray(agentsRes) ? agentsRes.length : 0,
          projects: Array.isArray(projectsRes) ? projectsRes.length : 0,
          approvals: inboxRes?.counts?.pendingApprovals ?? 0,
          notifications: inboxRes?.counts?.unreadNotifications ?? 0,
          tasks: inboxRes?.counts?.activeTasks ?? 0,
          documents: Array.isArray(knowledgeRes) ? knowledgeRes.length : 0,
          contacts: Array.isArray(contactsRes) ? contactsRes.length : 0,
          sessions: Array.isArray(sessionsRes) ? sessionsRes.length : 0,
        });
      } catch {
        setData({ agents: 0, projects: 0, approvals: 0, notifications: 0, tasks: 0, documents: 0, contacts: 0, sessions: 0 });
      }
      setLoading(false);
    }
    fetchStats();
  }, []);

  const founder = getFounder(selectedFounderId) ?? FOUNDERS[0];

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Goedemorgen' : hour < 18 ? 'Goedemiddag' : 'Goedenavond';

  const narrative = !data
    ? 'Even laden...'
    : data.tasks > 0
      ? `Je team is actief — ${data.tasks} ${data.tasks === 1 ? 'taak' : 'taken'} in uitvoering.${data.approvals > 0 ? ` ${data.approvals} goedkeuringen wachten op je.` : ''}`
      : data.agents > 0
        ? `${data.agents} AI medewerkers staan klaar. Geen actieve taken — tijd om iets in gang te zetten.`
        : 'Je workspace is vers. Laten we beginnen met het opzetten van je AI team.';

  if (loading) {
    return (
      <div className="flex items-center justify-center py-[8rem]">
        <Loader2 className="h-[2.5rem] w-[2.5rem] text-[#3BA7E0] animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-3rem)] overflow-y-auto sf-canvas sf-ctx-default">
      <div className="px-[1.5rem] py-[1.5rem]">

        {/* Wiki synthese achtergrond-status (zelf-verbergend als klaar / nooit gestart) */}
        <WikiSynthesisCard />

        {/* ════════════════ HERO — CO-FOUNDER AVATARFRAME ════════════════ */}
        <div
          className="group flex overflow-hidden transition-all duration-300 rounded-[0.75rem] mb-[1.5rem] sf-animate-in"
          style={{
            background: 'rgba(255,255,255,0.82)',
            backdropFilter: 'blur(24px)',
            border: `2px solid ${founder.color.dominant}40`,
            transform: 'skewX(-3deg)',
            boxShadow: `0 0.5rem 2.5rem ${founder.color.dominant}1A`,
            minHeight: '14rem',
          }}
        >
          {/* Co-Founder portrait */}
          <div
            className="w-[14rem] shrink-0 relative overflow-hidden"
            style={{ background: `linear-gradient(180deg, ${founder.color.dominant}33, ${founder.color.dominant}0D)` }}
          >
            <img
              src={`/api/team-image/${founder.id}`}
              alt={founder.name}
              className="absolute inset-0 w-full h-full object-cover object-top"
            />
            <div
              className="absolute bottom-0 left-0 right-0 px-[0.75rem] py-[0.5rem] text-center"
              style={{ background: `linear-gradient(transparent, ${founder.color.dominant}DD)` }}
            >
              <span className="text-[0.625rem] font-black uppercase tracking-[0.1em] text-white/80">Co-Founder</span>
              <div className="text-[1rem] font-black uppercase tracking-[0.04em] text-white">{founder.name}</div>
            </div>
          </div>

          {/* Content — counter-skew */}
          <div className="flex-1 min-w-0 p-[2rem]" style={{ transform: 'skewX(3deg)' }}>
            <p className="sf-label mb-[0.25rem]" style={{ color: founder.color.dominant }}>Co-Founder · {founder.title}</p>
            <h1 className="sf-display text-[2.5rem] text-[#0F172A] leading-none mb-[0.5rem]">
              {greeting}
            </h1>
            <p className="text-[1.0625rem] text-[#475569] leading-relaxed max-w-[40rem]">
              {narrative}
            </p>

            {/* Quick action buttons — Fortnite CTA style */}
            <div className="flex flex-wrap gap-[0.75rem] mt-[1.25rem]">
              <Link
                href="/chat"
                className="sf-btn-approve inline-flex items-center gap-[0.5rem] px-[1.25rem] py-[0.625rem] text-[0.875rem] font-black uppercase tracking-[0.04em] text-white no-underline transition-all hover:scale-[1.02] active:scale-[0.97]"
                style={{
                  background: 'linear-gradient(135deg, #3BA7E0, #2563EB)',
                  boxShadow: '0 0.25rem 1.5rem rgba(59,167,224,0.3)',
                  clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 0.5rem), calc(100% - 0.5rem) 100%, 0 100%)',
                }}
              >
                <MessageSquare className="h-[1rem] w-[1rem]" />
                Chat met team
              </Link>
              <Link
                href="/agents"
                className="inline-flex items-center gap-[0.5rem] px-[1.25rem] py-[0.625rem] text-[0.875rem] font-black uppercase tracking-[0.04em] text-[#8B5CF6] no-underline transition-all hover:scale-[1.02] active:scale-[0.97]"
                style={{
                  background: 'rgba(139,92,246,0.08)',
                  border: '2px solid rgba(139,92,246,0.2)',
                  clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 0.5rem), calc(100% - 0.5rem) 100%, 0 100%)',
                }}
              >
                <Bot className="h-[1rem] w-[1rem]" />
                Bekijk team
              </Link>
              {data && data.approvals > 0 && (
                <Link
                  href="/inbox"
                  className="inline-flex items-center gap-[0.5rem] px-[1.25rem] py-[0.625rem] text-[0.875rem] font-black uppercase tracking-[0.04em] text-[#F59E0B] no-underline transition-all hover:scale-[1.02] active:scale-[0.97]"
                  style={{
                    background: 'rgba(245,158,11,0.08)',
                    border: '2px solid rgba(245,158,11,0.2)',
                    clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 0.5rem), calc(100% - 0.5rem) 100%, 0 100%)',
                  }}
                >
                  <ShieldCheck className="h-[1rem] w-[1rem]" />
                  {data.approvals} Goedkeuringen
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* ════════════════ MISSION STATUS — BIG KPI CARDS ════════════════ */}
        {data && (
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-[1rem] mb-[1.5rem] sf-animate-in">
            {[
              { label: 'AI Team', value: data.agents, icon: Bot, color: '#8B5CF6', href: '/agents' },
              { label: 'Projecten', value: data.projects, icon: FolderKanban, color: '#22C55E', href: '/projects' },
              { label: 'Goedkeuringen', value: data.approvals, icon: ShieldCheck, color: '#F59E0B', href: '/inbox' },
              { label: 'Kennisbank', value: data.documents, icon: BookOpen, color: '#2563EB', href: '/knowledge' },
            ].map((stat) => {
              const StatIcon = stat.icon;
              return (
                <Link key={stat.label} href={stat.href} className="block no-underline">
                  <div
                    className="group rounded-[1rem] p-[1.5rem] transition-all duration-300 hover:translate-y-[-0.25rem]"
                    style={{
                      background: 'rgba(255,255,255,0.75)',
                      backdropFilter: 'blur(16px)',
                      border: `2px solid ${stat.color}15`,
                      boxShadow: `0 0.25rem 1.5rem ${stat.color}08`,
                    }}
                  >
                    <div className="flex items-center justify-between mb-[0.75rem]">
                      <div
                        className="w-[3rem] h-[3rem] rounded-[0.75rem] flex items-center justify-center"
                        style={{ background: `linear-gradient(135deg, ${stat.color}20, ${stat.color}08)` }}
                      >
                        <StatIcon className="h-[1.5rem] w-[1.5rem]" style={{ color: stat.color }} />
                      </div>
                      <ArrowRight className="h-[1rem] w-[1rem] text-[#CBD5E1] transition-all group-hover:text-[#64748B] group-hover:translate-x-[0.25rem]" />
                    </div>
                    <div
                      className="text-[2.5rem] font-black leading-none mb-[0.25rem]"
                      style={{
                        background: `linear-gradient(135deg, ${stat.color}, ${stat.color}BB)`,
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                      }}
                    >
                      {stat.value}
                    </div>
                    <div className="sf-label text-[0.6875rem] text-[#94A3B8]">{stat.label}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* ════════════════ TEAM ROSTER — Character strip ════════════════ */}
        <div
          className="rounded-[1rem] p-[1.5rem] mb-[1.5rem] sf-animate-in"
          style={{
            background: 'rgba(255,255,255,0.7)',
            backdropFilter: 'blur(16px)',
            border: '2px solid rgba(139,92,246,0.1)',
          }}
        >
          <div className="flex items-center justify-between mb-[1rem]">
            <div className="flex items-center gap-[0.5rem]">
              <Users className="h-[1.125rem] w-[1.125rem] text-[#8B5CF6]" />
              <h2 className="sf-heading text-[1rem] text-[#0F172A]">Jouw AI Team</h2>
            </div>
            <Link href="/agents" className="sf-label text-[0.625rem] text-[#3BA7E0] no-underline hover:underline flex items-center gap-[0.25rem]">
              Bekijk alles <ArrowRight className="h-[0.625rem] w-[0.625rem]" />
            </Link>
          </div>

          <div className="flex gap-[0.75rem] overflow-x-auto pb-[0.5rem]">
            {ALL_CHARACTERS.map((char) => {
              const meta = getCharacterMeta(char);
              return (
                <Link key={char.id} href="/agents" className="block no-underline shrink-0">
                  <div
                    className="group w-[5.5rem] transition-all duration-300 hover:translate-y-[-0.25rem]"
                  >
                    {/* Skewed portrait */}
                    <div
                      className="w-[5.5rem] h-[6.5rem] overflow-hidden rounded-[0.5rem] mb-[0.375rem]"
                      style={{
                        transform: 'skewX(-3deg)',
                        border: `2px solid ${meta.colorDominant}30`,
                        boxShadow: `0 0.25rem 1rem ${meta.colorDominant}10`,
                      }}
                    >
                      <img
                        src={`/api/team-image/${char.id}`}
                        alt={char.name}
                        className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.08]"
                        style={{ transform: 'skewX(3deg) scale(1.06)' }}
                      />
                    </div>
                    <p className="text-[0.75rem] font-bold text-center" style={{ color: meta.colorDominant }}>
                      {char.name}
                    </p>
                    <p className="text-[0.5625rem] text-[#94A3B8] text-center truncate">
                      {char.title}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* ════════════════ QUICK ACCESS — 2-column action grid ════════════════ */}
        {data && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-[0.75rem] sf-animate-in">
            {[
              { label: 'AI Chat', desc: `${data.sessions} gesprekken`, icon: MessageSquare, color: '#3BA7E0', href: '/chat' },
              { label: 'Inbox', desc: `${data.approvals + data.notifications + data.tasks} items`, icon: Inbox, color: '#6EC1E4', href: '/inbox' },
              { label: 'Contacten', desc: `${data.contacts} contacten`, icon: Users, color: '#EC4899', href: '/contacts' },
              { label: 'CRM', desc: 'Pipeline beheer', icon: BarChart3, color: '#14B8A6', href: '/crm' },
              { label: 'Projecten', desc: `${data.projects} actief`, icon: FolderKanban, color: '#22C55E', href: '/projects' },
              { label: 'Kennisbank', desc: `${data.documents} documenten`, icon: BookOpen, color: '#2563EB', href: '/knowledge' },
            ].map((item) => {
              const ItemIcon = item.icon;
              return (
                <Link key={item.label} href={item.href} className="block no-underline">
                  <div
                    className="group flex items-center gap-[1rem] rounded-[0.75rem] p-[1rem] transition-all duration-200 hover:translate-y-[-0.125rem]"
                    style={{
                      background: 'rgba(255,255,255,0.65)',
                      backdropFilter: 'blur(12px)',
                      border: `1.5px solid ${item.color}12`,
                      transform: 'skewX(-2deg)',
                    }}
                  >
                    <div
                      className="w-[2.75rem] h-[2.75rem] rounded-[0.625rem] flex items-center justify-center shrink-0"
                      style={{ background: `${item.color}12` }}
                    >
                      <ItemIcon className="h-[1.25rem] w-[1.25rem]" style={{ color: item.color }} />
                    </div>
                    <div style={{ transform: 'skewX(2deg)' }}>
                      <p className="sf-heading text-[0.875rem] text-[#0F172A]">{item.label}</p>
                      <p className="text-[0.75rem] text-[#94A3B8]">{item.desc}</p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
}
