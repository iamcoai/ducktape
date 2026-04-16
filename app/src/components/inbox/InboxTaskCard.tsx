'use client';

import Link from 'next/link';
import { Bot, CheckCircle2, XCircle, Clock, Loader2, ArrowRight } from 'lucide-react';
import { getCharacterById, getCharacterMeta } from '@/lib/chat/character-routing';
import { timeAgo } from '@/lib/timeAgo';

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
  createdAt: string | Date;
  updatedAt: string | Date;
}

interface InboxTaskCardProps {
  task: TaskData;
}

const STATUS_CONFIG: Record<string, { icon: typeof Clock; color: string; label: string; pulse?: boolean }> = {
  QUEUED: { icon: Clock, color: '#F59E0B', label: 'In wachtrij' },
  RUNNING: { icon: Loader2, color: '#3BA7E0', label: 'Bezig', pulse: true },
  SUCCEEDED: { icon: CheckCircle2, color: '#22C55E', label: 'Voltooid' },
  FAILED: { icon: XCircle, color: '#EF4444', label: 'Mislukt' },
  CANCELLED: { icon: XCircle, color: '#94A3B8', label: 'Geannuleerd' },
};

const PRIORITY_CONFIG: Record<string, { color: string; label: string }> = {
  critical: { color: '#EF4444', label: 'Kritiek' },
  high: { color: '#F59E0B', label: 'Hoog' },
  medium: { color: '#3BA7E0', label: 'Medium' },
  low: { color: '#94A3B8', label: 'Laag' },
};

