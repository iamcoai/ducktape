import { create } from 'zustand';
import type { Socket } from 'socket.io-client';
import type { CharacterMeta } from '@/lib/chat/character-routing';
import type { ReactionData } from '@/components/chat/MessageReactions';

// ── Types ─────────────────────────────────────────────────────────

/** Why this message was spoken — drives UI affordances (handoff chip, etc.) */
export type MessageReason =
  | 'user'
  | 'explicit_mention'
  | 'team_broadcast'
  | 'last_speaker'
  | 'handoff';

export interface ToolCallEntry {
  name: string;
  input?: string;
  result?: string;
  status: 'running' | 'success' | 'error' | 'blocked';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  characterId?: string | null;
  characterMeta?: CharacterMeta | null;
  replyToId?: string | null;
  replyToAuthor?: string;
  replyToContent?: string;
  createdAt: Date;
  // Soul System extensions
  reason?: MessageReason;
  handoffFromId?: string | null;
  handedOffTo?: string[];
  // Tool calling (cowork inline card pattern)
  toolCalls?: ToolCallEntry[] | null;
}

interface StreamingMessage {
  id: string;
  content: string;
  characterId?: string;
  characterMeta?: CharacterMeta | null;
  toolCalls?: ToolCallEntry[];
}

interface TypingCharacter {
  id: string;
  name: string;
}

// ── Store interface ───────────────────────────────────────────────

interface ChatSocketState {
  // State
  sessionId: string | null;
  messages: ChatMessage[];
  reactions: Record<string, ReactionData[]>;
  streamingMessage: StreamingMessage | null;
  typingCharacter: TypingCharacter | null;
  connected: boolean;
  userId: string | null;
  // Soul System state
  teamMemberIds: string[];
  hint: string | null;
  /** Timestamp van laatste stopChat-klik — stale chat:response events
   *  die binnen 2s na stop binnenkomen worden genegeerd (anti-flicker). */
  stoppedAt: number;

