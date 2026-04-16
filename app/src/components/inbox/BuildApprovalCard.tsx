'use client';

/**
 * BuildApprovalCard — Inbox card for reviewing agent-built code.
 *
 * Shows: agent name + avatar, task title, file list, diff preview,
 * Goedkeuren (→ activateModule) / Afwijzen buttons.
 *
 * Pattern: same as CharacterApprovalCard but with code review affordances.
 */
import { useState } from 'react';
import { Check, X, GitBranch, FileCode, ChevronDown } from 'lucide-react';
import Image from 'next/image';
import { getCharacterById, getCharacterMeta } from '@/lib/chat/character-routing';
import { timeAgo } from '@/lib/timeAgo';

interface BuildPayload {
  agentTaskId: string;
  agentName: string;
  taskTitle: string;
  workDir: string;
  branchName: string;
  commitHash: string | null;
  files: string[];
  diffPreview: string;
}

interface BuildApprovalCardProps {
  id: string;
  status: string;
  payload: BuildPayload;
  updatedAt: string | Date;
  onApprove: () => void;
  onReject: () => void;
  isPending: boolean;
}

export function BuildApprovalCard({
  id,
  status,
  payload,
  updatedAt,
  onApprove,
  onReject,
  isPending,
}: BuildApprovalCardProps) {
  const [showDiff, setShowDiff] = useState(false);

  const charId = payload.agentName?.toLowerCase() || '';
  const char = getCharacterById(charId);
  const meta = char ? getCharacterMeta(char) : null;
  const color = meta?.colorDominant || '#3BA7E0';
  const image = meta?.image || '/api/team-image/alex';
  const name = meta?.characterName || payload.agentName || 'Agent';

  const isActionable = status.toUpperCase() === 'PENDING';
  const isApproved = status.toUpperCase() === 'APPROVED';
  const isRejected = status.toUpperCase() === 'REJECTED';

  return (
    <div
      className="rounded-[1rem] overflow-hidden transition-all duration-200"
      style={{
        background: 'rgba(255,255,255,0.85)',
        backdropFilter: 'blur(20px)',
        border: `1px solid ${isApproved ? '#22C55E' : isRejected ? '#EF4444' : color}25`,
      }}
    >
      {/* Gradient accent bar */}
      <div className="h-[0.1875rem]" style={{ background: `linear-gradient(90deg, ${color}, ${color}60, transparent)` }} />

      <div className="p-[1rem]">
        {/* Header: avatar + info */}
        <div className="flex items-start gap-[0.75rem]">
          <div
            className="relative w-[2.75rem] h-[2.75rem] rounded-[0.625rem] overflow-hidden shrink-0"
            style={{ border: `2px solid ${color}40` }}
          >
            <Image src={image} alt={name} fill className="object-cover object-[center_15%]" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-[0.5rem]">
              <span className="text-[0.875rem] font-semibold text-[#0F172A]">{name}</span>
              <span
                className="text-[0.5625rem] font-semibold uppercase tracking-[0.06em] px-[0.375rem] py-[0.0625rem] rounded-[0.25rem]"
                style={{ background: `${color}15`, color }}
              >
                Build
              </span>
            </div>
            <p className="text-[0.8125rem] text-[#0F172A] font-medium mt-[0.125rem]">{payload.taskTitle}</p>
            <p className="text-[0.6875rem] text-[#94A3B8] mt-[0.125rem]">{timeAgo(updatedAt)}</p>
          </div>
        </div>

        {/* Branch + commit info */}
        <div className="flex items-center gap-[0.5rem] mt-[0.75rem] text-[0.6875rem] text-[#64748B]">
          <GitBranch className="h-[0.75rem] w-[0.75rem]" style={{ color }} />
          <code className="font-mono text-[0.625rem] bg-[#F1F5F9] px-[0.375rem] py-[0.0625rem] rounded">
            {payload.branchName}
          </code>
          {payload.commitHash && (
            <code className="font-mono text-[0.625rem] text-[#94A3B8]">
              {payload.commitHash.slice(0, 7)}
            </code>
          )}
        </div>

        {/* File list */}
        {payload.files.length > 0 && (
          <div className="mt-[0.75rem] space-y-[0.25rem]">
            <p className="text-[0.6875rem] font-medium text-[#64748B]">
              {payload.files.length} bestand{payload.files.length !== 1 ? 'en' : ''} gewijzigd:
            </p>
            <div className="max-h-[6rem] overflow-y-auto space-y-[0.125rem]">
              {payload.files.map((f) => (
                <div key={f} className="flex items-center gap-[0.375rem] text-[0.625rem]">
                  <FileCode className="h-[0.625rem] w-[0.625rem] text-[#94A3B8] shrink-0" />
                  <span className="font-mono text-[#64748B] truncate">{f}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Diff preview (collapsible) */}
        {payload.diffPreview && (
          <div className="mt-[0.5rem]">
            <button
              onClick={() => setShowDiff(!showDiff)}
              className="flex items-center gap-[0.25rem] text-[0.6875rem] font-medium hover:underline"
              style={{ color }}
            >
              <ChevronDown className={`h-[0.75rem] w-[0.75rem] transition-transform ${showDiff ? 'rotate-180' : ''}`} />
              {showDiff ? 'Verberg diff' : 'Bekijk diff'}
            </button>
            {showDiff && (
              <pre className="mt-[0.375rem] max-h-[12rem] overflow-auto rounded-[0.5rem] bg-[#0F172A] text-[#E2E8F0] p-[0.75rem] text-[0.625rem] font-mono whitespace-pre-wrap">
                {payload.diffPreview}
              </pre>
            )}
          </div>
        )}

        {/* Actions */}
        {isActionable && (
          <div className="flex gap-[0.5rem] mt-[0.75rem]">
            <button
              onClick={onApprove}
              disabled={isPending}
              className="flex-1 flex items-center justify-center gap-[0.375rem] rounded-[0.5rem] py-[0.5rem] text-[0.75rem] font-semibold text-white transition-all disabled:opacity-50"
              style={{ background: `linear-gradient(135deg, ${color}, ${color}CC)` }}
            >
              <Check className="h-[0.75rem] w-[0.75rem]" />
              Goedkeuren & Activeren
            </button>
            <button
              onClick={onReject}
              disabled={isPending}
              className="flex items-center justify-center gap-[0.375rem] rounded-[0.5rem] py-[0.5rem] px-[1rem] text-[0.75rem] font-semibold text-[#EF4444] border border-[#EF4444]/30 hover:bg-[#EF4444]/10 transition-all disabled:opacity-50"
            >
              <X className="h-[0.75rem] w-[0.75rem]" />
              Afwijzen
            </button>
          </div>
        )}

        {/* Status badges for decided approvals */}
        {isApproved && (
          <div className="flex items-center gap-[0.375rem] mt-[0.75rem] text-[0.75rem] font-semibold text-[#22C55E]">
            <Check className="h-[0.875rem] w-[0.875rem]" />
            Goedgekeurd & Geactiveerd
          </div>
        )}
        {isRejected && (
          <div className="flex items-center gap-[0.375rem] mt-[0.75rem] text-[0.75rem] font-semibold text-[#EF4444]">
            <X className="h-[0.875rem] w-[0.875rem]" />
            Afgewezen
          </div>
        )}
      </div>
    </div>
  );
}
