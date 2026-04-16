/**
 * Turn Executor — runs a sequence of PlannedTurns as a cohesive team response.
 *
 * Responsibilities:
 *   - Execute turns strictly sequentially (one character types at a time)
 *   - Stream each turn's LLM response via Socket.IO (chat:response chunks)
 *   - Parse >>> @id ... >>> end handoff blocks and append chained turns
 *   - Enforce a budget of 1 handoff per user turn (no runaway chains)
 *   - Respect user interrupts between turns (chat:stop)
 *   - Preserve the anti-flicker invariant: messageId === saved.id
 *
 * This replaces the inline streaming + chain logic that used to live in
 * socket/server.ts. The socket server now delegates the entire assistant
 * turn to this module.
 */
import type { Server as SocketServer } from 'socket.io';
import { streamText } from 'ai';
import { randomUUID } from 'crypto';
import { prisma } from '@/lib/prisma';
import { getModelForUser } from '@/lib/provider-routing';
import { getDefaultModel } from '@/lib/openrouter-config';
import {
  getCharacterById,
  getCharacterMeta,
  type CharacterMeta,
} from '@/lib/chat/character-routing';
import { assembleSystemPrompt, getCharacterAllowedTools } from './assemble';
import { parseHandoffBlocks, stripHandoffBlocks } from './handoff';
import { parseToolCalls, executeFunction, stripToolCalls } from '@/lib/co-ceo/function-layer';
import { redactText } from '@/lib/security/redact';
import type { CharacterId, PlannedTurn, TurnPlan, TurnReason } from './types';

// ── Interrupt registry ─────────────────────────────────────────────
// Shared across the process. Keyed by sessionId. Cleared at the start
// of each user turn (so a stale interrupt doesn't block the next turn).

const interruptedSessions = new Set<string>();

/** Per-session live abort controllers. Wanneer een stop-signal binnenkomt,
 *  aborten we ALLE actieve streamText-calls van die sessie direct — geen
 *  polling meer. Dit is het patroon dat OpenWebUI gebruikt. */
const activeAbortControllers = new Map<string, Set<AbortController>>();

export function registerAbortController(sessionId: string, ctrl: AbortController): () => void {
  const set = activeAbortControllers.get(sessionId) ?? new Set<AbortController>();
  set.add(ctrl);
  activeAbortControllers.set(sessionId, set);
  return () => {
    set.delete(ctrl);
    if (set.size === 0) activeAbortControllers.delete(sessionId);
  };
}

export function markSessionInterrupted(sessionId: string): void {
  interruptedSessions.add(sessionId);
  // Fire-abort ALLE actieve controllers — onmiddellijk, geen polling.
  const set = activeAbortControllers.get(sessionId);
  if (set) {
    for (const ctrl of set) {
      if (!ctrl.signal.aborted) {
        try { ctrl.abort(); } catch { /* ignore */ }
      }
    }
  }
  console.log(`[turn-executor] interrupted ${sessionId} — aborted ${set?.size ?? 0} active streams`);
}

export function clearSessionInterrupt(sessionId: string): void {
  interruptedSessions.delete(sessionId);
}

function isInterrupted(sessionId: string): boolean {
  return interruptedSessions.has(sessionId);
}

// ── Helpers ─────────────────────────────────────────────────────────

function roomKey(sessionId: string): string {
  return `chat:${sessionId}`;
}

export function genMessageId(): string {
  return randomUUID().replace(/-/g, '').slice(0, 25);
}

async function resolveModel(userId: string, sessionModel: string | null) {
  const adminDefault = await getDefaultModel();
  const modelId = sessionModel || adminDefault || 'anthropic/claude-sonnet-4-20250514';
  const route = await getModelForUser(userId, modelId);
  if (!route || !route.model) {
    throw new Error(`No AI model available for userId=${userId}, modelId=${modelId}. Check ProviderConnection table — the userId in the JWT may not match the DB.`);
  }
  return { modelId, route };
}