export function InboxTaskCard({ task }: InboxTaskCardProps) {
  const statusConfig = STATUS_CONFIG[task.status] || STATUS_CONFIG.QUEUED;
  const priorityConfig = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.medium;
  const StatusIcon = statusConfig.icon;
  const isActive = task.status === 'QUEUED' || task.status === 'RUNNING';
  const isDone = task.status === 'SUCCEEDED';
  const isFailed = task.status === 'FAILED';

  const agentChar = getCharacterById(task.agent.name.toLowerCase());
  const agentMeta = agentChar ? getCharacterMeta(agentChar) : null;

  const assigneeChar = task.assigneeAgent
    ? getCharacterById(task.assigneeAgent.name.toLowerCase())
    : null;
  const assigneeMeta = assigneeChar ? getCharacterMeta(assigneeChar) : null;

  const primaryMeta = assigneeMeta || agentMeta;
  const primaryColor = primaryMeta?.colorDominant || '#3BA7E0';
  const primaryImage = primaryMeta?.image || '/api/team-image/alex';
  const primaryName = primaryMeta?.characterName || task.agent.name;

  return (
    <Link href="/agents" className="block no-underline">
      <div
        className="group flex overflow-hidden transition-all duration-300 hover:translate-y-[-0.25rem] rounded-[0.75rem]"
        style={{
          background: isActive ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.7)',
          backdropFilter: 'blur(24px)',
          border: `2px solid ${primaryColor}${isActive ? '30' : '15'}`,
          transform: 'skewX(-3deg)',
          boxShadow: isActive ? `0 0.5rem 2rem ${primaryColor}10` : 'none',
          minHeight: '12rem',
        }}
      >
        {/* ── LEFT: CHARACTER PORTRAIT ── */}
        <div
          className="w-[9rem] shrink-0 relative overflow-hidden"
          style={{
            background: `linear-gradient(180deg, ${primaryColor}30, ${primaryColor}10)`,
          }}
        >
          <img
            src={primaryImage}
            alt={primaryName}
            className="absolute inset-0 w-full h-full object-cover object-top"
          />
          <div
            className="absolute bottom-0 left-0 right-0 px-[0.375rem] py-[0.25rem] text-center"
            style={{ background: `linear-gradient(transparent, ${primaryColor}CC)` }}
          >
            <span className="text-[0.5625rem] font-black uppercase tracking-[0.06em] text-white drop-shadow-sm">
              {primaryName}
            </span>
          </div>
        </div>

        {/* ── RIGHT: CONTENT (counter-skew) ── */}
        <div className="flex-1 min-w-0 p-[1.25rem] py-[1rem]" style={{ transform: 'skewX(3deg)' }}>
          {/* Status + priority badges */}
          <div className="flex items-center gap-[0.375rem] mb-[0.25rem] flex-wrap">
            <span
              className="inline-flex items-center gap-[0.25rem] px-[0.5rem] py-[0.1875rem] rounded-[0.375rem] text-[0.625rem] font-bold uppercase tracking-[0.05em]"
              style={{
                background: `${statusConfig.color}15`,
                color: statusConfig.color,
              }}
            >
              <StatusIcon className={`h-[0.6875rem] w-[0.6875rem] ${statusConfig.pulse ? 'animate-spin' : ''}`} />
              {statusConfig.label}
            </span>
            <span
              className="inline-flex px-[0.375rem] py-[0.125rem] rounded-[0.25rem] text-[0.5625rem] font-bold uppercase tracking-[0.08em]"
              style={{ background: `${priorityConfig.color}12`, color: priorityConfig.color }}
            >
              {priorityConfig.label}
            </span>
            <span className="text-[0.6875rem] text-[#94A3B8] ml-auto">{timeAgo(task.updatedAt)}</span>
          </div>

          {/* Title */}
          <h3 className="sf-heading text-[0.9375rem] text-[#0F172A] leading-snug line-clamp-2">
            {task.label || task.task}
          </h3>

          {/* Description / output / error */}
          {(task.description || (isDone && task.output) || (isFailed && task.error)) && (
            <p
              className="text-[0.8125rem] line-clamp-2 leading-relaxed mt-[0.125rem]"
              style={{ color: isFailed ? '#EF4444' : '#64748B' }}
            >
              {isFailed ? task.error : isDone ? task.output : task.description}
            </p>
          )}

          {/* Progress bar */}
          {task.status === 'RUNNING' && task.progress > 0 && (
            <div className="mt-[0.5rem] h-[0.25rem] rounded-full overflow-hidden" style={{ background: `${primaryColor}10` }}>
              <div
                className="h-full rounded-full transition-all duration-700 ease-out"
                style={{
                  width: `${task.progress}%`,
                  background: `linear-gradient(90deg, ${primaryColor}, ${statusConfig.color})`,
                }}
              />
            </div>
          )}

          {/* Agent chain */}
          <div className="flex items-center gap-[0.5rem] mt-[0.375rem]">
            {agentMeta && (
              <span className="inline-flex items-center gap-[0.25rem]">
                <img
                  src={agentMeta.image}
                  alt={agentMeta.characterName}
                  className="w-[1.125rem] h-[1.125rem] rounded-[0.1875rem] object-cover object-top"
                  style={{ border: `1.5px solid ${agentMeta.colorDominant}30` }}
                />
                <span className="text-[0.75rem] font-bold" style={{ color: agentMeta.colorDominant }}>
                  {agentMeta.characterName}
                </span>
              </span>
            )}
            {assigneeMeta && agentMeta && assigneeMeta.characterId !== agentMeta.characterId && (
              <>
                <ArrowRight className="h-[0.625rem] w-[0.625rem] text-[#CBD5E1]" />
                <span className="inline-flex items-center gap-[0.25rem]">
                  <img
                    src={assigneeMeta.image}
                    alt={assigneeMeta.characterName}
                    className="w-[1.125rem] h-[1.125rem] rounded-[0.1875rem] object-cover object-top"
                    style={{ border: `1.5px solid ${assigneeMeta.colorDominant}30` }}
                  />
                  <span className="text-[0.75rem] font-bold" style={{ color: assigneeMeta.colorDominant }}>
                    {assigneeMeta.characterName}
                  </span>
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