  // Actions
  init: (sessionId: string, userId: string) => void;
  disconnect: () => void;
  sendMessage: (content: string) => void;
  addReaction: (messageId: string, emoji: string) => void;
  removeReaction: (messageId: string, emoji: string) => void;
  setMessages: (msgs: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => void;
  setTeamMemberIds: (ids: string[]) => void;
  stopChat: () => void;
  clearHint: () => void;
}

// ── Socket ref (kept outside store to avoid serialization issues) ─

let _socket: Socket | null = null;

// ── Store ─────────────────────────────────────────────────────────

const STOP_GUARD_MS = 2000;

export const useChatSocket = create<ChatSocketState>()((set, get) => ({
  // Initial state
  sessionId: null,
  messages: [],
  reactions: {},
  streamingMessage: null,
  typingCharacter: null,
  connected: false,
  userId: null,
  stoppedAt: 0,
  teamMemberIds: [],
  hint: null,

  // ── init ────────────────────────────────────────────────────────
  init: (sessionId: string, userId: string) => {
    const prev = get();

    // Always update userId (may have changed after re-login / DB reset)
    if (prev.userId !== userId) {
      set({ userId });
    }

    // Skip if already initialized for this exact session with a live socket
    if (prev.sessionId === sessionId && _socket && _socket.connected) return;

    // If same session but socket died (strict mode re-mount), just reconnect
    // WITHOUT clearing messages — they're still valid
    const isSameSession = prev.sessionId === sessionId;

    // Tear down previous connection
    if (_socket) {
      _socket.removeAllListeners();
      _socket.disconnect();
      _socket = null;
    }

    // Only clear messages when switching to a DIFFERENT session
    if (isSameSession) {
      set({ userId, connected: false });
    } else {
      set({
        sessionId,
        userId,
        messages: [],
        reactions: {},
        streamingMessage: null,
        typingCharacter: null,
        connected: false,
        teamMemberIds: [],
        hint: null,
      });
    }

    // Dynamic import so we never pull socket.io-client into SSR bundles.
    import('@/lib/socket/client').then(({ getSocket }) => {
      console.log('[chat-socket] Socket client loaded, connecting...');
      const socket = getSocket();
      _socket = socket;

      // ── Connection lifecycle ───────────────────────────────────
      socket.on('connect', () => {
        console.log('[chat-socket] Connected:', socket.id, 'joining session:', sessionId);
        set({ connected: true });
        socket.emit('chat:join', { sessionId, userId });
      });

      socket.on('disconnect', () => {
        set({ connected: false });
      });

      // ── chat:messages — initial history load after join ────────
      socket.on('chat:messages', (payload: {
        messages: Array<{
          id: string;
          role: string;
          content: string;
          characterId?: string | null;
          characterMeta?: CharacterMeta | null;
          replyToId?: string | null;
          replyToAuthor?: string;
          replyToContent?: string;
          createdAt: string;
          reason?: string | null;
          handoffFromId?: string | null;
          handedOffTo?: string | null; // JSON string from DB
        }>;
        reactions?: Record<string, ReactionData[]>;
        teamMemberIds?: string[];
      }) => {
        const parseHandedOffTo = (raw: string | null | undefined): string[] => {
          if (!raw) return [];
          try {
            const v = JSON.parse(raw);
            return Array.isArray(v) ? v.map(String) : [];
          } catch {
            return [];
          }
        };
        const msgs: ChatMessage[] = (payload.messages || []).map((m) => ({
          id: m.id,
          role: m.role.toLowerCase() as ChatMessage['role'],
          content: m.content,
          characterId: m.characterId ?? null,
          characterMeta: m.characterMeta ?? null,
          replyToId: m.replyToId ?? null,
          replyToAuthor: m.replyToAuthor,
          replyToContent: m.replyToContent,
          createdAt: new Date(m.createdAt),
          // Hydrate soul handoff fields from persisted DB rows
          reason: (m.reason ?? undefined) as ChatMessage['reason'],
          handoffFromId: m.handoffFromId ?? null,
          handedOffTo: parseHandedOffTo(m.handedOffTo),
          toolCalls: (m as any).toolCalls ?? null,
        }));
        set({
          messages: msgs,
          reactions: payload.reactions ?? {},
          teamMemberIds: payload.teamMemberIds ?? [],
        });
      });

      // ── chat:message:new — single new message appended ─────────
      socket.on('chat:message:new', (msg: {
        id: string;
        role: string;
        content: string;
        characterId?: string | null;
        characterMeta?: CharacterMeta | null;
        replyToId?: string | null;
        replyToAuthor?: string;
        replyToContent?: string;
        createdAt: string;
        reason?: MessageReason;
        handoffFromId?: string | null;
        handedOffTo?: string[];
      }) => {
        const state = get();
        // Deduplicate — skip if we already have this message ID
        if (state.messages.some((m) => m.id === msg.id)) return;

        const newMsg: ChatMessage = {
          id: msg.id,
          role: msg.role.toLowerCase() as ChatMessage['role'],
          content: msg.content,
          characterId: msg.characterId ?? null,
          characterMeta: msg.characterMeta ?? null,
          replyToId: msg.replyToId ?? null,
          replyToAuthor: msg.replyToAuthor,
          replyToContent: msg.replyToContent,
          createdAt: new Date(msg.createdAt),
          reason: msg.reason,
          handoffFromId: msg.handoffFromId ?? null,
          handedOffTo: msg.handedOffTo ?? [],
          toolCalls: (msg as any).toolCalls ?? null,
        };

        // If there was a streaming message with same ID, clear it
        const clearStreaming = state.streamingMessage?.id === msg.id;
        set({
          messages: [...state.messages, newMsg],
          streamingMessage: clearStreaming ? null : state.streamingMessage,
          typingCharacter: null,
        });
      });

      // ── chat:response — streaming content chunks ───────────────
      socket.on('chat:response', (payload: {
        sessionId: string;
        messageId: string;
        content: string;
        characterId?: string;
        characterMeta?: CharacterMeta | null;
        done?: boolean;
      }) => {
        // Anti-stale-after-stop: negeer chunks die binnen STOP_GUARD_MS na
        // een stopChat-klik binnenkomen — die hebben de Socket al verlaten
        // voordat de abort effect had.
        const stoppedAt = get().stoppedAt;
        if (stoppedAt && Date.now() - stoppedAt < STOP_GUARD_MS) return;

        if (payload.done) {
          // DON'T clear streamingMessage here — keep showing it until
          // chat:message:new replaces it (prevents avatar flash/disappear).
          // The message:new handler clears streamingMessage when the final
          // message with the same ID arrives.
          return;
        }
        set((state) => ({
          streamingMessage: {
            id: payload.messageId,
            content: payload.content,
            characterId: payload.characterId,
            characterMeta: payload.characterMeta ?? null,
            // Preserve accumulated tool calls across content updates
            toolCalls: state.streamingMessage?.id === payload.messageId
              ? state.streamingMessage.toolCalls
              : undefined,
          },
        }));
      });

      // ── chat:tool_use — inline tool call cards (cowork pattern) ──
      socket.on('chat:tool_use', (payload: {
        sessionId: string;
        messageId: string;
        characterId: string;
        tool: string;
        input?: string;
        result?: string;
        status: 'running' | 'success' | 'error' | 'blocked';
      }) => {
        set((state) => {
          const current = state.streamingMessage;
          if (!current || current.id !== payload.messageId) return state;
          const existing = current.toolCalls ?? [];
          // Update existing entry or add new one
          const idx = existing.findIndex(t => t.name === payload.tool && t.status === 'running');
          const entry: ToolCallEntry = {
            name: payload.tool,
            input: payload.input,
            result: payload.result,
            status: payload.status,
          };
          const updated = idx >= 0
            ? existing.map((t, i) => i === idx ? entry : t)
            : [...existing, entry];
          return {
            streamingMessage: { ...current, toolCalls: updated },
          };
        });
      });

      // ── chat:typing — character typing indicator ───────────────
      socket.on('chat:typing', (payload: {
        characterId: string;
        characterName: string;
        isTyping: boolean;
      }) => {
        const stoppedAt = get().stoppedAt;
        if (stoppedAt && Date.now() - stoppedAt < STOP_GUARD_MS) return;
        if (payload.isTyping) {
          set({ typingCharacter: { id: payload.characterId, name: payload.characterName } });
        } else {
          // Only clear if it's the same character
          const current = get().typingCharacter;
          if (current?.id === payload.characterId) {
            set({ typingCharacter: null });
          }
        }
      });

      // ── chat:reaction:added ────────────────────────────────────
      socket.on('chat:reaction:added', (payload: {
        messageId: string;
        emoji: string;
        userId: string;
      }) => {
        set((state) => {
          const prev = state.reactions[payload.messageId] || [];
          const idx = prev.findIndex((r) => r.emoji === payload.emoji);
          const isMe = payload.userId === state.userId;

          if (idx === -1) {
            // New emoji group
            return {
              reactions: {
                ...state.reactions,
                [payload.messageId]: [...prev, { emoji: payload.emoji, count: 1, reacted: isMe }],
              },
            };
          }

          // Existing emoji group — increment count
          const updated = prev.map((r, i) =>
            i === idx
              ? { ...r, count: r.count + 1, reacted: r.reacted || isMe }
              : r
          );
          return {
            reactions: { ...state.reactions, [payload.messageId]: updated },
          };
        });
      });

      // ── chat:hint — planner returned an empty plan, nudge user ──
      socket.on('chat:hint', (payload: { message: string }) => {
        set({ hint: payload.message });
      });

      // ── chat:team:updated — server confirmed team change ───────
      socket.on('chat:team:updated', (payload: { sessionId: string; teamMemberIds: string[] }) => {
        if (payload.sessionId === get().sessionId) {
          set({ teamMemberIds: payload.teamMemberIds });
        }
      });

      // ── chat:stopped — server acked a stop request ─────────────
      socket.on('chat:stopped', () => {
        set({
          streamingMessage: null,
          typingCharacter: null,
        });
      });

      // ── chat:reaction:removed ──────────────────────────────────
      socket.on('chat:reaction:removed', (payload: {
        messageId: string;
        emoji: string;
        userId: string;
      }) => {
        set((state) => {
          const prev = state.reactions[payload.messageId] || [];
          const idx = prev.findIndex((r) => r.emoji === payload.emoji);
          if (idx === -1) return state;

          const item = prev[idx];
          const isMe = payload.userId === state.userId;
          const newCount = item.count - 1;

          if (newCount <= 0) {
            // Remove the group entirely
            const filtered = prev.filter((_, i) => i !== idx);
            const newReactions = { ...state.reactions };
            if (filtered.length === 0) {
              delete newReactions[payload.messageId];
            } else {
              newReactions[payload.messageId] = filtered;
            }
            return { reactions: newReactions };
          }

          // Decrement count
          const updated = prev.map((r, i) =>
            i === idx
              ? { ...r, count: newCount, reacted: isMe ? false : r.reacted }
              : r
          );
          return {
            reactions: { ...state.reactions, [payload.messageId]: updated },
          };
        });
      });

      // If already connected (reconnect case), join immediately
      if (socket.connected) {
        set({ connected: true });
        socket.emit('chat:join', { sessionId, userId });
      } else {
        socket.connect();
      }
    }).catch((err) => {
      console.error('[chat-socket] Failed to load socket client:', err);
    });
  },

  // ── disconnect ──────────────────────────────────────────────────
  //
  // IMPORTANT: do NOT null `sessionId` here. React 18 strict-mode (and any
  // useEffect re-run triggered by session refetch / parent re-render) will
  // call disconnect() → init() back-to-back with the SAME sessionId. If we
  // null sessionId here, the next init() sees `prev.sessionId = null` and
  // takes the "different session" branch, which wipes `messages: []`. That
  // causes the character bubble + avatar to visibly flash and disappear
  // between the first render and the socket reconnect that refills history.
  //
  // By preserving sessionId, init() correctly detects `isSameSession === true`
  // on the remount and skips the messages wipe. True session switches (nav
  // to another chat) still work because init() will be called with a
  // DIFFERENT sessionId, which correctly enters the clear branch.
  disconnect: () => {
    if (_socket) {
      const sid = get().sessionId;
      if (sid) {
        _socket.emit('chat:leave', { sessionId: sid });
      }
      _socket.removeAllListeners();
      _socket.disconnect();
      _socket = null;
    }
    set({
      connected: false,
      streamingMessage: null,
      typingCharacter: null,
    });
  },

  // ── sendMessage ─────────────────────────────────────────────────
  sendMessage: (content: string) => {
    const { sessionId, userId } = get();
    if (!_socket || !sessionId) return;
    // Reset stop-guard — nieuwe user-turn, stale-filter moet niet blokkeren.
    set({ stoppedAt: 0 });
    _socket.emit('chat:message', { sessionId, content, userId });
  },

  // ── addReaction ─────────────────────────────────────────────────
  addReaction: (messageId: string, emoji: string) => {
    const { userId } = get();
    if (!_socket) return;
    _socket.emit('chat:reaction:add', { messageId, emoji, userId });
  },

  // ── removeReaction ──────────────────────────────────────────────
  removeReaction: (messageId: string, emoji: string) => {
    const { userId } = get();
    if (!_socket) return;
    _socket.emit('chat:reaction:remove', { messageId, emoji, userId });
  },

  // ── setMessages — for local manipulation (delete, edit) ────────
  setMessages: (msgs) => {
    set((state) => ({
      messages: typeof msgs === 'function' ? msgs(state.messages) : msgs,
    }));
  },

  // ── setTeamMemberIds — persist picker selection to server ──────
  setTeamMemberIds: (ids: string[]) => {
    const { sessionId } = get();
    if (!_socket || !sessionId) return;
    // Optimistic local update
    set({ teamMemberIds: ids });
    _socket.emit('chat:set-team', { sessionId, teamMemberIds: ids });
  },

  // ── stopChat — interrupt a running team turn ───────────────────
  // Belangrijk: we resetten de UI state ONMIDDELLIJK (niet wachten op
  // server-echo) en zetten een "stopped until" timestamp zodat stale
  // chat:response events die nog binnenkomen genegeerd worden.
  stopChat: () => {
    const { sessionId } = get();
    if (!_socket || !sessionId) return;
    _socket.emit('chat:stop', { sessionId });
    set({
      streamingMessage: null,
      typingCharacter: null,
      stoppedAt: Date.now(),
    });
  },

  // ── clearHint — dismiss the empty-plan nudge toast ─────────────
  clearHint: () => set({ hint: null }),
}));