export async function loadRecentHistory(sessionId: string, limit = 20) {
  const messages = await prisma.message.findMany({
    where: { sessionId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: { role: true, content: true, characterId: true },
  });
  return messages
    .reverse()
    .map((m) => ({
      role: (m.role === 'USER' ? 'user' : 'assistant') as 'user' | 'assistant',
      // Prefix assistant messages with their character tag so the LLM can
      // see who said what in a multi-character conversation.
      content: m.characterId && m.role === 'ASSISTANT'
        ? `[${m.characterId}]: ${m.content ?? ''}`
        : m.content ?? '',
    }));
}

// ── The main loop ──────────────────────────────────────────────────

export interface ExecuteTurnsParams {
  io: SocketServer;
  sessionId: string;
  userId: string;
  sessionModel: string | null;
  plan: TurnPlan;
}

export interface ExecuteTurnsResult {
  completedCharacterIds: CharacterId[];
  interrupted: boolean;
  errors: Array<{ characterId: CharacterId; message: string }>;
}

/**
 * Execute a planned sequence of turns. Runs to completion, stops on user
 * interrupt, or halts the first character on an unrecoverable error (but
 * continues to the next character in the queue to give the team a chance).
 */
export async function executeTurns(
  params: ExecuteTurnsParams
): Promise<ExecuteTurnsResult> {
  const { io, sessionId, userId, sessionModel, plan } = params;

  // Reset any stale interrupt flag from a previous turn
  clearSessionInterrupt(sessionId);

  const queue: PlannedTurn[] = [...plan.turns];
  const completedCharacterIds: CharacterId[] = [];
  const errors: ExecuteTurnsResult['errors'] = [];
  let handoffBudget = Infinity; // No hard limit — characters collaborate until they reach a result
  let interrupted = false;
  let previousCharacterId: CharacterId | null = null;

  while (queue.length > 0) {
    console.log(`[turn-executor] queue check: ${queue.length} items: [${queue.map(q => q.characterId).join(',')}], completed so far: [${completedCharacterIds.join(',')}], budget: ${handoffBudget}`);
    if (isInterrupted(sessionId)) {
      interrupted = true;
      console.log(`[turn-executor] session ${sessionId} interrupted — halting queue`);
      break;
    }

    const turn = queue.shift()!;

    // No per-character limit. The handoffBudget (total handoffs allowed per user turn)
    // is the only safety net against infinite loops. Characters are free to hand back
    // and forth as long as the conversation is working toward a result.

    const character = getCharacterById(turn.characterId);
    if (!character) {
      console.warn(`[turn-executor] unknown character ${turn.characterId}, skipping`);
      continue;
    }
    const charMeta = getCharacterMeta(character);

    try {
      await runSingleTurn({
        io,
        sessionId,
        userId,
        sessionModel,
        turn,
        charMeta,
        userMessageClean: plan.cleanMessage,
        previousCharacterId,
        onHandoff: (block) => {
          if (handoffBudget <= 0) {
            console.log(
              `[turn-executor] handoff budget exhausted for ${turn.characterId} → ${block.targetId}`
            );
            return;
          }
          if (block.targetId === turn.characterId) return; // self-handoff no-op
          if (queue.some((q) => q.characterId === block.targetId)) return;
          if (!getCharacterById(block.targetId)) return;

          handoffBudget--;
          queue.push({
            characterId: block.targetId as CharacterId,
            reason: 'handoff',
            chainDepth: 1,
            contextHint: `${character.name} heeft jou aangeroepen voor hulp met een klant-gesprek.`,
            handoffBody: block.body,
            fromCharacterId: turn.characterId,
          });
          console.log(
            `[turn-executor] queued handoff: ${turn.characterId} → ${block.targetId} (queue now: ${queue.length} items, budget: ${handoffBudget})`
          );
        },
      });

      completedCharacterIds.push(turn.characterId);
      previousCharacterId = turn.characterId;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[turn-executor] error on ${turn.characterId}:`, err);
      errors.push({ characterId: turn.characterId, message });

      // Make sure typing indicator doesn't get stuck
      io.to(roomKey(sessionId)).emit('chat:typing', {
        characterId: charMeta.characterId,
        characterName: charMeta.characterName,
        isTyping: false,
      });
      io.to(roomKey(sessionId)).emit('chat:error', {
        error: `${character.name} kon niet antwoorden. Probeer het opnieuw.`,
        characterId: charMeta.characterId,
      });
      // Continue to next turn so the rest of the team can still respond
    }
  }

  return { completedCharacterIds, interrupted, errors };
}

// ── Single turn: typing → stream → handoff detect → save → message:new ──

interface RunSingleTurnParams {
  io: SocketServer;
  sessionId: string;
  userId: string;
  sessionModel: string | null;
  turn: PlannedTurn;
  charMeta: CharacterMeta;
  userMessageClean: string;
  previousCharacterId: CharacterId | null;
  onHandoff: (block: { targetId: string; body: string }) => void;
}

async function runSingleTurn(params: RunSingleTurnParams): Promise<void> {
  const {
    io, sessionId, userId, sessionModel, turn, charMeta,
    userMessageClean, previousCharacterId, onHandoff,
  } = params;

  // 1. Emit typing indicator
  io.to(roomKey(sessionId)).emit('chat:typing', {
    characterId: charMeta.characterId,
    characterName: charMeta.characterName,
    isTyping: true,
  });

  // 2. Resolve model + assemble prompt
  const { modelId, route } = await resolveModel(userId, sessionModel);
  const systemPrompt = await assembleSystemPrompt(turn.characterId, userId);

  // 3. Build conversation payload
  const history = await loadRecentHistory(sessionId, 20);
  const userPrompt = buildUserPromptForTurn(turn, userMessageClean);

  // 4. Stream!
  const messageId = genMessageId();
  let fullContent = '';

  // AbortController — geregistreerd in de activeAbortControllers-registry zodat
  // `markSessionInterrupted` direct kan aborten zonder polling. Bij een Stop-klik
  // wordt deze signal binnen milliseconden afgevuurd.
  const abortCtrl = new AbortController();
  const unregisterAbort = registerAbortController(sessionId, abortCtrl);
  // Safety: als de sessie al geïnterrupteerd is bij aanvang, abort direct.
  if (isInterrupted(sessionId)) abortCtrl.abort();

  const result = streamText({
    model: route.model,
    system: systemPrompt,
    messages: [
      ...history,
      { role: 'user' as const, content: userPrompt },
    ],
    abortSignal: abortCtrl.signal,
  });

  try {
    let toolCallDetected = false;
    for await (const chunk of result.textStream) {
      if (isInterrupted(sessionId)) break;
      fullContent += chunk;

      // As soon as <tool_call appears in the stream, STOP updating the display.
      // Everything before the tag is the genuine thinking ("Even checken...").
      // Everything after is hallucinated data that will be replaced by real tool results.
      if (!toolCallDetected && fullContent.includes('<tool_call')) {
        toolCallDetected = true;
        // Show only the text BEFORE the tool call — the real thinking
        const beforeTool = fullContent.split('<tool_call')[0].trim();
        if (beforeTool) {
          io.to(roomKey(sessionId)).emit('chat:response', {
            sessionId, messageId, content: beforeTool, done: false,
            characterId: charMeta.characterId, characterMeta: charMeta,
          });
        }
        continue; // Don't update display anymore — just accumulate for parsing
      }
      if (toolCallDetected) continue; // Still accumulating tool call XML

      const displayContent = stripToolCalls(fullContent);
      io.to(roomKey(sessionId)).emit('chat:response', {
        sessionId, messageId, content: displayContent, done: false,
        characterId: charMeta.characterId, characterMeta: charMeta,
      });
    }
  } catch (streamErr) {
    // LLM streaming error (API 401, rate limit, network).
    // Save whatever we accumulated so the user doesn't lose what they saw.
    console.error(`[turn-executor] ${charMeta.characterId} stream error:`, streamErr);
    if (!fullContent) {
      const msg = streamErr instanceof Error ? streamErr.message : String(streamErr);
      fullContent = `[Fout bij het genereren van antwoord: ${msg.slice(0, 200)}]`;
    }
  }

  // 5. Tool calling loop — THREE SEPARATE BUBBLES per iteration (cowork thought-flow pattern):
  //    Bubble 1: ONLY the short intro BEFORE the first <tool_call> ("Even checken...")
  //    Bubble 2: tool execution cards (collapsible, status)
  //    Bubble 3: findings/conclusion after tool results — streamed
  //
  //    CRITICAL: the LLM often hallucinates data BEFORE the tool call. We STRIP
  //    everything after the first sentence if it contains a <tool_call>, keeping
  //    only the genuine thinking text (typically "Even checken..." or similar).
  const fnContext = {
    userId,
    founderId: 'team' as string,
    io: io as any,
    roomKey: roomKey(sessionId),
  };
  let loopMessages: Array<{ role: 'user' | 'assistant'; content: string }> = [
    ...history,
    { role: 'user' as const, content: userPrompt },
    { role: 'assistant' as const, content: fullContent },
  ];
  const toolCallLog: Array<{ name: string; input?: string; result: string; status: 'success' | 'error' | 'blocked' }> = [];

  // MKB-friendly labels for tool calls — no dev jargon in the UI
  const TOOL_LABELS: Record<string, string> = {
    get_status: 'Werkruimte status ophalen',
    list_projects: 'Projecten bekijken',
    list_tasks: 'Taken ophalen',
    search_knowledge: 'Kennisbank doorzoeken',
    search_crm: 'CRM doorzoeken',
    search_contacts: 'Contacten zoeken',
    create_task: 'Taak aanmaken',
    create_project: 'Project aanmaken',
    create_lead: 'Lead aanmaken',
    create_contact: 'Contact aanmaken',
    dispatch_agent: 'Collega inschakelen',
    navigate: 'Navigeren',
    update_task_status: 'Taak status bijwerken',
    add_note_to_lead: 'Notitie toevoegen',
    log_time: 'Uren registreren',
  };
  const toolLabel = (name: string) => TOOL_LABELS[name] || name;

  // Clean tool input for display — remove internal fields, show only user-relevant args
  const cleanToolInput = (name: string, args: Record<string, unknown>): string | undefined => {
    const clean = { ...args };
    delete clean._callerName;
    const keys = Object.keys(clean);
    if (keys.length === 0) return undefined; // No user-relevant input
    return keys.map(k => `${k}: ${String(clean[k]).slice(0, 100)}`).join(', ');
  };

  // Helper to save + broadcast a message bubble
  const saveBubble = async (id: string, content: string, extra?: Record<string, unknown>) => {
    const saved = await prisma.message.create({
      data: {
        id,
        sessionId,
        role: 'ASSISTANT',
        content,
        model: modelId,
        characterId: charMeta.characterId,
        characterMeta: charMeta as any,
        reason: turn.reason,
        ...extra,
      } as any,
    });
    io.to(roomKey(sessionId)).emit('chat:message:new', {
      id: saved.id, sessionId, role: 'ASSISTANT', content,
      characterId: charMeta.characterId, characterMeta: charMeta,
      createdAt: saved.createdAt, reason: turn.reason,
      ...(extra?.toolCalls ? { toolCalls: extra.toolCalls } : {}),
    });
    return saved;
  };

  for (let loop = 0; loop < 3; loop++) {
    const calls = parseToolCalls(fullContent);
    if (calls.length === 0) break;

    console.log(`[turn-executor] ${charMeta.characterId} tool calls (loop ${loop + 1}): ${calls.map(c => c.name).join(', ')}`);

    // ── BUBBLE 1: Save ONLY the text BEFORE the first <tool_call> ──
    const thinkingText = (fullContent.includes('<tool_call')
      ? fullContent.split('<tool_call')[0]
      : stripToolCalls(fullContent)
    ).trim();
    if (thinkingText) {
      // Use the current streaming messageId for loop 0, fresh id for loop 1+
      const thinkingMsgId = loop === 0 ? messageId : genMessageId();
      await saveBubble(thinkingMsgId, thinkingText);
      io.to(roomKey(sessionId)).emit('chat:response', {
        sessionId, messageId: thinkingMsgId, content: thinkingText, done: true,
        characterId: charMeta.characterId, characterMeta: charMeta,
      });
    } else if (loop === 0) {
      // No thinking text but we need to close the streaming bubble
      io.to(roomKey(sessionId)).emit('chat:response', {
        sessionId, messageId, content: '', done: true,
        characterId: charMeta.characterId, characterMeta: charMeta,
      });
    }

    // ── BUBBLE 2: Tool execution (new message for the tool cards) ──
    const toolMsgId = genMessageId();
    const loopToolCalls: typeof toolCallLog = [];
    const allowedTools = getCharacterAllowedTools(turn.characterId);
    const resultMessages: string[] = [];

    for (const call of calls) {
      // Emit running status with MKB-friendly label
      io.to(roomKey(sessionId)).emit('chat:tool_use', {
        sessionId, messageId: toolMsgId,
        characterId: charMeta.characterId,
        tool: toolLabel(call.name),
        input: cleanToolInput(call.name, call.args as Record<string, unknown>),
        status: 'running',
      });
      // Also stream a minimal typing indicator for this bubble
      io.to(roomKey(sessionId)).emit('chat:response', {
        sessionId, messageId: toolMsgId, content: ' ', done: false,
        characterId: charMeta.characterId, characterMeta: charMeta,
      });

      if (allowedTools.length > 0 && !allowedTools.includes(call.name)) {
        const blocked = `Niet beschikbaar voor deze rol`;
        resultMessages.push(`[${call.name}]: ${blocked}`);
        loopToolCalls.push({ name: toolLabel(call.name), input: cleanToolInput(call.name, call.args as Record<string, unknown>), result: blocked, status: 'blocked' });
        io.to(roomKey(sessionId)).emit('chat:tool_use', {
          sessionId, messageId: toolMsgId, characterId: charMeta.characterId,
          tool: toolLabel(call.name), result: blocked, status: 'blocked',
        });
        continue;
      }
      try {
        call.args._callerName = charMeta.characterName;
        const fnResult = await executeFunction(call, fnContext);
        resultMessages.push(`[${call.name}]: ${fnResult.message}`);
        loopToolCalls.push({ name: toolLabel(call.name), input: cleanToolInput(call.name, call.args as Record<string, unknown>), result: fnResult.message.slice(0, 500), status: 'success' });
        io.to(roomKey(sessionId)).emit('chat:tool_use', {
          sessionId, messageId: toolMsgId, characterId: charMeta.characterId,
          tool: toolLabel(call.name), result: fnResult.message.slice(0, 200), status: 'success',
        });
      } catch (e) {
        const errMsg = e instanceof Error ? e.message : 'onbekend';
        resultMessages.push(`[Fout bij ${call.name}]: ${errMsg}`);
        loopToolCalls.push({ name: toolLabel(call.name), input: cleanToolInput(call.name, call.args as Record<string, unknown>), result: errMsg, status: 'error' });
        io.to(roomKey(sessionId)).emit('chat:tool_use', {
          sessionId, messageId: toolMsgId, characterId: charMeta.characterId,
          tool: toolLabel(call.name), result: errMsg, status: 'error',
        });
      }
    }
    toolCallLog.push(...loopToolCalls);

    // Save tool bubble — MKB-friendly summary, structured data in toolCalls JSON
    // Dedup: if same tool label appears multiple times, show count instead
    const labelCounts = new Map<string, { count: number; status: string }>();
    for (const tc of loopToolCalls) {
      const existing = labelCounts.get(tc.name);
      if (existing) { existing.count++; } else { labelCounts.set(tc.name, { count: 1, status: tc.status }); }
    }
    const toolSummary = [...labelCounts.entries()].map(([name, { count, status }]) =>
      `${status === 'success' ? '✓' : '✕'} ${name}${count > 1 ? ` (${count}×)` : ''}`
    ).join('\n');
    await saveBubble(toolMsgId, toolSummary, { toolCalls: loopToolCalls });
    io.to(roomKey(sessionId)).emit('chat:response', {
      sessionId, messageId: toolMsgId, content: toolSummary, done: true,
      characterId: charMeta.characterId, characterMeta: charMeta,
    });

    // ── BUBBLE 3: Stream the findings/conclusion ──
    loopMessages.push({ role: 'user', content: resultMessages.join('\n\n') });
    loopMessages.push({
      role: 'user',
      content: '[Systeem: de gebruiker ziet je eerdere tekst + tool resultaten al. Geef nu alleen je analyse en conclusie. Herhaal NIET je eerdere tekst of de ruwe tool data.]',
    });

    const conclusionMsgId = genMessageId();
    const reResult = streamText({
      model: route.model,
      system: systemPrompt,
      messages: loopMessages,
      abortSignal: abortCtrl.signal,
    });

    fullContent = '';
    for await (const chunk of reResult.textStream) {
      if (isInterrupted(sessionId)) break;
      fullContent += chunk;
      const displayContent = stripToolCalls(fullContent);
      io.to(roomKey(sessionId)).emit('chat:response', {
        sessionId,
        messageId: conclusionMsgId,
        content: displayContent,
        done: false,
        characterId: charMeta.characterId,
        characterMeta: charMeta,
      });
    }
    loopMessages.push({ role: 'assistant', content: fullContent });

    // Update messageId for the final save at the end of runSingleTurn
    // (the conclusion bubble becomes the "main" message that gets the
    // handoff/reason metadata)
    Object.assign(turn, { _finalMessageId: conclusionMsgId });
  }

  // Determine if tool calls already saved thinking + tool bubbles
  const hadToolCalls = toolCallLog.length > 0;
  // If tool calls happened, the conclusion is the LAST streamed content.
  // The thinking (bubble 1) and tool (bubble 2) messages were already saved.
  // We only need to save the conclusion (bubble 3) or the single message if no tools.
  const finalMessageId = (turn as any)._finalMessageId || messageId;

  // Strip any remaining tool_call blocks from visible content
  fullContent = stripToolCalls(fullContent);
  fullContent = redactText(fullContent);

  // 6. Final done signal
  io.to(roomKey(sessionId)).emit('chat:response', {
    sessionId,
    messageId: finalMessageId,
    content: fullContent,
    done: true,
    characterId: charMeta.characterId,
    characterMeta: charMeta,
  });

  // 7. Parse handoff blocks BEFORE stripping
  const handoffBlocks = parseHandoffBlocks(fullContent);
  console.log(`[turn-executor] ${charMeta.characterId} handoff check: fullContent (${fullContent.length} chars), last 120: "${fullContent.slice(-120).replace(/\n/g, '\\n')}", found ${handoffBlocks.length} blocks: ${handoffBlocks.map(b => `→${b.targetId}(${b.body.slice(0,30)})`).join(',') || 'none'}`);
  for (const block of handoffBlocks) {
    onHandoff({ targetId: block.targetId, body: block.body });
  }

  // 8. Save the final message (conclusion bubble if tools, or the only bubble if no tools)
  let visibleContent = stripHandoffBlocks(fullContent);
  if (!visibleContent && fullContent) {
    visibleContent = fullContent;
  }
  if (!visibleContent) {
    visibleContent = `[${charMeta.characterName} kon geen antwoord genereren]`;
  }

  // 9. Stop typing
  io.to(roomKey(sessionId)).emit('chat:typing', {
    characterId: charMeta.characterId,
    characterName: charMeta.characterName,
    isTyping: false,
  });

  let totalTokens = 0;
  try {
    const usage = await result.usage;
    totalTokens = (usage?.inputTokens ?? 0) + (usage?.outputTokens ?? 0);
  } catch {}

  const resolvedHandoffFromId =
    turn.chainDepth === 1 ? turn.fromCharacterId ?? previousCharacterId ?? null : null;
  const resolvedHandedOffTo = handoffBlocks.map((b) => b.targetId);

  // If tool calls happened, bubbles 1 (thinking) + 2 (tools) are already saved.
  // The conclusion (bubble 3) needs to be saved here.
  // If NO tool calls happened, this is the only message and uses the original messageId.
  if (hadToolCalls) {
    // Conclusion bubble — use saveBubble which handles create + broadcast
    await saveBubble(finalMessageId, visibleContent, {
      handoffFromId: resolvedHandoffFromId,
      handedOffTo: resolvedHandedOffTo.length > 0 ? JSON.stringify(resolvedHandedOffTo) : null,
    });
  } else {
    // No tool calls — single message, use original messageId
    const saved = await prisma.message.create({
      data: {
        id: messageId,
        sessionId,
        role: 'ASSISTANT',
        content: visibleContent,
        model: modelId,
        tokens: totalTokens || null,
        characterId: charMeta.characterId,
        characterMeta: charMeta as any,
        reason: turn.reason,
        handoffFromId: resolvedHandoffFromId,
        handedOffTo: resolvedHandedOffTo.length > 0 ? JSON.stringify(resolvedHandedOffTo) : null,
      } as any,
    });

    io.to(roomKey(sessionId)).emit('chat:message:new', {
      id: saved.id, sessionId, role: 'ASSISTANT', content: visibleContent,
      characterId: charMeta.characterId, characterMeta: charMeta,
      createdAt: saved.createdAt,
      reason: turn.reason satisfies TurnReason,
      handoffFromId: resolvedHandoffFromId,
      handedOffTo: resolvedHandedOffTo,
    });
  }

  // 11. Update session timestamp
  await prisma.chatSession.update({
    where: { id: sessionId },
    data: { updatedAt: new Date() },
  });

  // Housekeeping — abort registry opruimen
  unregisterAbort();
}

/**
 * Build the user-role prompt for a specific turn. Direct turns receive the
 * clean user message. Handoff chained turns receive a structured wrapper that
 * includes the context hint + the original handoff body so the chained
 * character has enough context to respond coherently.
 */
function buildUserPromptForTurn(turn: PlannedTurn, cleanMessage: string): string {
  if (turn.chainDepth === 1 && turn.handoffBody) {
    return [
      `Je bent net aangeroepen door een collega voor een lopende klantchat.`,
      `Oorspronkelijke vraag van de gebruiker: "${cleanMessage}"`,
      ``,
      `Context van je collega:`,
      turn.handoffBody,
      ``,
      `Antwoord vanuit jouw expertise. Wees kort en direct bruikbaar. Sluit af met "terug naar @${turn.fromCharacterId ?? 'collega'}" als je klaar bent.`,
    ].join('\n');
  }
  return cleanMessage;
}
