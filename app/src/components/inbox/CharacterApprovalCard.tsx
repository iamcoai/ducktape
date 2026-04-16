'use client';

import { Check, X, Bot, FolderKanban, Zap } from 'lucide-react';
import { getCharacterById, getCharacterMeta } from '@/lib/chat/character-routing';
import { timeAgo } from '@/lib/timeAgo';

interface ApprovalPayload {
  action?: string;
  title?: string;
  description?: string;
  agentName?: string;
  agentId?: string;
  task?: string;
  requestedBy?: string;
  [key: string]: unknown;
}

interface CharacterApprovalCardProps {
  id: string;
  type: string;
  status: string;
  payload: ApprovalPayload;
  requesterName: string | null;
  updatedAt: string | Date;
  onApprove: () => void;
  onReject: () => void;
  isPending: boolean;
}

export function CharacterApprovalCard({
  id,
  type,
  status,
  payload,
  requesterName,
  updatedAt,
  onApprove,
  onReject,
  isPending,
}: CharacterApprovalCardProps) {
  const requestedBy = payload.requestedBy?.toLowerCase() || 'alex';
  const agentName = payload.agentName || '';
  const targetCharacterId = agentName.toLowerCase();

  const ceoChar = getCharacterById(requestedBy);
  const ceoMeta = ceoChar ? getCharacterMeta(ceoChar) : null;
  const targetChar = targetCharacterId ? getCharacterById(targetCharacterId) : null;
  const targetMeta = targetChar ? getCharacterMeta(targetChar) : null;

  const primaryMeta = targetMeta || ceoMeta;
  const primaryColor = primaryMeta?.colorDominant || '#3BA7E0';
  const primaryImage = primaryMeta?.image || ceoMeta?.image || '/api/team-image/alex';
  const primaryName = targetMeta?.characterName || ceoMeta?.characterName || 'Alex';

  const isDispatch = type === 'agent_dispatch';
  const isCreateTask = type === 'create_task';
  const title = payload.title || payload.task || 'Actie';
  const description = payload.description || payload.task || '';
  const isActionable = status.toUpperCase() === 'PENDING';

  const TypeIcon = isDispatch ? Bot : isCreateTask ? FolderKanban : Zap;

  return (
    <div
      className="group flex overflow-hidden transition-all duration-300 hover:translate-y-[-0.25rem] rounded-[0.75rem]"
      style={{
        background: 'rgba(255,255,255,0.82)',
        backdropFilter: 'blur(24px)',
        border: `2px solid ${primaryColor}30`,
        transform: 'skewX(-3deg)',
        boxShadow: `0 0.5rem 2rem ${primaryColor}10`,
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
        {/* Naam label onderaan het portret */}
        <div
          className="absolute bottom-0 left-0 right-0 px-[0.5rem] py-[0.375rem] text-center"
          style={{
            background: `linear-gradient(transparent, ${primaryColor}CC)`,
          }}
        >
          <span className="text-[0.6875rem] font-black uppercase tracking-[0.06em] text-white drop-shadow-sm">
            {primaryName}
          </span>
        </div>
      </div>

      {/* ── RIGHT: CONTENT (counter-skew) ── */}
      <div className="flex-1 min-w-0 p-[1.5rem] py-[1.25rem]" style={{ transform: 'skewX(3deg)' }}>
        {/* Type badge + status */}
        <div className="flex items-center gap-[0.5rem] mb-[0.375rem] flex-wrap">
          <span
            className="inline-flex items-center gap-[0.375rem] px-[0.75rem] py-[0.3125rem] rounded-[0.5rem] text-[0.75rem] font-black uppercase tracking-[0.06em]"
            style={{
              background: `${primaryColor}15`,
              color: primaryColor,
              boxShadow: `inset 0 0 0 1.5px ${primaryColor}20`,
            }}
          >
            <TypeIcon className="h-[0.875rem] w-[0.875rem]" />
            {isDispatch ? 'Agent Opdracht' : isCreateTask ? 'Nieuwe Taak' : type}
          </span>

          {isActionable ? (
            <span className="inline-flex items-center gap-[0.3125rem] text-[0.75rem] font-bold text-amber-600">
              <span className="relative flex h-[0.4375rem] w-[0.4375rem]">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex h-full w-full rounded-full bg-amber-500" />
              </span>
              Wacht op goedkeuring
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-[0.25rem] px-[0.5rem] py-[0.125rem] rounded-[0.375rem] text-[0.6875rem] font-black uppercase"
              style={{
                background: status.toLowerCase() === 'approved' ? '#22C55E18' : '#EF444418',
                color: status.toLowerCase() === 'approved' ? '#16A34A' : '#DC2626',
              }}
            >
              {status.toLowerCase() === 'approved' ? <Check className="h-[0.75rem] w-[0.75rem]" /> : <X className="h-[0.75rem] w-[0.75rem]" />}
              {status.toLowerCase()}
            </span>
          )}

          <span className="text-[0.75rem] text-[#94A3B8] ml-auto">{timeAgo(updatedAt)}</span>
        </div>

        {/* Title */}
        <h3 className="sf-heading text-[1.125rem] text-[#0F172A] leading-snug line-clamp-2 mb-[0.25rem]">
          {title}
        </h3>

        {/* Description */}
        {description && description !== title && (
          <p className="text-[0.875rem] text-[#64748B] line-clamp-2 leading-relaxed">
            {description}
          </p>
        )}

        {/* Requester → target */}
        <div className="flex items-center gap-[0.625rem] mt-[0.5rem]">
          {ceoMeta && (
            <span className="inline-flex items-center gap-[0.25rem]">
              <img
                src={ceoMeta.image}
                alt={ceoMeta.characterName}
                className="w-[1.25rem] h-[1.25rem] rounded-[0.25rem] object-cover object-top"
                style={{ border: `1.5px solid ${ceoMeta.colorDominant}40` }}
              />
              <span className="text-[0.75rem] text-[#64748B]">
                <span style={{ color: ceoMeta.colorDominant }} className="font-bold">{ceoMeta.characterName}</span>
              </span>
            </span>
          )}
          {isDispatch && targetMeta && (
            <span className="inline-flex items-center gap-[0.25rem]">
              <span className="text-[0.75rem] text-[#CBD5E1]">→</span>
              <img
                src={targetMeta.image}
                alt={targetMeta.characterName}
                className="w-[1.25rem] h-[1.25rem] rounded-[0.25rem] object-cover object-top"
                style={{ border: `1.5px solid ${targetMeta.colorDominant}40` }}
              />
              <span className="text-[0.75rem] font-bold" style={{ color: targetMeta.colorDominant }}>
                {targetMeta.characterName}
              </span>
            </span>
          )}
        </div>

        {/* ── CTA BUTTONS ── */}
        {isActionable && (
          <div className="flex gap-[0.625rem] mt-[1rem]">
            <button
              onClick={onApprove}
              disabled={isPending}
              className="sf-btn-approve flex-1 inline-flex items-center justify-center gap-[0.5rem] px-[1.5rem] py-[0.75rem] text-[0.9375rem] font-black uppercase tracking-[0.06em] text-white transition-all duration-200 hover:brightness-110 hover:scale-[1.02] active:scale-[0.97] disabled:opacity-50"
              style={{
                background: `linear-gradient(135deg, #22C55E, #16A34A)`,
                boxShadow: '0 0.25rem 1.5rem rgba(34,197,94,0.35), inset 0 1px 0 rgba(255,255,255,0.25)',
                clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 0.625rem), calc(100% - 0.625rem) 100%, 0 100%)',
              }}
            >
              <Check className="h-[1.125rem] w-[1.125rem]" />
              Goedkeuren
            </button>
            <button
              onClick={onReject}
              disabled={isPending}
              className="inline-flex items-center justify-center gap-[0.375rem] px-[1.25rem] py-[0.75rem] text-[0.9375rem] font-black uppercase tracking-[0.06em] text-[#EF4444] transition-all duration-200 hover:bg-red-50 hover:scale-[1.02] active:scale-[0.97] disabled:opacity-50"
              style={{
                background: 'rgba(239,68,68,0.06)',
                border: '2px solid rgba(239,68,68,0.2)',
                clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 0.625rem), calc(100% - 0.625rem) 100%, 0 100%)',
              }}
            >
              <X className="h-[1.125rem] w-[1.125rem]" />
              Afwijzen
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
