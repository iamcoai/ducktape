'use client';

/**
 * AgentLiveCard — real-time view of an AI medewerker working on a task.
 *
 * Shows character avatar (AVATARFRAME pattern), live tool call timeline,
 * elapsed time, stop button. Updates via Socket.IO events.
 *
 * Design: COCREATORS Fortnite/glass card system with character colors.
 * Pattern: Ported from Multica agent-live-card.tsx (708 lines),
 * adapted for COCREATORS's Socket.IO + Soul System + AVATARFRAME branding.
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Bot, ChevronDown, ChevronRight, Loader2, Square, Brain,
  AlertCircle, Wrench, CheckCircle2, XCircle, Clock, Maximize2,
} from 'lucide-react';
import Image from 'next/image';
import { getCharacterById, getCharacterMeta } from '@/lib/chat/character-routing';
import type { TaskMessageEvent } from '@/lib/socket/task-events';

// ── Types ──

interface TimelineItem {
  seq: number;
  type: 'tool_use' | 'tool_result' | 'thinking' | 'text' | 'error';
  tool?: string;
  content?: string;
  input?: Record<string, unknown>;
  output?: string;
  timestamp: Date;
}

interface AgentLiveCardProps {
  taskId: string;
  agentName: string;
  characterId?: string;
  status: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
  startedAt?: string | null;
  task?: string;
  onCancel?: () => void;
}

// ── Helpers ──

function formatElapsed(startedAt: string): string {
  const elapsed = Date.now() - new Date(startedAt).getTime();
  const seconds = Math.floor(elapsed / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (minutes < 60) return `${minutes}m ${secs}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}u ${minutes % 60}m`;
}

function getToolIcon(tool?: string) {
  if (!tool) return <Wrench className="h-[0.75rem] w-[0.75rem]" />;
  const t = tool.toLowerCase();
  if (t.includes('search') || t.includes('grep') || t.includes('glob')) return '🔍';
  if (t.includes('read') || t.includes('list')) return '📄';
  if (t.includes('write') || t.includes('edit')) return '✏️';
  if (t.includes('bash') || t.includes('exec')) return '⚡';
  if (t.includes('db') || t.includes('query')) return '🗃️';
  if (t.includes('create') || t.includes('dispatch')) return '📋';
  return '🔧';
}

// ── Main Component ──

export function AgentLiveCard({
  taskId,
  agentName,
  characterId,
  status,
  startedAt,
  task,
  onCancel,
}: AgentLiveCardProps) {
  const [elapsed, setElapsed] = useState('');
  const [open, setOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [items, setItems] = useState<TimelineItem[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const seenSeqsRef = useRef(new Set<number>());

  // Subscribe to Socket.IO task:message events (Multica fetch-then-stream pattern)
  useEffect(() => {
    if (!taskId) return;

    let socket: ReturnType<typeof import('@/lib/socket/client').getSocket> | null = null;

    import('@/lib/socket/client').then(({ getSocket }) => {
      socket = getSocket();
      socket.emit('task:subscribe', { taskId });

      socket.on('task:message', (event: TaskMessageEvent) => {
        if (event.taskId !== taskId) return;
        // Dedup (Multica seenSeqs pattern)
        if (seenSeqsRef.current.has(event.seq)) return;
        seenSeqsRef.current.add(event.seq);

        const item: TimelineItem = {
          seq: event.seq,
          type: event.type,
          tool: event.tool,
          content: event.content,
          input: event.input,
          output: event.output,
          timestamp: new Date(event.timestamp),
        };
        setItems(prev => [...prev, item]);
      });
    }).catch(() => {
      // Socket not available (dev mode without custom server)
    });

    return () => {
      if (socket) {
        socket.emit('task:unsubscribe', { taskId });
        socket.off('task:message');
      }
    };
  }, [taskId]);

  // Resolve character for branding
  const character = characterId ? getCharacterById(characterId) : null;
  const charMeta = character ? getCharacterMeta(character) : null;
  const color = charMeta?.colorDominant || '#3BA7E0';
  const colorSecondary = charMeta?.colorSecondary || '#6EC1E4';
  const imagePath = character?.id ? `/api/team-image/${character.id}` : '/api/team-image/alex';

  // Elapsed timer
  useEffect(() => {
    if (!startedAt || (status !== 'RUNNING' && status !== 'QUEUED')) return;
    setElapsed(formatElapsed(startedAt));
    const interval = setInterval(() => setElapsed(formatElapsed(startedAt)), 1000);
    return () => clearInterval(interval);
  }, [startedAt, status]);

  // Auto-scroll timeline
  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [items, open]);

  const handleCancel = useCallback(async () => {
    if (cancelling || !onCancel) return;
    setCancelling(true);
    onCancel();
  }, [cancelling, onCancel]);

  const isActive = status === 'RUNNING' || status === 'QUEUED';
  const isDone = status === 'SUCCEEDED';
  const isFailed = status === 'FAILED' || status === 'CANCELLED';
  const toolCount = items.filter(i => i.type === 'tool_use').length;

  return (
    <div
      className="rounded-[1rem] overflow-hidden transition-all duration-300"
      style={{
        background: 'rgba(255,255,255,0.82)',
        backdropFilter: 'blur(24px)',
        border: `2px solid ${isActive ? color : isFailed ? '#EF4444' : '#22C55E'}25`,
        boxShadow: isActive ? `0 0.25rem 1.5rem ${color}15` : 'none',
      }}
    >
      {/* ── Gradient top accent bar ── */}
      <div
        className="h-[0.1875rem]"
        style={{
          background: `linear-gradient(90deg, ${color}, ${colorSecondary}, transparent)`,
        }}
      />

      {/* ── Header: AVATARFRAME-inspired layout ── */}
      <div
        className="flex items-center gap-[0.75rem] px-[1rem] py-[0.75rem] cursor-pointer select-none group"
        onClick={() => setOpen(!open)}
      >
        {/* Character portrait (small circle for inline card) */}
        <div
          className="relative w-[2.5rem] h-[2.5rem] rounded-[0.625rem] overflow-hidden shrink-0"
          style={{
            boxShadow: isActive ? `0 0 0.75rem ${color}30` : 'none',
            border: `2px solid ${color}40`,
          }}
        >
          <Image
            src={imagePath}
            alt={agentName}
            fill
            className="object-cover object-[center_15%]"
          />
          {/* Pulse ring when active */}
          {isActive && (
            <div
              className="absolute inset-0 rounded-[0.625rem] animate-ping"
              style={{ border: `2px solid ${color}30` }}
            />
          )}
        </div>

        {/* Status + name + elapsed */}
        <div className="flex items-center gap-[0.5rem] min-w-0 flex-1">
          {isActive && (
            <Loader2 className="h-[0.875rem] w-[0.875rem] animate-spin shrink-0" style={{ color }} />
          )}
          {isDone && (
            <CheckCircle2 className="h-[0.875rem] w-[0.875rem] shrink-0 text-[#22C55E]" />
          )}
          {isFailed && (
            <XCircle className="h-[0.875rem] w-[0.875rem] shrink-0 text-[#EF4444]" />
          )}

          <span className="sf-heading text-[0.8125rem] text-[#0F172A] truncate">
            {agentName}
          </span>

          {isActive && (
            <span className="sf-label text-[0.625rem] tabular-nums shrink-0" style={{ color }}>
              {status === 'QUEUED' ? 'wacht...' : elapsed}
            </span>
          )}

          {toolCount > 0 && (
            <span className="text-[0.6875rem] text-[#94A3B8] shrink-0">
              {toolCount} tools
            </span>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-[0.25rem] shrink-0">
          {isActive && onCancel && (
            <button
              onClick={(e) => { e.stopPropagation(); handleCancel(); }}
              disabled={cancelling}
              className="flex items-center gap-[0.25rem] rounded-[0.375rem] px-[0.5rem] py-[0.25rem] text-[0.6875rem] text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors disabled:opacity-50"
            >
              {cancelling
                ? <Loader2 className="h-[0.75rem] w-[0.75rem] animate-spin" />
                : <Square className="h-[0.75rem] w-[0.75rem]" />
              }
              <span className="sf-label text-[0.5625rem]">Stop</span>
            </button>
          )}
          <ChevronDown
            className={`h-[0.875rem] w-[0.875rem] text-[#94A3B8] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </div>
      </div>

      {/* ── Task description ── */}
      {task && (
        <div className="px-[1rem] pb-[0.5rem] -mt-[0.25rem]">
          <p className="text-[0.75rem] text-[#64748B] truncate">{task}</p>
        </div>
      )}

      {/* ── Collapsible timeline ── */}
      <div
        className={`grid transition-[grid-template-rows] duration-200 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
      >
        <div className="overflow-hidden">
          {items.length > 0 ? (
            <div
              ref={scrollRef}
              className="max-h-[20rem] overflow-y-auto border-t px-[1rem] py-[0.75rem] space-y-[0.25rem]"
              style={{ borderColor: `${color}15` }}
            >
              {items.map((item, idx) => (
                <TimelineRow key={`${item.seq}-${idx}`} item={item} color={color} />
              ))}
            </div>
          ) : (
            <div className="border-t px-[1rem] py-[1rem]" style={{ borderColor: `${color}15` }}>
              <p className="text-[0.75rem] text-[#94A3B8]">
                {isActive
                  ? 'Live output verschijnt hier zodra de agent begint...'
                  : 'Geen execution data beschikbaar voor deze run.'
                }
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Timeline Row Components ──

function TimelineRow({ item, color }: { item: TimelineItem; color: string }) {
  switch (item.type) {
    case 'tool_use': return <ToolCallRow item={item} color={color} />;
    case 'tool_result': return <ToolResultRow item={item} />;
    case 'thinking': return <ThinkingRow item={item} color={color} />;
    case 'text': return <TextRow item={item} />;
    case 'error': return <ErrorRow item={item} />;
    default: return null;
  }
}

function ToolCallRow({ item, color }: { item: TimelineItem; color: string }) {
  const [open, setOpen] = useState(false);
  const hasInput = item.input && Object.keys(item.input).length > 0;
  const summary = item.input
    ? (item.input as Record<string, string>).path
      || (item.input as Record<string, string>).query
      || (item.input as Record<string, string>).command?.slice(0, 80)
      || ''
    : '';

  return (
    <div>
      <button
        onClick={() => hasInput && setOpen(!open)}
        className="flex w-full items-center gap-[0.375rem] rounded-[0.375rem] px-[0.25rem] py-[0.25rem] text-[0.75rem] hover:bg-[#F1F5F9] transition-colors text-left"
      >
        {hasInput ? (
          <ChevronRight className={`h-[0.625rem] w-[0.625rem] text-[#94A3B8] transition-transform ${open ? 'rotate-90' : ''}`} />
        ) : (
          <span className="w-[0.625rem]" />
        )}
        <span className="text-[0.75rem]">{getToolIcon(item.tool)}</span>
        <span className="sf-heading text-[0.75rem]" style={{ color }}>{item.tool}</span>
        {summary && <span className="text-[0.6875rem] text-[#94A3B8] truncate">{summary}</span>}
      </button>
      {open && hasInput && (
        <pre className="ml-[1.5rem] mt-[0.25rem] max-h-[8rem] overflow-auto rounded-[0.375rem] bg-[#F8FAFC] p-[0.5rem] text-[0.6875rem] text-[#64748B] whitespace-pre-wrap break-all">
          {JSON.stringify(item.input, null, 2)}
        </pre>
      )}
    </div>
  );
}

function ToolResultRow({ item }: { item: TimelineItem }) {
  const [open, setOpen] = useState(false);
  const output = item.output ?? '';
  if (!output) return null;
  const preview = output.length > 100 ? output.slice(0, 100) + '...' : output;

  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-start gap-[0.375rem] rounded-[0.375rem] px-[0.25rem] py-[0.25rem] text-[0.6875rem] text-[#94A3B8] hover:bg-[#F1F5F9] transition-colors text-left"
      >
        <ChevronRight className={`h-[0.625rem] w-[0.625rem] mt-[0.125rem] transition-transform ${open ? 'rotate-90' : ''}`} />
        <span className="truncate">↳ {item.tool ? `${item.tool}: ` : ''}{preview}</span>
      </button>
      {open && (
        <pre className="ml-[1.5rem] mt-[0.25rem] max-h-[10rem] overflow-auto rounded-[0.375rem] bg-[#F8FAFC] p-[0.5rem] text-[0.6875rem] text-[#64748B] whitespace-pre-wrap break-all">
          {output.length > 4000 ? output.slice(0, 4000) + '\n... (afgekapt)' : output}
        </pre>
      )}
    </div>
  );
}

function ThinkingRow({ item, color }: { item: TimelineItem; color: string }) {
  const text = item.content ?? '';
  if (!text) return null;
  const preview = text.length > 120 ? text.slice(0, 120) + '...' : text;

  return (
    <div className="flex items-start gap-[0.375rem] px-[0.25rem] py-[0.25rem] text-[0.6875rem]">
      <Brain className="h-[0.75rem] w-[0.75rem] mt-[0.0625rem] shrink-0" style={{ color: `${color}60` }} />
      <span className="text-[#94A3B8] italic truncate">{preview}</span>
    </div>
  );
}

function TextRow({ item }: { item: TimelineItem }) {
  const text = item.content?.trim() ?? '';
  if (!text) return null;
  const last = text.split('\n').filter(Boolean).pop() ?? '';
  return (
    <div className="flex items-start gap-[0.375rem] px-[0.25rem] py-[0.25rem] text-[0.6875rem]">
      <span className="w-[0.75rem]" />
      <span className="text-[#64748B] truncate">{last}</span>
    </div>
  );
}

function ErrorRow({ item }: { item: TimelineItem }) {
  return (
    <div className="flex items-start gap-[0.375rem] px-[0.25rem] py-[0.25rem] text-[0.6875rem]">
      <AlertCircle className="h-[0.75rem] w-[0.75rem] mt-[0.0625rem] shrink-0 text-[#EF4444]" />
      <span className="text-[#EF4444]">{item.content}</span>
    </div>
  );
}
