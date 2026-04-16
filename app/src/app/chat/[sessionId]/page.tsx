'use client';

import { useEffect, useRef, useCallback, useState, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useChatSocket, type ChatMessage } from '@/lib/stores/chat-socket';
import {
  Send, Loader2, Bot, User, ArrowLeft, Square,
  Copy, Check, Pencil, Trash2, RefreshCw, Reply, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

import Image from 'next/image';
import { Textarea } from '@/components/ui/textarea';

import { ModelSelector } from '@/components/chat/model-selector';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { useChatStore } from '@/lib/stores/chat-store';
import { cn } from '@/lib/utils';
import { DocumentMentionPopover } from '@/components/chat/document-mention-popover';
import { TaggedDocumentChips } from '@/components/chat/tagged-document-chips';
import { DocumentSidePanel } from '@/components/chat/document-side-panel';
// AdminChat (daemon) removed — unified engine handles all chat modes
import { MessageRenderer } from '@/components/chat/message-renderer';
import { MentionPicker } from '@/components/chat/MentionPicker';
import { getAllCharacters, getCharacterByName, getCharacterMeta, type CharacterMeta } from '@/lib/chat/character-routing';

import { EmojiPicker } from '@/components/chat/EmojiPicker';
import { MessageReactions } from '@/components/chat/MessageReactions';
import { TeamBadge } from '@/components/chat/team-badge';
import { HandoffChip, HandoffOutgoingChip } from '@/components/chat/handoff-chip';

// Fallback models if API hasn't been synced yet
const FALLBACK_MODELS = [
  { value: 'anthropic/claude-sonnet-4-20250514', label: 'Claude Sonnet 4', isDefault: true },
  { value: 'anthropic/claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5', isDefault: false },
];

type ChatMessageMeta = {
  delegatedAgentId?: string | null;
  delegatedTaskId?: string | null;
};

export default function ChatSessionPage() {
  const params = useParams<{ sessionId: string }>();
  const router = useRouter();
  const sessionId = params.sessionId;

  const { data: session } = useSession();
  const isAdmin = session?.user?.role === 'ADMIN';

  const { selectedModel, setSelectedModel, setActiveSession } = useChatStore();
  // Dynamic model list from API
  const [availableModels, setAvailableModels] = useState(FALLBACK_MODELS);

  useEffect(() => {
    fetch('/api/models')
      .then((r) => r.ok ? r.json() : null)
      .then((models) => {
        if (models && models.length > 0) {
          setAvailableModels(models);
          // Set default model if current selection isn't in the list
          const defaultModel = models.find((m: { isDefault: boolean }) => m.isDefault);
          if (defaultModel && !models.find((m: { value: string }) => m.value === selectedModel)) {
            setSelectedModel(defaultModel.value);
          }
        }
      })
      .catch(() => {}); // fallback to hardcoded
  }, [selectedModel, setSelectedModel]);

  // @mention document state
  const [taggedDocs, setTaggedDocs] = useState<{ id: string; name: string }[]>([]);
  const [mentionQuery, setMentionQuery] = useState('');
  const [showMention, setShowMention] = useState(false);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);

  // @mention character state
  const [charMentionQuery, setCharMentionQuery] = useState('');
  const [showCharMention, setShowCharMention] = useState(false);
  const allCharacters = getAllCharacters();

  const taggedDocIds = taggedDocs.map((d) => d.id);

  const [input, setInput] = useState('');

  // ── Socket.IO store ────────────────────────────────────────────
  const {
    messages: socketMessages,
    streamingMessage,
    typingCharacter,
    reactions,
    sendMessage: socketSend,
    addReaction,
    removeReaction,
    connected,
    setMessages,
    teamMemberIds,
    setTeamMemberIds,
    hint,
    clearHint,
    stopChat,
  } = useChatSocket();

  // Init socket on mount, disconnect on unmount / session change.
  // CRITICAL: skip init when session is still loading (user?.id is undefined).
  // Without this guard, the effect runs twice: once with empty userId, then
  // again when NextAuth resolves. The disconnect() → init() cycle between
  // those two runs wipes messages for ~16ms, causing the avatar flash bug.
  const userId = session?.user?.id;
  useEffect(() => {
    if (!userId) return; // wait for NextAuth to resolve
    const store = useChatSocket.getState();
    store.init(sessionId, userId);
    return () => store.disconnect();
  }, [sessionId, userId]);

  type RenderMessage = ChatMessage & { _streaming?: boolean };

  // Merge socket messages with in-flight streaming message for rendering
  const messages: RenderMessage[] = useMemo(() => {
    const base: RenderMessage[] = [...socketMessages];
    if (streamingMessage) {
      // Only append if not already in the list (dedup)
      if (!base.some((m) => m.id === streamingMessage.id)) {
        base.push({
          id: streamingMessage.id,
          role: 'assistant',
          content: streamingMessage.content,
          characterId: streamingMessage.characterId ?? null,
          characterMeta: streamingMessage.characterMeta ?? null,
          createdAt: new Date(),
          _streaming: true,
          toolCalls: streamingMessage.toolCalls ?? null,
        });
      }
    }
    return base;
  }, [socketMessages, streamingMessage]);

  // Helper to extract text — socket messages use plain `content` string
  const getMessageText = (msg: any): string => {
    if (typeof msg.content === 'string') return msg.content;
    if (Array.isArray(msg.parts)) return msg.parts.filter((p: any) => p.type === 'text').map((p: any) => p.text).join('');
    return '';
  };

  // isLoading and activeTyping are defined after localTyping state below
  const error: Error | null = null; // Errors handled via socket events now

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isNearBottomRef = useRef(true);

  // Reactions — driven by Socket.IO store
  const toggleReaction = useCallback((messageId: string, emoji: string, _characterId?: string) => {
    const existing = reactions[messageId] || [];
    const found = existing.find((r) => r.emoji === emoji);
    if (found?.reacted) {
      removeReaction(messageId, emoji);
    } else {
      addReaction(messageId, emoji);
    }
  }, [reactions, addReaction, removeReaction]);

  // Reply threading — local state
  const [replyingTo, setReplyingTo] = useState<{ id: string; author: string; text: string; color?: string } | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  function parseMessageMeta(value: unknown): ChatMessageMeta | null {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      const parsed = JSON.parse(value) as ChatMessageMeta;
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }

  // Track active session for sidebar highlight
  useEffect(() => {
    setActiveSession(sessionId);
  }, [sessionId, setActiveSession]);

  // History is loaded via socket chat:messages event — mark loaded when messages arrive or when connected with 0 messages
  useEffect(() => {
    if (socketMessages.length > 0) {
      setHistoryLoaded(true);
    }
  }, [socketMessages.length]);
  // Also mark loaded after a short delay if connected but no messages (empty session)
  useEffect(() => {
    if (connected && !historyLoaded) {
      const t = setTimeout(() => setHistoryLoaded(true), 500);
      return () => clearTimeout(t);
    }
  }, [connected, historyLoaded]);

  // Smart auto-scroll: only scroll if user is near the bottom
  const checkIfNearBottom = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    isNearBottomRef.current = scrollHeight - scrollTop - clientHeight < 150;
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.addEventListener('scroll', checkIfNearBottom, { passive: true });
    return () => el.removeEventListener('scroll', checkIfNearBottom);
  }, [checkIfNearBottom]);

  useEffect(() => {
    if (isNearBottomRef.current && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleTextareaChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setInput(e.target.value);
      const el = e.target;
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 200)}px`;

      // Detect @ mention
      const val = e.target.value;
      const cursorPos = e.target.selectionStart || 0;
      const textBeforeCursor = val.slice(0, cursorPos);
      const atMatch = textBeforeCursor.match(/@(\w*)$/);

      if (atMatch) {
        const q = atMatch[1];
        // Check if the query matches any character name prefix
        const matchesCharacter = allCharacters.some((c) =>
          c.name.toLowerCase().startsWith(q.toLowerCase())
        );
        if (matchesCharacter || q === '') {
          // Show character picker (it also serves as entry point — empty query shows all)
          setCharMentionQuery(q);
          setShowCharMention(true);
          setShowMention(false);
        } else {
          // No character match — fall through to document mention
          setShowCharMention(false);
          setMentionQuery(q);
          setShowMention(true);
        }
      } else {
        setShowMention(false);
        setShowCharMention(false);
      }
    },
    [allCharacters]
  );

  function handleCharacterMentionSelect(name: string) {
    // Replace @query with @Name at the START of input
    const cursorPos = textareaRef.current?.selectionStart || input.length;
    const textBeforeCursor = input.slice(0, cursorPos);
    const atIdx = textBeforeCursor.lastIndexOf('@');
    const after = input.slice(cursorPos);
    // Everything before the @ + the text after cursor, prepended with @Name
    const before = input.slice(0, atIdx);
    const newInput = `@${name} ${before}${after}`.trim() + ' ';
    setInput(newInput);
    setShowCharMention(false);
    textareaRef.current?.focus();
  }

  function handleMentionSelect(doc: { id: string; name: string }) {
    // Replace @query with @[DocName](id) in input
    const cursorPos = textareaRef.current?.selectionStart || input.length;
    const textBeforeCursor = input.slice(0, cursorPos);
    const atIdx = textBeforeCursor.lastIndexOf('@');
    const before = input.slice(0, atIdx);
    const after = input.slice(cursorPos);
    const newInput = `${before}@[${doc.name}] ${after}`;

    setInput(newInput);
    setShowMention(false);

    // Add to tagged docs (avoid duplicates)
    if (!taggedDocs.find((d) => d.id === doc.id)) {
      setTaggedDocs((prev) => [...prev, { id: doc.id, name: doc.name }]);
    }

    textareaRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Don't submit on Enter when mention popover is open
    if ((showMention || showCharMention) && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === 'Escape')) {
      if (e.key === 'Escape') {
        setShowMention(false);
        setShowCharMention(false);
      }
      return; // Let the popover handle these keys
    }

    // Escape cancels reply
    if (e.key === 'Escape' && replyingTo) {
      setReplyingTo(null);
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !isLoading) {
        handleSubmit(e as unknown as React.FormEvent<HTMLFormElement>);
        if (textareaRef.current) textareaRef.current.style.height = 'auto';
      }
    }
  }

  // Insert emoji at cursor position in textarea
  const insertEmoji = useCallback((emoji: string) => {
    const textarea = textareaRef.current;
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newValue = input.slice(0, start) + emoji + input.slice(end);
      setInput(newValue);
      requestAnimationFrame(() => {
        textarea.selectionStart = textarea.selectionEnd = start + emoji.length;
        textarea.focus();
      });
    } else {
      setInput((prev) => prev + emoji);
    }
  }, [input]);

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2000);
  }

  function copyMessage(content: string, id: string) {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    showToast('Gekopieerd!');
    setTimeout(() => setCopiedId(null), 2000);
  }

  function deleteMessage(id: string) {
    setMessages((prev) => prev.filter((m) => m.id !== id));
    setDeleteConfirmId(null);
  }

  function startEdit(id: string, content: string) {
    setEditingId(id);
    setEditContent(content);
  }

  function submitEdit(id: string) {
    const idx = messages.findIndex((m) => m.id === id);
    if (idx === -1) return;
    // Keep messages up to and including the edited one, drop subsequent AI response
    const trimmed = messages.slice(0, idx + 1);
    setMessages(trimmed.map((m) =>
      m.id === id ? { ...m, content: editContent } : m
    ));
    setEditingId(null);
    // Re-send the edited content so the server generates a new response
    socketSend(editContent);
  }

  function formatTime(date: Date | undefined) {
    if (!date) return '';
    return new Date(date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }

  // Admin Chat mode is now unified — all tools + @mention routing
  // work through the same AI Chat endpoint. No separate mode needed.

  /* ═══════════════════════════════════════════════════════════════════
     RENDER — Bright Premium SaaS AI Team Chat
     Multi-select squad → chat with large avatars + character colors.
     Designed for 14-inch (1440×900) screens. BRIGHT MODE.
     ═══════════════════════════════════════════════════════════════════ */

  // Default suggested team when starting a new conversation — core 4 covers
  // the widest set of use cases: CEO strategy + Growth + Sales + Project lead.
  const DEFAULT_TEAM = ['alex', 'sanne', 'max', 'mark'];
  const [selectedChars, setSelectedChars] = useState<Set<string>>(() => new Set(DEFAULT_TEAM));
  const [chatStarted, setChatStarted] = useState(false);
  const toggleChar = (id: string) => setSelectedChars((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  // Optimistic local typing state — shows character avatar INSTANTLY
  // before the server's chat:typing event arrives
  const [localTyping, setLocalTyping] = useState<{ id: string; name: string } | null>(null);

  // When the session loads with an existing team (from DB), hydrate local state
  useEffect(() => {
    if (teamMemberIds.length > 0) {
      setSelectedChars(new Set(teamMemberIds));
      setChatStarted(true);
    }
  }, [teamMemberIds]);

  const startChatWithSelected = () => {
    const selected = allCharacters.filter((c) => selectedChars.has(c.id));
    if (selected.length === 0) return;
    const names = selected.map((c) => c.name);
    // Multi-character greeting uses @mentions for EACH character so the
    // turn planner queues all of them in order instead of relying on the
    // chain logic to pick them up from Alex's response.
    const greeting = names.length === 1
      ? `@${names[0]} Hoi! Stel jezelf voor en vertel wat je voor me kan doen.`
      : `${names.map(n => `@${n}`).join(' ')} Hoi team! Stel je kort voor — wie ben je, wat is je rol, en waar kun je mij mee helpen?`;
    setChatStarted(true);
    // Persist the team server-side so refresh + future turns know the room
    setTeamMemberIds(selected.map((c) => c.id));
    // Show typing indicator INSTANTLY — don't wait for server
    setLocalTyping({ id: selected[0].id, name: selected[0].name });
    socketSend(greeting);
  };

  // Clear local typing ONLY when the server confirms typing via chat:typing.
  //
  // CRITICAL: do NOT clear on socketMessages.length change. The user's own
  // message broadcasts back from the server (~50ms) BEFORE the server emits
  // chat:typing (~60-80ms). If we clear localTyping on the first condition,
  // `activeTyping` becomes null for the ~15ms gap between the user-msg
  // broadcast and the chat:typing arrival. That unmounts the typing bubble
  // for one frame, making the character avatar visibly flash and disappear.
  // Frame-by-frame DOM recorder confirmed this exact race in dev mode.
  useEffect(() => {
    if (typingCharacter) setLocalTyping(null);
  }, [typingCharacter]);

  const isLoading = !!streamingMessage || !!typingCharacter || !!localTyping;
  const activeTyping = typingCharacter || localTyping;

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim()) return;
    socketSend(input);
    setInput('');
    setReplyingTo(null);
  };

  return (
    <div className="onboard-root flex h-[calc(100vh-7.5rem)] md:h-[calc(100vh-3.5rem)] bg-white">
    <div className="flex flex-col flex-1 min-w-0">

      {/* ── Header — clean, minimal ────────────────────────── */}
      <header className="flex items-center gap-[0.5rem] border-b border-zinc-200 bg-white px-[0.75rem] py-[0.375rem] shrink-0 z-10">
        <Button variant="ghost" size="icon" className="md:hidden h-[2rem] w-[2rem]" onClick={() => router.push('/chat')}><ArrowLeft className="h-[1rem] w-[1rem]" /></Button>
        <ModelSelector value={selectedModel} models={availableModels} onValueChange={setSelectedModel} disabled={isLoading} />
        <TeamBadge teamMemberIds={teamMemberIds} onChange={setTeamMemberIds} />
        <div className="flex-1" />
        {isLoading && (
          <Button
            variant="outline"
            size="sm"
            onClick={stopChat}
            className="h-[1.75rem] gap-[0.25rem] text-[0.75rem]"
          >
            <Square className="h-[0.5rem] w-[0.5rem] fill-current" /> Stop
          </Button>
        )}
        {!connected && <span className="text-[0.6875rem] text-amber-600 font-medium">Verbinden...</span>}
      </header>

      {/* ── Messages ──────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto bg-[#FAFBFD]" ref={scrollRef as any}>
        <div className="max-w-[52rem] mx-auto py-[1.25rem] px-[1rem] space-y-[1rem]">

          {!historyLoaded && (
            <div className="flex flex-col items-center justify-center gap-[0.75rem] pt-[6rem]">
              <Loader2 className="h-[1.5rem] w-[1.5rem] text-zinc-400 animate-spin" />
              <p className="text-[0.8125rem] text-zinc-400">Laden...</p>
            </div>
          )}

          {/* ═══ EMPTY STATE — ready to chat ═══ */}
          {historyLoaded && messages.length === 0 && !chatStarted && (
            <div className="flex flex-col items-center justify-center pt-[4rem] text-center">
              <div className="flex -space-x-[0.75rem] mb-[1rem]">
                {(teamMemberIds ?? []).slice(0, 6).map((id) => {
                  const char = allCharacters.find((c) => c.id === id);
                  return char ? (
                    <div key={id} className="w-[3rem] h-[3rem] rounded-[0.5rem] overflow-hidden border-[2px] border-white" style={{ transform: 'skewX(-3deg)', boxShadow: `0 0 0.5rem ${char.color.dominant}20` }}>
                      <img src={`/api/team-image/${char.id}`} alt={char.name} className="w-full h-full object-cover object-top" style={{ transform: 'skewX(3deg) scale(1.06)' }} />
                    </div>
                  ) : null;
                })}
              </div>
              <h2 className="sf-heading text-[1.25rem] text-[#0F172A] mb-[0.25rem]">Klaar om te beginnen</h2>
              <p className="text-[0.875rem] text-[#64748B]">Typ een bericht om het gesprek te starten</p>
            </div>
          )}

          {/* ═══ MESSAGES ═══ */}
          {messages.map((message, idx) => {
            // Resolve characterMeta — 3 fallback layers:
            // 1. Direct from message (DB history or socket broadcast)
            // 2. From characterId lookup (if meta was lost in serialization)
            // 3. From preceding user message @mention
            let charMeta: CharacterMeta | null = message.characterMeta ?? null;
            if (!charMeta && message.characterId && message.role === 'assistant') {
              const char = allCharacters.find(c => c.id === message.characterId);
              if (char) charMeta = getCharacterMeta(char);
            }
            if (!charMeta && message.role === 'assistant') {
              const prevUserMsg = [...messages].slice(0, idx).reverse().find((m) => m.role === 'user');
              if (prevUserMsg) {
                const prevText = getMessageText(prevUserMsg);
                const atMatch = prevText.match(/^@(\w+)\s/);
                if (atMatch) {
                  const char = getCharacterByName(atMatch[1]);
                  if (char) charMeta = getCharacterMeta(char);
                }
              }
            }
            const msgToolCalls: { name: string; input: unknown; result: string; error?: string }[] | null = (message as any).toolCalls ?? null;
            const isChar = message.role === 'assistant' && !!charMeta;
            const dom = charMeta?.colorDominant || '#6B7280';

            const handoffFromId = (message as any).handoffFromId as string | null | undefined;
            const handedOffTo = ((message as any).handedOffTo as string[] | undefined) ?? [];

            return (
            <div key={message.id} className="contents">
            {handoffFromId && message.role === 'assistant' && (
              <HandoffChip fromCharacterId={handoffFromId} />
            )}
            <div className={cn('group flex gap-[0.75rem]', message.role === 'user' ? 'flex-row-reverse' : '')}>
              {/* Avatar — BIG */}
              <div className="shrink-0 pt-[0.125rem]">
                {message.role === 'assistant' ? (
                  isChar ? (
                    <div className="relative h-[4.125rem] w-[4.125rem] overflow-hidden rounded-full border-[2.5px] shadow-[0_0.125rem_0.75rem_rgba(0,0,0,0.08)]" style={{ borderColor: dom }}>
                      <Image src={charMeta!.image} alt={charMeta!.characterName} fill sizes="4.5rem" className="object-cover object-top" />
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-[4.125rem] w-[4.125rem] rounded-full bg-zinc-100 border-[2.5px] border-zinc-200"><Bot className="h-[1.5rem] w-[1.5rem] text-zinc-500" /></div>
                  )
                ) : (
                  <div className="flex items-center justify-center h-[3.75rem] w-[3.75rem] rounded-full bg-gradient-to-br from-[#3BA7E0] to-[#8B5CF6] shadow-[0_0.125rem_0.75rem_rgba(59,167,224,0.2)]"><User className="h-[1.375rem] w-[1.375rem] text-white" /></div>
                )}
              </div>
              {/* Content */}
              <div className="max-w-[75%] min-w-0">

                {isChar && (
                  <div className="flex items-center gap-[0.375rem] mb-[0.25rem] ml-[0.125rem]">
                    <span className="text-[0.8125rem] font-bold" style={{ color: dom }}>{charMeta!.characterName}</span>
                    <span className="rounded-[0.1875rem] px-[0.3125rem] py-[0.0625rem] text-[0.5625rem] font-semibold" style={{ background: `${dom}14`, color: dom }}>{allCharacters.find(c => c.id === charMeta!.characterId)?.role || 'AI'}</span>
                    <span className="text-[0.625rem] text-zinc-400 ml-auto">{formatTime((message as any).createdAt)}</span>
                  </div>
                )}
                {message.role === 'user' && <div className="flex justify-end mb-[0.125rem] mr-[0.125rem]"><span className="text-[0.625rem] text-zinc-400">{formatTime((message as any).createdAt)}</span></div>}

                {/* Reply context — if this message is a reply, show the referenced message */}
                {replyingTo && false /* TODO: reply context on sent messages needs message-level metadata — skipped for now, only the input preview is active */}

                <div className={cn('relative rounded-[0.875rem] text-[0.9375rem] leading-[1.65] px-[1rem] py-[0.75rem]',
                  message.role === 'user' ? 'rounded-tr-[0.25rem] bg-gradient-to-br from-[#3BA7E0] to-[#6EC1E4] text-white shadow-[0_0.125rem_0.5rem_rgba(59,167,224,0.2)]'
                    : isChar ? 'rounded-tl-[0.25rem] bg-white border shadow-[0_0.125rem_0.75rem_rgba(0,0,0,0.04)]'
                    : 'rounded-tl-[0.25rem] bg-white border border-zinc-200 text-zinc-900 shadow-[0_0.0625rem_0.25rem_rgba(0,0,0,0.04)]')}
                  style={isChar ? { borderColor: `${dom}33`, borderLeft: `3px solid ${dom}` } : undefined}>

                  {msgToolCalls && msgToolCalls.length > 0 && (
                    <div className="space-y-[0.375rem] mb-[0.625rem]">
                      {msgToolCalls.map((tc: any, i: number) => {
                        const isRunning = tc.status === 'running';
                        const isError = tc.status === 'error' || tc.status === 'blocked';
                        const statusColor = isRunning ? dom : isError ? '#EF4444' : '#22C55E';
                        // Only show result in expanded section, not input (no dev jargon)
                        const hasExpandable = !!tc.result;
                        return (
                          <details key={i} className="rounded-[0.5rem] border text-[0.75rem] overflow-hidden" style={{ borderColor: `${statusColor}30`, background: `${statusColor}06` }}>
                            <summary className="flex cursor-pointer items-center gap-[0.5rem] px-[0.625rem] py-[0.375rem] select-none">
                              {isRunning ? (
                                <Loader2 className="h-[0.75rem] w-[0.75rem] animate-spin shrink-0" style={{ color: statusColor }} />
                              ) : isError ? (
                                <span className="h-[0.75rem] w-[0.75rem] shrink-0 text-[0.625rem] leading-[0.75rem] text-center" style={{ color: statusColor }}>✕</span>
                              ) : (
                                <span className="h-[0.75rem] w-[0.75rem] shrink-0 text-[0.625rem] leading-[0.75rem] text-center" style={{ color: statusColor }}>✓</span>
                              )}
                              <span className="font-semibold text-[0.6875rem]" style={{ color: dom }}>{tc.name}</span>
                              {isRunning && (
                                <span className="text-[0.625rem] ml-auto" style={{ color: `${dom}80` }}>bezig...</span>
                              )}
                            </summary>
                            {hasExpandable && (
                              <div className="border-t px-[0.625rem] py-[0.375rem]" style={{ borderColor: `${statusColor}20` }}>
                                <pre className="max-h-[8rem] overflow-auto whitespace-pre-wrap text-[0.625rem] text-zinc-500">{tc.result.slice(0, 2000)}</pre>
                              </div>
                            )}
                          </details>
                        );
                      })}
                    </div>
                  )}

                  {editingId === message.id ? (
                    <div className="flex flex-col gap-[0.375rem]">
                      <Textarea value={editContent} onChange={(e) => setEditContent(e.target.value)} className="min-h-[2.5rem] text-[0.875rem]" autoFocus />
                      <div className="flex gap-[0.25rem] justify-end"><Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Annuleer</Button><Button size="sm" onClick={() => submitEdit(message.id)}>Opslaan</Button></div>
                    </div>
                  ) : (
                    <>
                      <MessageRenderer content={getMessageText(message)} onDocClick={(name) => {
                        const found = taggedDocs.find((d) => d.name === name);
                        if (found) { setActiveDocId(found.id); } else { fetch(`/api/knowledge/search-for-mention?q=${encodeURIComponent(name)}`).then(r => r.json()).then(docs => { if (docs.length > 0) setActiveDocId(docs[0].id); }); }
                      }} />
                      {/* Streaming cursor — pulsing block at end of actively streaming messages */}
                      {(message as any)._streaming && (
                        <span className="inline-block h-[1rem] w-[0.375rem] animate-pulse rounded-[0.0625rem] align-middle ml-[0.125rem]" style={{ backgroundColor: `${dom}88` }} />
                      )}
                    </>
                  )}
                </div>

                {/* Reactions */}
                <MessageReactions reactions={reactions[message.id] || []} accentColor={dom} onToggle={(emoji) => toggleReaction(message.id, emoji, charMeta?.characterId)} />

                {/* Action bar — UNDER the message, left-aligned, visible on hover */}
                {!editingId && (
                  <div className="mt-[0.375rem] opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-[0.25rem]">
                    <button onClick={() => setReplyingTo({ id: message.id, author: isChar ? charMeta!.characterName : 'Jij', text: getMessageText(message), color: dom })} className="flex items-center gap-[0.25rem] px-[0.375rem] py-[0.1875rem] rounded-[0.25rem] hover:bg-zinc-100 text-zinc-400 hover:text-zinc-700 text-[0.6875rem] transition" title="Beantwoorden"><Reply className="h-[0.8125rem] w-[0.8125rem]" /><span className="hidden sm:inline">Antwoord</span></button>
                    <EmojiPicker onSelect={(emoji) => toggleReaction(message.id, emoji, charMeta?.characterId)} accentColor={dom} size="sm" alwaysVisible />
                    <button onClick={() => copyMessage(getMessageText(message), message.id)} className="flex items-center gap-[0.25rem] px-[0.375rem] py-[0.1875rem] rounded-[0.25rem] hover:bg-zinc-100 text-zinc-400 hover:text-zinc-700 text-[0.6875rem] transition" title="Kopiëren">{copiedId === message.id ? <Check className="h-[0.8125rem] w-[0.8125rem] text-emerald-500" /> : <Copy className="h-[0.8125rem] w-[0.8125rem]" />}</button>
                    {message.role === 'user' && <button onClick={() => startEdit(message.id, getMessageText(message))} className="flex items-center gap-[0.25rem] px-[0.375rem] py-[0.1875rem] rounded-[0.25rem] hover:bg-zinc-100 text-zinc-400 hover:text-zinc-700 text-[0.6875rem] transition" title="Bewerken"><Pencil className="h-[0.8125rem] w-[0.8125rem]" /></button>}
                    {message.role === 'assistant' && idx === messages.length - 1 && <button onClick={() => { const lastUser = [...messages].reverse().find((m) => m.role === 'user'); if (lastUser) socketSend(getMessageText(lastUser)); }} className="flex items-center gap-[0.25rem] px-[0.375rem] py-[0.1875rem] rounded-[0.25rem] hover:bg-zinc-100 text-zinc-400 hover:text-zinc-700 text-[0.6875rem] transition" title="Opnieuw"><RefreshCw className="h-[0.8125rem] w-[0.8125rem]" /></button>}
                    <button onClick={() => setDeleteConfirmId(message.id)} className="flex items-center gap-[0.25rem] px-[0.375rem] py-[0.1875rem] rounded-[0.25rem] hover:bg-red-50 text-zinc-400 hover:text-red-500 text-[0.6875rem] transition" title="Verwijderen"><Trash2 className="h-[0.8125rem] w-[0.8125rem]" /></button>
                  </div>
                )}
                {handedOffTo.length > 0 && message.role === 'assistant' && (
                  <HandoffOutgoingChip toCharacterIds={handedOffTo} />
                )}
              </div>
            </div>
            </div>);
          })}

          {/* Loading — bouncing dots with typing character.
              Uses `activeTyping` (typingCharacter || localTyping) so the avatar
              is shown INSTANTLY when the user clicks "Start gesprek", before
              the server's chat:typing event arrives (~500ms round-trip). */}
          {activeTyping && !streamingMessage && (() => {
            const pc = allCharacters.find((c) => c.id === activeTyping.id) ?? null;
            const ld = pc?.color.dominant || '#6B7280';
            return (
              <div className="flex gap-[0.75rem]">
                <div className="shrink-0 pt-[0.125rem]">
                  {pc ? <div className="relative h-[4.125rem] w-[4.125rem] overflow-hidden rounded-full border-[2.5px]" style={{ borderColor: ld }}><Image src={`/api/team-image/${pc.id}`} alt={pc.name} fill sizes="4.5rem" className="object-cover object-top" /></div>
                    : <div className="flex items-center justify-center h-[4.125rem] w-[4.125rem] rounded-full bg-zinc-100 border-[2.5px] border-zinc-200"><Bot className="h-[1.5rem] w-[1.5rem] text-zinc-500" /></div>}
                </div>
                <div className="min-w-0">
                  {pc && <div className="flex items-center gap-[0.25rem] mb-[0.25rem] ml-[0.125rem]"><span className="text-[0.8125rem] font-bold" style={{ color: ld }}>{pc.name}</span></div>}
                  <div className="rounded-[0.875rem] rounded-tl-[0.25rem] bg-white border px-[1rem] py-[0.75rem] shadow-[0_0.0625rem_0.25rem_rgba(0,0,0,0.04)]" style={pc ? { borderColor: `${ld}33`, borderLeft: `3px solid ${ld}` } : undefined}>
                    <div className="flex items-center gap-[0.5rem]">
                      <span className="flex gap-[0.1875rem]">
                        <span className="h-[0.4375rem] w-[0.4375rem] animate-bounce rounded-full" style={{ backgroundColor: `${ld}88`, animationDelay: '0ms' }} />
                        <span className="h-[0.4375rem] w-[0.4375rem] animate-bounce rounded-full" style={{ backgroundColor: `${ld}88`, animationDelay: '150ms' }} />
                        <span className="h-[0.4375rem] w-[0.4375rem] animate-bounce rounded-full" style={{ backgroundColor: `${ld}88`, animationDelay: '300ms' }} />
                      </span>
                      <span className="text-[0.875rem] text-zinc-500">{activeTyping.name} denkt na...</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {error && <div className="flex justify-center"><div className="rounded-[0.5rem] border border-red-200 bg-red-50 text-red-700 px-[1rem] py-[0.5rem] text-[0.875rem]">Er ging iets mis. Probeer het opnieuw.</div></div>}
        </div>
      </div>

      {/* ── Input ─────────────────────────────────────────────── */}
      <div className="border-t border-zinc-200 bg-white shrink-0">
        <div className="max-w-[52rem] mx-auto px-[1rem] pt-[0.375rem]"><TaggedDocumentChips documents={taggedDocs} onRemove={(id) => setTaggedDocs((prev) => prev.filter((d) => d.id !== id))} /></div>

        {/* Reply preview bar */}
        {replyingTo && (
          <div className="max-w-[52rem] mx-auto px-[1rem] pt-[0.375rem]">
            <div className="flex items-center gap-[0.5rem] rounded-[0.5rem] bg-zinc-50 px-[0.75rem] py-[0.375rem]">
              <div className="h-[1rem] w-[0.1875rem] shrink-0 rounded-full" style={{ backgroundColor: replyingTo.color || '#3BA7E0' }} />
              <span className="text-[0.75rem] text-zinc-500">
                Antwoord aan{' '}
                <span className="font-semibold" style={{ color: replyingTo.color || '#3BA7E0' }}>
                  {replyingTo.author}
                </span>
              </span>
              <span className="flex-1 truncate text-[0.75rem] text-zinc-400">
                {replyingTo.text.length > 60 ? replyingTo.text.slice(0, 60) + '...' : replyingTo.text}
              </span>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                className="flex h-[1.25rem] w-[1.25rem] shrink-0 items-center justify-center rounded-[0.1875rem] text-zinc-400 transition-colors hover:bg-zinc-200 hover:text-zinc-700"
              >
                <X className="h-[0.625rem] w-[0.625rem]" />
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="max-w-[52rem] mx-auto flex items-end gap-[0.5rem] px-[1rem] pb-[0.75rem]">
          <div className="flex-1 relative">
            <MentionPicker query={charMentionQuery} visible={showCharMention} onSelect={handleCharacterMentionSelect} onClose={() => setShowCharMention(false)} />
            <DocumentMentionPopover query={mentionQuery} visible={showMention} onSelect={handleMentionSelect} onClose={() => setShowMention(false)} />
            <Textarea ref={textareaRef} value={input} onChange={handleTextareaChange} onKeyDown={handleKeyDown}
              placeholder={replyingTo ? `Antwoord aan ${replyingTo.author}...` : 'Type @naam voor een teamlid, @document voor kennis...'}
              className="min-h-[2.75rem] max-h-[10rem] resize-none rounded-[0.625rem] border-zinc-300 bg-zinc-50 text-[0.9375rem] placeholder:text-zinc-400 focus:border-[#3BA7E0] focus:ring-[#3BA7E0]/20 focus:bg-white pr-[2.5rem]"
              rows={1} disabled={isLoading} />
            {/* Emoji picker inside textarea area */}
            <div className="absolute right-[0.375rem] bottom-[0.375rem]">
              <EmojiPicker onSelect={insertEmoji} alwaysVisible size="sm" />
            </div>
          </div>
          {isLoading
            ? <Button type="button" variant="outline" onClick={() => { /* stop streaming — not yet supported via socket */ }} className="h-[2.75rem] w-[2.75rem] shrink-0 rounded-[0.625rem]"><Square className="h-[0.75rem] w-[0.75rem] fill-current" /></Button>
            : <button type="submit" disabled={!input.trim()} className="flex h-[2.75rem] w-[2.75rem] shrink-0 items-center justify-center rounded-[0.625rem] bg-gradient-to-br from-[#3BA7E0] to-[#6EC1E4] text-white shadow-[0_0.125rem_0.5rem_rgba(59,167,224,0.25)] transition hover:shadow-[0_0.25rem_0.75rem_rgba(59,167,224,0.35)] disabled:opacity-40 disabled:shadow-none"><Send className="h-[1rem] w-[1rem]" /></button>}
        </form>
      </div>
    </div>

    {activeDocId && <DocumentSidePanel documentId={activeDocId} sessionId={sessionId} onClose={() => setActiveDocId(null)} />}
    <Dialog open={!!deleteConfirmId} onOpenChange={(o) => { if (!o) setDeleteConfirmId(null); }}>
      <DialogContent><DialogHeader><DialogTitle>Bericht verwijderen?</DialogTitle><DialogDescription>Dit bericht wordt permanent verwijderd.</DialogDescription></DialogHeader>
        <DialogFooter><Button variant="outline" onClick={() => setDeleteConfirmId(null)}>Annuleren</Button><Button variant="destructive" onClick={() => deleteConfirmId && deleteMessage(deleteConfirmId)}>Verwijderen</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    {toastMsg && <div className="fixed bottom-[5.5rem] md:bottom-[2rem] left-1/2 -translate-x-1/2 z-50 rounded-[0.375rem] bg-zinc-900 px-[0.875rem] py-[0.375rem] text-[0.8125rem] font-medium text-white shadow-lg pointer-events-none">{toastMsg}</div>}
    {hint && (
      <div className="fixed bottom-[5.5rem] md:bottom-[2rem] left-1/2 -translate-x-1/2 z-50 flex items-center gap-[0.5rem] rounded-[0.5rem] border border-amber-200 bg-amber-50 px-[0.875rem] py-[0.5rem] text-[0.8125rem] font-medium text-amber-900 shadow-[0_0.25rem_1rem_rgba(0,0,0,0.08)]">
        <span>{hint}</span>
        <button onClick={clearHint} className="rounded-[0.25rem] px-[0.25rem] text-amber-700 hover:bg-amber-100" aria-label="Dismiss">
          <X className="h-[0.75rem] w-[0.75rem]" />
        </button>
      </div>
    )}
    </div>
  );
}
