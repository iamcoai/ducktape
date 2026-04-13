'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Inbox as InboxIcon, ShieldCheck, Bell, Bot, Archive,
  CheckCircle2, XCircle, Loader2, Sparkles,
} from 'lucide-react';
import { CharacterApprovalCard } from '@/components/inbox/CharacterApprovalCard';
import { InboxNotificationCard } from '@/components/inbox/InboxNotificationCard';
import { InboxTaskCard } from '@/components/inbox/InboxTaskCard';

type InboxFilter = 'alle' | 'goedkeuringen' | 'meldingen' | 'taken';

interface ApprovalData {
  id: string;
  type: string;
  status: string;
  payload: Record<string, unknown> | null;
  requestedByAgent: { id: string; name: string; icon: string | null } | null;
  decisionNote: string | null;
  decidedByUserId: string | null;
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface NotificationData {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  actorId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

interface AgentInfo {
  id: string;
  name: string;
  icon: string | null;
}

interface TaskData {
  id: string;
  task: string;
  label: string | null;
  description: string | null;
  status: string;
  priority: string;
  progress: number;
  agent: AgentInfo;
  assigneeAgent: AgentInfo | null;
  output: string | null;
  error: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface InboxResponse {
  approvals: ApprovalData[];
  notifications: NotificationData[];
  agentTasks: TaskData[];
  counts: {
    pendingApprovals: number;
    unreadNotifications: number;
    activeTasks: number;
    total: number;
  };
}

const SIDEBAR_ITEMS: {
  id: InboxFilter;
  label: string;
  icon: typeof InboxIcon;
  countKey: keyof InboxResponse['counts'] | null;
  color: string;
}[] = [
  { id: 'alle', label: 'Alles', icon: InboxIcon, countKey: 'total', color: '#3BA7E0' },
  { id: 'goedkeuringen', label: 'Goedkeuringen', icon: ShieldCheck, countKey: 'pendingApprovals', color: '#F59E0B' },
  { id: 'meldingen', label: 'Meldingen', icon: Bell, countKey: 'unreadNotifications', color: '#8B5CF6' },
  { id: 'taken', label: 'Taken', icon: Bot, countKey: 'activeTasks', color: '#22C55E' },
];

export default function InboxPage() {
  const [filter, setFilter] = useState<InboxFilter>('alle');
  const [data, setData] = useState<InboxResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionPending, setActionPending] = useState<Set<string>>(new Set());
  const [exitingIds, setExitingIds] = useState<Set<string>>(new Set());
  const [enteringIds, setEnteringIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    async function fetchInbox() {
      try {
        const res = await fetch('/api/inbox');
        if (!res.ok) throw new Error('Inbox laden mislukt');
        const json = await res.json();
        if (!cancelled) { setData(json); setLoading(false); }
      } catch (err) {
        if (!cancelled) { setError((err as Error).message); setLoading(false); }
      }
    }
    fetchInbox();
    const interval = setInterval(fetchInbox, 15000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  async function handleApprove(id: string) {
    // 1. INSTANT exit animation — don't wait for API
    setExitingIds((prev) => new Set(prev).add(id));

    // 2. Fire API in background
    fetch(`/api/paperclip/approvals/${id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }).catch(() => {});

    // 3. After exit animation done (500ms), move to resolved + enter animation
    setTimeout(() => {
      setExitingIds((prev) => { const n = new Set(prev); n.delete(id); return n; });
      setEnteringIds((prev) => new Set(prev).add(id));
      setData((prev) => prev ? {
        ...prev,
        approvals: prev.approvals.map((a) => a.id === id ? { ...a, status: 'approved' } : a),
        counts: { ...prev.counts, pendingApprovals: Math.max(0, prev.counts.pendingApprovals - 1), total: Math.max(0, prev.counts.total - 1) },
      } : prev);

      // 4. Clear enter animation
      setTimeout(() => {
        setEnteringIds((prev) => { const n = new Set(prev); n.delete(id); return n; });
      }, 600);
    }, 500);
  }

  async function handleReject(id: string) {
    setActionPending((prev) => new Set(prev).add(id));
    try {
      const res = await fetch(`/api/paperclip/approvals/${id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        setData((prev) => prev ? {
          ...prev,
          approvals: prev.approvals.map((a) => a.id === id ? { ...a, status: 'rejected' } : a),
          counts: { ...prev.counts, pendingApprovals: Math.max(0, prev.counts.pendingApprovals - 1), total: Math.max(0, prev.counts.total - 1) },
        } : prev);
      }
    } finally {
      setActionPending((prev) => { const next = new Set(prev); next.delete(id); return next; });
    }
  }

  async function handleMarkRead(notificationId: string) {
    try {
      await fetch(`/api/notifications/${notificationId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ read: true }),
      });
      setData((prev) => prev ? {
        ...prev,
        notifications: prev.notifications.map((n) => n.id === notificationId ? { ...n, read: true } : n),
        counts: { ...prev.counts, unreadNotifications: Math.max(0, prev.counts.unreadNotifications - 1), total: Math.max(0, prev.counts.total - 1) },
      } : prev);
    } catch { /* silent */ }
  }

  const pendingApprovals = useMemo(() => (data?.approvals ?? []).filter((a) => a.status.toLowerCase() === 'pending'), [data?.approvals]);
  const resolvedApprovals = useMemo(() => (data?.approvals ?? []).filter((a) => a.status.toLowerCase() !== 'pending'), [data?.approvals]);
  const unreadNotifications = useMemo(() => (data?.notifications ?? []).filter((n) => !n.read), [data?.notifications]);
  const readNotifications = useMemo(() => (data?.notifications ?? []).filter((n) => n.read), [data?.notifications]);
  const activeTasks = useMemo(() => (data?.agentTasks ?? []).filter((t) => t.status === 'QUEUED' || t.status === 'RUNNING'), [data?.agentTasks]);
  const completedTasks = useMemo(() => (data?.agentTasks ?? []).filter((t) => t.status !== 'QUEUED' && t.status !== 'RUNNING'), [data?.agentTasks]);

  const showApprovals = filter === 'alle' || filter === 'goedkeuringen';
  const showNotifications = filter === 'alle' || filter === 'meldingen';
  const showTasks = filter === 'alle' || filter === 'taken';

  const isEmpty = !loading && data &&
    (showApprovals ? pendingApprovals.length === 0 : true) &&
    (showNotifications ? unreadNotifications.length === 0 : true) &&
    (showTasks ? activeTasks.length === 0 : true);

  return (
    <div className="flex h-[calc(100vh-3rem)]">
      {/* ════════════════ SIDEBAR ════════════════ */}
      <div className="w-[16rem] shrink-0 border-r border-[#E2E8F0] bg-white/80 backdrop-blur-sm flex flex-col">
        {/* Header */}
        <div className="p-[1.25rem] pb-[0.75rem]">
          <h1 className="sf-display text-[1.5rem] text-[#0F172A] flex items-center gap-[0.5rem]">
            <InboxIcon className="h-[1.5rem] w-[1.5rem] text-[#3BA7E0]" />
            Inbox
          </h1>
          {data && (
            <p className="text-[0.8125rem] text-[#94A3B8] mt-[0.25rem]">
              {data.counts.total > 0
                ? `${data.counts.total} item${data.counts.total !== 1 ? 's' : ''} wachten op je`
                : 'Alles bijgewerkt'}
            </p>
          )}
        </div>

        {/* Nav items */}
        <nav className="flex-1 px-[0.75rem] space-y-[0.25rem]">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = filter === item.id;
            const count = item.countKey && data?.counts ? data.counts[item.countKey] : 0;
            return (
              <button
                key={item.id}
                onClick={() => setFilter(item.id)}
                className="w-full flex items-center gap-[0.75rem] px-[1rem] py-[0.75rem] rounded-[0.75rem] text-[0.9375rem] font-semibold transition-all duration-200"
                style={isActive ? {
                  background: `linear-gradient(135deg, ${item.color}15, ${item.color}08)`,
                  color: item.color,
                  boxShadow: `0 0 0 2px ${item.color}20, 0 0.25rem 1rem ${item.color}08`,
                } : {
                  color: '#64748B',
                }}
              >
                <div
                  className="w-[2.25rem] h-[2.25rem] rounded-[0.5rem] flex items-center justify-center shrink-0 transition-all duration-200"
                  style={isActive ? {
                    background: `${item.color}20`,
                    boxShadow: `0 0 0.75rem ${item.color}15`,
                  } : {
                    background: '#F1F5F9',
                  }}
                >
                  <Icon
                    className="h-[1.125rem] w-[1.125rem]"
                    style={{ color: isActive ? item.color : '#94A3B8' }}
                  />
                </div>
                <span className="flex-1 text-left sf-heading">{item.label}</span>
                {typeof count === 'number' && count > 0 && (
                  <span
                    className="inline-flex items-center justify-center min-w-[1.625rem] h-[1.625rem] px-[0.375rem] rounded-[0.5rem] text-[0.75rem] font-black transition-all duration-200"
                    style={isActive ? {
                      background: item.color,
                      color: 'white',
                      boxShadow: `0 0.125rem 0.5rem ${item.color}40`,
                    } : {
                      background: '#E2E8F0',
                      color: '#64748B',
                    }}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Stats footer */}
        {data && (
          <div className="p-[1rem] mx-[0.75rem] mb-[0.75rem] rounded-[0.75rem] bg-[#F8FAFC] border border-[#E2E8F0]">
            <p className="sf-label text-[0.625rem] text-[#94A3B8] mb-[0.5rem]">Overzicht</p>
            <div className="space-y-[0.375rem]">
              {[
                { label: 'Goedkeuringen', value: data.approvals.length, color: '#F59E0B' },
                { label: 'Meldingen', value: data.notifications.length, color: '#8B5CF6' },
                { label: 'Taken', value: data.agentTasks.length, color: '#22C55E' },
              ].map((stat) => (
                <div key={stat.label} className="flex items-center justify-between">
                  <span className="flex items-center gap-[0.375rem] text-[0.75rem] text-[#64748B]">
                    <span
                      className="w-[0.5rem] h-[0.5rem] rounded-full"
                      style={{ background: stat.color }}
                    />
                    {stat.label}
                  </span>
                  <span className="text-[0.8125rem] font-bold text-[#0F172A]">{stat.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ════════════════ MAIN CONTENT ════════════════ */}
      <div className="flex-1 min-w-0 overflow-y-auto sf-canvas sf-ctx-default">
        <div className="max-w-[52rem] mx-auto px-[2rem] py-[2rem]">

          {/* ── HERO STATS BAR ── */}
          {data && !loading && (
            <div className="flex items-center gap-[1rem] mb-[2rem] sf-animate-in">
              {[
                { label: 'Wacht op jou', value: data.counts.pendingApprovals, color: '#F59E0B', icon: ShieldCheck },
                { label: 'Ongelezen', value: data.counts.unreadNotifications, color: '#8B5CF6', icon: Bell },
                { label: 'Actieve taken', value: data.counts.activeTasks, color: '#22C55E', icon: Bot },
              ].map((stat) => {
                const StatIcon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="flex-1 rounded-[1rem] p-[1.25rem] transition-all duration-300 hover:translate-y-[-0.125rem]"
                    style={{
                      background: 'rgba(255,255,255,0.75)',
                      backdropFilter: 'blur(16px)',
                      border: `2px solid ${stat.color}15`,
                      boxShadow: stat.value > 0
                        ? `0 0.25rem 1.5rem ${stat.color}10`
                        : '0 0.125rem 0.5rem rgba(0,0,0,0.03)',
                    }}
                  >
                    <div className="flex items-center gap-[0.75rem]">
                      <div
                        className="w-[2.75rem] h-[2.75rem] rounded-[0.75rem] flex items-center justify-center"
                        style={{
                          background: `linear-gradient(135deg, ${stat.color}20, ${stat.color}08)`,
                        }}
                      >
                        <StatIcon className="h-[1.25rem] w-[1.25rem]" style={{ color: stat.color }} />
                      </div>
                      <div>
                        <div
                          className="text-[1.75rem] font-black leading-none"
                          style={{
                            background: stat.value > 0
                              ? `linear-gradient(135deg, ${stat.color}, ${stat.color}CC)`
                              : '#CBD5E1',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                          }}
                        >
                          {stat.value}
                        </div>
                        <div className="sf-label text-[0.625rem] text-[#94A3B8] mt-[0.125rem]">
                          {stat.label}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ── LOADING ── */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-[6rem]">
              <div className="w-[4rem] h-[4rem] rounded-[1.25rem] bg-[#3BA7E0]/10 flex items-center justify-center mb-[1rem]">
                <Loader2 className="h-[2rem] w-[2rem] text-[#3BA7E0] animate-spin" />
              </div>
              <p className="sf-heading text-[1rem] text-[#64748B]">Inbox laden...</p>
            </div>
          )}

          {/* ── ERROR ── */}
          {error && (
            <div
              className="rounded-[1rem] p-[2rem] text-center"
              style={{
                background: 'rgba(239,68,68,0.05)',
                border: '2px solid rgba(239,68,68,0.15)',
              }}
            >
              <XCircle className="h-[2.5rem] w-[2.5rem] text-[#EF4444] mx-auto mb-[0.75rem]" />
              <p className="sf-heading text-[1.125rem] text-[#EF4444]">{error}</p>
            </div>
          )}

          {/* ── EMPTY STATE — HERO SIZED ── */}
          {isEmpty && (
            <div
              className="rounded-[1.5rem] p-[4rem] text-center sf-animate-in"
              style={{
                background: 'rgba(255,255,255,0.7)',
                backdropFilter: 'blur(20px)',
                border: '2px solid rgba(59,167,224,0.1)',
              }}
            >
              <div className="w-[5rem] h-[5rem] rounded-[1.5rem] bg-gradient-to-br from-[#3BA7E0]/15 to-[#8B5CF6]/10 flex items-center justify-center mx-auto mb-[1.5rem]">
                <Sparkles className="h-[2.5rem] w-[2.5rem] text-[#3BA7E0]" />
              </div>
              <h2 className="sf-display text-[1.75rem] text-[#0F172A] mb-[0.5rem]">
                Alles bijgewerkt
              </h2>
              <p className="text-[1rem] text-[#64748B] max-w-[24rem] mx-auto leading-relaxed">
                Er zijn geen items die je aandacht nodig hebben. Je AI team werkt rustig door op de achtergrond.
              </p>
            </div>
          )}

          {/* ── CONTENT SECTIONS ── */}
          {data && !loading && (
            <div className="space-y-[2.5rem]">

              {/* PENDING APPROVALS */}
              {showApprovals && pendingApprovals.length > 0 && (
                <section className="sf-animate-in">
                  <SectionHeader
                    icon={ShieldCheck}
                    label="Wacht op goedkeuring"
                    count={pendingApprovals.length}
                    color="#F59E0B"
                  />
                  <div className="space-y-[0.75rem] mt-[1rem]">
                    {pendingApprovals.map((approval) => (
                      <div
                        key={approval.id}
                        className={exitingIds.has(approval.id) ? 'sf-card-exit' : ''}
                      >
                        <CharacterApprovalCard
                          id={approval.id}
                          type={approval.type}
                          status={approval.status}
                          payload={approval.payload || {}}
                          requesterName={approval.requestedByAgent?.name ?? null}
                          updatedAt={approval.updatedAt}
                          onApprove={() => handleApprove(approval.id)}
                          onReject={() => handleReject(approval.id)}
                          isPending={actionPending.has(approval.id)}
                        />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* ACTIVE TASKS */}
              {showTasks && activeTasks.length > 0 && (
                <section className="sf-animate-in">
                  <SectionHeader
                    icon={Bot}
                    label="Actieve taken"
                    count={activeTasks.length}
                    color="#22C55E"
                  />
                  <div className="space-y-[0.75rem] mt-[1rem]">
                    {activeTasks.map((task) => (
                      <InboxTaskCard key={task.id} task={task} />
                    ))}
                  </div>
                </section>
              )}

              {/* UNREAD NOTIFICATIONS */}
              {showNotifications && unreadNotifications.length > 0 && (
                <section className="sf-animate-in">
                  <SectionHeader
                    icon={Bell}
                    label="Ongelezen meldingen"
                    count={unreadNotifications.length}
                    color="#8B5CF6"
                  />
                  <div className="space-y-[0.75rem] mt-[1rem]">
                    {unreadNotifications.map((n) => (
                      <InboxNotificationCard
                        key={n.id}
                        notification={n}
                        onMarkRead={handleMarkRead}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* ── RESOLVED / COMPLETED (muted) ── */}
              {showApprovals && resolvedApprovals.length > 0 && (
                <section className="sf-animate-in">
                  <SectionHeader
                    icon={CheckCircle2}
                    label="Afgehandeld"
                    count={resolvedApprovals.length}
                    color="#22C55E"
                    muted
                  />
                  <div className="space-y-[0.75rem] mt-[1rem]">
                    {resolvedApprovals.slice(0, 10).map((approval) => (
                      <div
                        key={approval.id}
                        className={enteringIds.has(approval.id) ? 'sf-card-enter' : ''}
                      >
                        <CharacterApprovalCard
                          id={approval.id}
                          type={approval.type}
                          status={approval.status}
                          payload={approval.payload || {}}
                          requesterName={approval.requestedByAgent?.name ?? null}
                          updatedAt={approval.updatedAt}
                          onApprove={() => {}}
                          onReject={() => {}}
                          isPending={false}
                        />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {showTasks && completedTasks.length > 0 && (
                <section className="sf-animate-in">
                  <SectionHeader
                    icon={Archive}
                    label="Afgeronde taken"
                    count={completedTasks.length}
                    color="#94A3B8"
                    muted
                  />
                  <div className="space-y-[0.75rem] mt-[1rem]">
                    {completedTasks.slice(0, 10).map((task) => (
                      <InboxTaskCard key={task.id} task={task} />
                    ))}
                  </div>
                </section>
              )}

              {showNotifications && readNotifications.length > 0 && (
                <section className="sf-animate-in">
                  <SectionHeader
                    icon={Bell}
                    label="Gelezen"
                    count={readNotifications.length}
                    color="#CBD5E1"
                    muted
                  />
                  <div className="space-y-[0.75rem] mt-[1rem]">
                    {readNotifications.slice(0, 10).map((n) => (
                      <InboxNotificationCard
                        key={n.id}
                        notification={n}
                        onMarkRead={handleMarkRead}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ════════════════ SECTION HEADER ════════════════ */
function SectionHeader({
  icon: Icon,
  label,
  count,
  color,
  muted = false,
}: {
  icon: typeof InboxIcon;
  label: string;
  count: number;
  color: string;
  muted?: boolean;
}) {
  return (
    <div className="flex items-center gap-[0.75rem]">
      <div
        className="w-[2.25rem] h-[2.25rem] rounded-[0.625rem] flex items-center justify-center"
        style={{
          background: muted ? '#F1F5F9' : `linear-gradient(135deg, ${color}18, ${color}08)`,
          boxShadow: muted ? 'none' : `0 0 0.75rem ${color}10`,
        }}
      >
        <Icon
          className="h-[1.125rem] w-[1.125rem]"
          style={{ color: muted ? '#94A3B8' : color }}
        />
      </div>
      <h2
        className="sf-heading text-[1rem]"
        style={{ color: muted ? '#94A3B8' : '#0F172A' }}
      >
        {label}
      </h2>
      <span
        className="inline-flex items-center justify-center min-w-[1.5rem] h-[1.5rem] px-[0.375rem] rounded-[0.4375rem] text-[0.75rem] font-bold"
        style={{
          background: muted ? '#F1F5F9' : `${color}12`,
          color: muted ? '#94A3B8' : color,
        }}
      >
        {count}
      </span>
      <div className="flex-1 h-[1px]" style={{ background: muted ? '#F1F5F9' : `${color}10` }} />
    </div>
  );
}
