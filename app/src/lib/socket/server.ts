/**
 * Socket.IO server handlers for COCREATORS real-time AI team chat.
 *
 * The chat pipeline at a glance:
 *
 *   chat:message (client → server)
 *     ↓
 *   persist user message + broadcast chat:message:new
 *     ↓
 *   TurnPlanner.planTurns() — decides which characters respond
 *     ↓
 *   TurnExecutor.executeTurns() — runs them sequentially, streams per turn,
 *                                  handles >>> @id ... >>> end handoffs
 *     ↓
 *   Each character's response flows back as chat:typing + chat:response chunks
 *   + chat:message:new (with reason + handoffFromId metadata)
 *
 * Interrupts: client emits chat:stop, executor checks between turns.
 * Team membership: chat:set-team persists teamMemberIds on ChatSession.
 */
import type { Server as SocketServer, Socket } from 'socket.io';
import { generateText, streamText } from 'ai';
import { prisma } from '@/lib/prisma';
import { getModelForUser } from '@/lib/provider-routing';
import { getDefaultModel } from '@/lib/openrouter-config';
import {
  getCharacterMeta,
  getCharacterById,
  type CharacterMeta,
} from '@/lib/chat/character-routing';
import { planTurns } from '@/lib/soul/turn-planner';
import { executeTurns, markSessionInterrupted, loadRecentHistory, genMessageId } from '@/lib/soul/turn-executor';
import { assembleSystemPrompt } from '@/lib/soul/assemble';
import { buildWorkspaceSnapshot, serializeSnapshot } from '@/lib/co-ceo/workspace-snapshot';
import { buildPageContext } from '@/lib/co-ceo/page-context';
import { buildFunctionPromptSection, parseToolCalls, stripToolCalls, executeFunction, trackCostEvent } from '@/lib/co-ceo/function-layer';
import type { CharacterId } from '@/lib/soul/types';

// ── Types ──────────────────────────────────────────────────────────

interface JoinPayload {
  sessionId: string;
  userId: string;
}

interface LeavePayload {
  sessionId: string;
}

interface MessagePayload {
  sessionId: string;
  content: string;
  userId: string;
  replyToId?: string;
}

interface SetTeamPayload {
  sessionId: string;
  teamMemberIds: CharacterId[];
}

interface StopPayload {
  sessionId: string;
}

interface ReactionAddPayload {
  messageId: string;
  emoji: string;
  userId: string;
  sessionId: string;
}

interface ReactionRemovePayload {
  messageId: string;
  emoji: string;
  userId: string;
  sessionId: string;
}

interface Reaction {
  messageId: string;
  emoji: string;
  userId: string;
  createdAt: Date;
}

interface StreamMessage {
  id: string;
  sessionId: string;
  role: string;
  content: string;
  characterId?: string;
  characterMeta?: CharacterMeta;
  replyToId?: string;
  createdAt: Date;
}

// ── In-memory reaction store ───────────────────────────────────────
// Until we add a Reaction Prisma model, reactions live in process memory.
// Sessions survive reloads because messages are in DB, but reactions reset.

const reactions = new Map<string, Reaction[]>();

function getReactions(messageId: string): Reaction[] {
  return reactions.get(messageId) || [];
}

function addReaction(messageId: string, emoji: string, userId: string): boolean {
  if (!reactions.has(messageId)) reactions.set(messageId, []);
  const list = reactions.get(messageId)!;
  if (list.some((r) => r.emoji === emoji && r.userId === userId)) return false;
  list.push({ messageId, emoji, userId, createdAt: new Date() });
  return true;
}

function removeReaction(messageId: string, emoji: string, userId: string): boolean {
  const list = reactions.get(messageId);
  if (!list) return false;
  const idx = list.findIndex((r) => r.emoji === emoji && r.userId === userId);
  if (idx === -1) return false;
  list.splice(idx, 1);
  if (list.length === 0) reactions.delete(messageId);
  return true;
}

// ── Helpers ─────────────────────────────────────────────────────────

function roomKey(sessionId: string): string {
  return `chat:${sessionId}`;
}

function parseTeamMemberIds(raw: string | null | undefined): CharacterId[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    if (Array.isArray(v)) return v.filter((x): x is CharacterId => typeof x === 'string');
  } catch {
    // fall through
  }
  return [];
}

async function loadCompanyName(): Promise<string> {
  const brand = await prisma.brandConfig.findFirst({ select: { companyName: true } });
  return brand?.companyName || 'jouw bedrijf';
}

async function resolveLastSpeakerId(sessionId: string): Promise<CharacterId | null> {
  const last = await prisma.message.findFirst({
    where: { sessionId, role: 'ASSISTANT', characterId: { not: null } },
    orderBy: { createdAt: 'desc' },
    select: { characterId: true },
  });
  return (last?.characterId as CharacterId | undefined) ?? null;
}

async function resolveModel(userId: string, sessionModel?: string | null) {
  const adminDefault = await getDefaultModel();
  const modelId = sessionModel || adminDefault || 'anthropic/claude-sonnet-4-20250514';
  return { modelId, route: await getModelForUser(userId, modelId) };
}

// ── Main handler registration ──────────────────────────────────────

export function registerChatHandlers(io: SocketServer): void {
  console.log('[socket] Chat handlers registered');

  io.on('connection', (socket: Socket) => {
    console.log(`[socket] Client connected: ${socket.id}`);

    // ── chat:join ──────────────────────────────────────────────────
    socket.on('chat:join', async (payload: JoinPayload) => {
      const { sessionId } = payload;
      // S1: Use verified userId from auth middleware, NEVER from client payload
      // Pattern: Multica hub.go — userID comes from JWT validation, not from client messages
      const userId = socket.data.authenticatedUserId as string;
      if (!sessionId || !userId) {
        console.warn(`[socket] chat:join rejected — no authenticated userId`);
        return;
      }

      socket.join(roomKey(sessionId));
      socket.data.sessionId = sessionId;
      socket.data.userId = userId;

      try {
        // Auto-create overlay session if it doesn't exist
        if (sessionId.startsWith('overlay-')) {
          const existing = await prisma.chatSession.findUnique({ where: { id: sessionId } });
          if (!existing) {
            const adminDefault = await getDefaultModel();
            const brand = await prisma.brandConfig.findFirst({ select: { selectedCoFounder: true } });
            const founder = brand?.selectedCoFounder ?? 'alex';
            await prisma.chatSession.create({
              data: {
                id: sessionId,
                title: 'Co-CEO Overlay',
                userId,
                model: adminDefault || 'anthropic/claude-sonnet-4-20250514',
                teamMemberIds: JSON.stringify([founder]),
              },
            });
            console.log(`[socket] Created overlay session: ${sessionId}`);
          }
        }

        const [messages, session] = await Promise.all([
          prisma.message.findMany({
            where: { sessionId },
            orderBy: { createdAt: 'asc' },
          }),
          prisma.chatSession.findUnique({
            where: { id: sessionId },
            select: { teamMemberIds: true },
          }),
        ]);

        const messageReactions: Record<string, Reaction[]> = {};
        for (const msg of messages) {
          const r = getReactions(msg.id);
          if (r.length > 0) messageReactions[msg.id] = r;
        }

        const teamMemberIds = parseTeamMemberIds(session?.teamMemberIds);

        socket.emit('chat:messages', {
          messages,
          reactions: messageReactions,
          teamMemberIds,
        });
        console.log(
          `[socket] ${socket.id} joined ${roomKey(sessionId)} (${messages.length} msgs, team=[${teamMemberIds.join(',')}])`
        );
      } catch (err) {
        console.error('[socket] chat:join error:', err);
        socket.emit('chat:error', { error: 'Kon chatgeschiedenis niet laden.' });
      }
    });

    // ── chat:leave ────────────────────────────────────────────────
    socket.on('chat:leave', (payload: LeavePayload) => {
      const { sessionId } = payload;
      if (sessionId) {
        socket.leave(roomKey(sessionId));
      }
    });

    // ── chat:set-team — persist which characters are "in the room" ──
    socket.on('chat:set-team', async (payload: SetTeamPayload) => {
      const { sessionId, teamMemberIds } = payload;
      if (!sessionId || !Array.isArray(teamMemberIds)) return;

      // Validate: all ids must be known characters, dedupe, cap at 12
      const validated = Array.from(
        new Set(
          teamMemberIds
            .filter((id): id is CharacterId => !!getCharacterById(id))
        )
      ).slice(0, 12);

      try {
        await prisma.chatSession.update({
          where: { id: sessionId },
          data: { teamMemberIds: JSON.stringify(validated) },
        });
        io.to(roomKey(sessionId)).emit('chat:team:updated', {
          sessionId,
          teamMemberIds: validated,
        });
      } catch (err) {
        console.error('[socket] chat:set-team error:', err);
      }
    });

    // ── chat:stop — user requested to interrupt the current turn ──
    socket.on('chat:stop', (payload: StopPayload) => {
      if (!payload.sessionId) return;
      markSessionInterrupted(payload.sessionId);
      io.to(roomKey(payload.sessionId)).emit('chat:stopped', {
        sessionId: payload.sessionId,
      });
      console.log(`[socket] stop signal for ${payload.sessionId}`);
    });

    // ── overlay:page — client tells us which page they're on ──
    socket.on('overlay:page', (payload: { page: string }) => {
      if (payload?.page) {
        socket.data.currentPage = payload.page;
      }
    });

    // ── overlay:switch-specialist — switch active character in overlay for onboarding ──
    socket.on('overlay:switch-specialist', async (payload: {
      characterId: string;
      onboardingContext?: string;
    }) => {
      const userId = socket.data.authenticatedUserId as string;
      if (!userId) return;

      const sessionId = `overlay-${userId}`;
      const { characterId, onboardingContext } = payload;

      try {
        await prisma.chatSession.update({
          where: { id: sessionId },
          data: { teamMemberIds: JSON.stringify([characterId]) },
        });

        // Store onboarding context on socket for the next overlay message handler
        socket.data.onboardingContext = onboardingContext ?? null;
        socket.data.onboardingSpecialist = characterId;

        console.log(`[overlay] Switched specialist to: ${characterId}`);
        socket.emit('overlay:specialist-ready', { characterId });
      } catch (err) {
        console.error('[overlay] Switch specialist error:', err);
      }
    });

    // ── chat:message — the main entry point ───────────────────────
    socket.on('chat:message', async (payload: MessagePayload) => {
      const { sessionId, content, replyToId } = payload;
      if (!sessionId || !content) return;

      // S1: Use verified userId from auth middleware, never from client payload
      const userId = socket.data.authenticatedUserId as string;
      if (!userId) return;
      console.log(`[socket] chat:message — userId=${userId}, sessionId=${sessionId?.slice(0, 20)}`);

      // ── Overlay session: direct Co-CEO response (no TurnPlanner) ──
      if (sessionId.startsWith('overlay-')) {
        const overlayStart = Date.now();
        console.log(`[overlay] ── New message ──`);
        console.log(`[overlay] User: "${content.slice(0, 100)}"`);
        console.log(`[overlay] Session: ${sessionId}`);
        console.log(`[overlay] Page: ${socket.data.currentPage || '/'}`);
        try {
          const userMsg = await prisma.message.create({
            data: { sessionId, role: 'USER', content },
          });
          io.to(roomKey(sessionId)).emit('chat:message:new', {
            id: userMsg.id, sessionId, role: 'USER', content, createdAt: userMsg.createdAt,
          });
          console.log(`[overlay] User message persisted: ${userMsg.id}`);

          const brand = await prisma.brandConfig.findFirst({
            select: { selectedCoFounder: true },
          });
          const defaultFounderId = (brand?.selectedCoFounder ?? 'alex') as CharacterId;

          // During onboarding, use the specialist character instead of the Co-CEO
          const onboardingSpecialist = socket.data.onboardingSpecialist as string | undefined;
          const activeCharacterId = (onboardingSpecialist ?? defaultFounderId) as CharacterId;
          const founderId = defaultFounderId; // keep for function layer context

          const character = getCharacterById(activeCharacterId);
          if (!character) return;
          const charMeta = getCharacterMeta(character);

          const [basePrompt, snapshot] = await Promise.all([
            assembleSystemPrompt(activeCharacterId, userId),
            buildWorkspaceSnapshot(userId),
          ]);

          const pageContext = buildPageContext(socket.data.currentPage || '/');
          const snapshotText = serializeSnapshot(snapshot);

          const functionSection = buildFunctionPromptSection();

          // Inject onboarding context if specialist is active
          const onboardingCtx = socket.data.onboardingContext as string | undefined;
          let onboardingSection = '';
          if (onboardingCtx) {
            try {
              const ctx = JSON.parse(onboardingCtx);
              onboardingSection = [
                '',
                '== ONBOARDING CONTEXT ==',
                'Je bent in de onboarding flow. Dit is je eerste ontmoeting met de gebruiker.',
                'Stel jezelf kort voor (max 2 zinnen vanuit je persoonlijkheid en CV), en analyseer dan het bedrijf vanuit jouw expertise.',
                '',
                '### Website data',
                ctx.scrapeData ? JSON.stringify(ctx.scrapeData).slice(0, 8000) : 'Niet beschikbaar — stel directe vragen.',
                '',
                '### Wat we al weten',
                ctx.companyIntelligence ? JSON.stringify(ctx.companyIntelligence).slice(0, 8000) : '{}',
                '',
                '### Jouw analyse-opdracht',
                ctx.analysisPrompt ?? 'Analyseer het bedrijf vanuit jouw expertise.',
                '',
                ctx.fieldsToFill ? `### Velden om in te vullen\n${ctx.fieldsToFill}` : '',
                '',
                'Presenteer je bevindingen als concrete waarden per veld. Wees specifiek.',
                'Refereer aan bevindingen van collega\'s waar relevant. Bouw voort, herhaal niet.',
                'Spreek B1 Nederlands.',
              ].join('\n');
            } catch { /* ignore parse errors */ }
          }

          const systemPrompt = [
            basePrompt,
            '',
            onboardingSpecialist
              ? '== SPECIALIST OVERLAY CONTEXT =='
              : '== OVERLAY CONTEXT ==',
            onboardingSpecialist
              ? `Je spreekt nu als ${charMeta.characterName} via het onboarding overlay panel.`
              : 'Je spreekt nu via de Co-CEO Overlay — een persistent floating panel rechtsbovenin het scherm.',
            'De gebruiker kan je altijd aanspreken voor vragen, begeleiding, of om het AI team aan te sturen.',
            'Houd je antwoorden beknopt (2-4 zinnen) tenzij de gebruiker om meer detail vraagt.',
            '',
            functionSection,
            '',
            pageContext,
            '',
            snapshotText,
            onboardingSection,
          ].join('\n');

          io.to(roomKey(sessionId)).emit('chat:typing', {
            characterId: charMeta.characterId,
            characterName: charMeta.characterName,
            isTyping: true,
          });

          const overlaySession = await prisma.chatSession.findUnique({
            where: { id: sessionId },
            select: { model: true },
          });
          const { modelId: resolvedModelId, route } = await resolveModel(userId, overlaySession?.model ?? null);
          console.log(`[overlay] Founder: ${founderId}`);
          console.log(`[overlay] Model: ${resolvedModelId} (provider: ${route.provider ?? 'unknown'}, direct: ${route.isDirect})`);
          const history = await loadRecentHistory(sessionId, 15);
          const messageId = genMessageId();
          let fullContent = '';

          // ── Function calling loop (provider-agnostic, OpenClaw pattern) ──
          // HUMAN IN THE LOOP: create_task + dispatch_agent → Approval + Inbox
          const fnContext = { userId, founderId, io, roomKey: roomKey(sessionId) };
          let loopCount = 0;
          const maxLoops = 3;
          const conversationMessages = [
            ...history,
            { role: 'user' as const, content },
          ];

          while (loopCount < maxLoops) {
            loopCount++;
            fullContent = '';

            const result = streamText({
              model: route.model,
              system: systemPrompt,
              messages: conversationMessages,
            });

            for await (const chunk of result.textStream) {
              fullContent += chunk;
              // Strip tool_call blocks from display
              const display = stripToolCalls(fullContent);
              io.to(roomKey(sessionId)).emit('chat:response', {
                sessionId, messageId, content: display, done: false,
                characterId: charMeta.characterId, characterMeta: charMeta,
              });
            }

            // Check for function calls in the output
            const calls = parseToolCalls(fullContent);
            if (calls.length === 0) {
              console.log(`[overlay] No function calls — final response (loop ${loopCount})`);
              fullContent = stripToolCalls(fullContent);
              break;
            }

            // Execute each function call
            for (const call of calls) {
              console.log(`[overlay] Function call: ${call.name}(${JSON.stringify(call.args).slice(0, 100)})`);
              const result = await executeFunction(call, fnContext);
              console.log(`[overlay] Function result: ${call.name} → ${result.success ? 'OK' : 'FAIL'}: ${result.message.slice(0, 100)}`);

              // Inject result back into conversation for next loop
              conversationMessages.push(
                { role: 'assistant' as const, content: fullContent },
                { role: 'user' as const, content: `[Functie resultaat van ${call.name}]: ${result.message}` },
              );
            }

            // Continue loop — LLM will respond to the function results
            console.log(`[overlay] Re-calling LLM with function results (loop ${loopCount + 1})`);
          }

          // Final display content (strip any remaining tool_call blocks)
          fullContent = stripToolCalls(fullContent);

          io.to(roomKey(sessionId)).emit('chat:response', {
            sessionId, messageId, content: fullContent, done: true,
            characterId: charMeta.characterId, characterMeta: charMeta,
          });

          await prisma.message.create({
            data: {
              id: messageId, sessionId, role: 'ASSISTANT',
              content: fullContent, characterId: founderId,
            },
          });

          const elapsed = Date.now() - overlayStart;
          console.log(`[overlay] ── Response complete ──`);
          console.log(`[overlay] ${founderId}: "${fullContent.slice(0, 150)}${fullContent.length > 150 ? '...' : ''}"`);
          console.log(`[overlay] Length: ${fullContent.length} chars, Time: ${elapsed}ms, Loops: ${loopCount}`);
          console.log(`[overlay] Message ID: ${messageId}`);

          // ── Cost tracking ──
          try {
            const ceoAgent = await prisma.agent.findFirst({
              where: { name: { contains: founderId === 'linn' ? 'Linn' : 'Alex' }, userId },
              select: { id: true },
            });
            if (ceoAgent) {
              const estimatedInputTokens = Math.ceil(systemPrompt.length / 4);
              const estimatedOutputTokens = Math.ceil(fullContent.length / 4);
              // Anthropic Claude Sonnet: ~$3/M input, ~$15/M output
              const costCents = Math.ceil((estimatedInputTokens * 0.3 + estimatedOutputTokens * 1.5) / 100);
              await trackCostEvent({
                agentId: ceoAgent.id,
                provider: route.provider ?? 'anthropic',
                model: resolvedModelId,
                inputTokens: estimatedInputTokens,
                outputTokens: estimatedOutputTokens,
                costCents,
              });
            }
          } catch (e) {
            console.error('[overlay] Cost tracking error:', e instanceof Error ? e.message : e);
          }

          io.to(roomKey(sessionId)).emit('chat:message:new', {
            id: messageId, sessionId, role: 'ASSISTANT', content: fullContent,
            characterId: charMeta.characterId, characterMeta: charMeta,
            createdAt: new Date(),
          });

          io.to(roomKey(sessionId)).emit('chat:typing', {
            characterId: charMeta.characterId,
            characterName: charMeta.characterName,
            isTyping: false,
          });
        } catch (err) {
          const elapsed = Date.now() - overlayStart;
          const errMsg = err instanceof Error ? err.message : String(err);
          console.error(`[overlay] ── ERROR (${elapsed}ms) ──`);
          console.error(`[overlay] ${errMsg}`);
          if (err instanceof Error && err.stack) console.error(err.stack.split('\n').slice(1, 4).join('\n'));
          io.to(roomKey(sessionId)).emit('chat:error', {
            error: 'Er ging iets mis bij het verwerken van je bericht.',
          });
        }
        return;
      }

      // ── Regular team chat (existing code) ──
      try {
        // 1. Persist user message
        const userMsg = await prisma.message.create({
          data: {
            sessionId,
            role: 'USER',
            content,
          },
        });

        // 2. Broadcast user message immediately for instant UX
        const userBroadcast: StreamMessage = {
          id: userMsg.id,
          sessionId,
          role: 'USER',
          content,
          replyToId,
          createdAt: userMsg.createdAt,
        };
        io.to(roomKey(sessionId)).emit('chat:message:new', userBroadcast);

        // 3. Update session title on first real message
        const session = await prisma.chatSession.findUnique({
          where: { id: sessionId },
          select: { title: true, model: true, teamMemberIds: true },
        });
        if (session?.title === 'New conversation' && content.length > 0) {
          const truncated = content.length > 60 ? content.slice(0, 57) + '...' : content;
          await prisma.chatSession.update({
            where: { id: sessionId },
            data: { title: truncated },
          });
        }

        // 4. Plan the team's response turns
        const sessionTeamIds = parseTeamMemberIds(session?.teamMemberIds);
        const lastSpeakerId = await resolveLastSpeakerId(sessionId);
        const plan = planTurns({
          userMessage: content,
          sessionTeamIds,
          lastSpeakerId,
        });

        // 5. If the planner came back empty, nudge the user
        if (plan.turns.length === 0) {
          io.to(roomKey(sessionId)).emit('chat:hint', {
            message:
              'Ik weet niet aan wie ik dit moet geven. Gebruik @Naam of selecteer teamleden.',
          });
          return;
        }

        // 6. Execute the turns sequentially — this handles typing, streaming,
        //    handoff detection, message persistence, and broadcast.
        const result = await executeTurns({
          io,
          sessionId,
          userId,
          sessionModel: session?.model ?? null,
          plan,
        });

        console.log(
          `[socket] turn complete — session=${sessionId}, completed=[${result.completedCharacterIds.join(
            ','
          )}], interrupted=${result.interrupted}, errors=${result.errors.length}`
        );
      } catch (err) {
        console.error('[socket] chat:message error:', err);
        io.to(roomKey(sessionId)).emit('chat:error', {
          error: 'Er ging iets mis bij het verwerken van je bericht.',
        });
      }
    });

    // ── chat:reaction:add ────────────────────────────────────────
    // Emoji reactions on character messages still use the lightweight
    // inline generator (single-shot, no handoff, short response).
    socket.on('chat:reaction:add', async (payload: ReactionAddPayload) => {
      const { messageId, emoji, userId, sessionId } = payload;
      if (!messageId || !emoji || !userId || !sessionId) return;

      const added = addReaction(messageId, emoji, userId);
      if (!added) return;

      io.to(roomKey(sessionId)).emit('chat:reaction:added', {
        messageId,
        emoji,
        userId,
      });

      // If the message belongs to a character, give them a tiny counter-reaction
      try {
        const message = await prisma.message.findUnique({
          where: { id: messageId },
          select: { characterId: true, content: true, sessionId: true },
        });

        if (!message?.characterId) return;
        const character = getCharacterById(message.characterId);
        if (!character) return;

        const companyName = await loadCompanyName();
        const session = await prisma.chatSession.findUnique({
          where: { id: sessionId },
          select: { model: true },
        });
        const { modelId, route } = await resolveModel(userId, session?.model);

        const recentMessages = await prisma.message.findMany({
          where: { sessionId },
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: { role: true, content: true, characterId: true },
        });
        const contextStr = recentMessages
          .reverse()
          .map((m) => `${m.characterId || 'Gebruiker'}: ${m.content?.slice(0, 100)}`)
          .join('\n');

        const result = await generateText({
          model: route.model,
          system: `Je bent ${character.name}, AI medewerker van ${companyName}. Iemand reageerde met een ${emoji} emoji op jouw bericht. Reageer KORT en natuurlijk — max 1 zin. Soms gewoon een emoji terug. Als de reactie geen antwoord verdient, antwoord met exact "SKIP". Wees niet cringe. Wees echt.`,
          messages: [
            {
              role: 'user' as const,
              content: `Recent gesprek:\n${contextStr}\n\n---\nDe gebruiker reageerde met ${emoji} op jouw bericht: "${message.content?.slice(0, 200)}"`,
            },
          ],
        } as any);

        const trimmed = result.text.trim();
        if (trimmed && trimmed !== 'SKIP') {
          const charMeta = getCharacterMeta(character);
          const saved = await prisma.message.create({
            data: {
              sessionId,
              role: 'ASSISTANT',
              content: trimmed,
              model: modelId,
              characterId: charMeta.characterId,
              characterMeta: charMeta as any,
            },
          });

          io.to(roomKey(sessionId)).emit('chat:message:new', {
            id: saved.id,
            sessionId,
            role: 'ASSISTANT',
            content: trimmed,
            characterId: charMeta.characterId,
            characterMeta: charMeta,
            createdAt: saved.createdAt,
          });
        }
      } catch (err) {
        console.error('[socket] chat:reaction:add response error:', err);
      }
    });

    // ── chat:reaction:remove ─────────────────────────────────────
    socket.on('chat:reaction:remove', (payload: ReactionRemovePayload) => {
      const { messageId, emoji, userId, sessionId } = payload;
      if (!messageId || !emoji || !userId || !sessionId) return;

      const removed = removeReaction(messageId, emoji, userId);
      if (removed) {
        io.to(roomKey(sessionId)).emit('chat:reaction:removed', {
          messageId,
          emoji,
          userId,
        });
      }
    });

    // ── disconnect ───────────────────────────────────────────────
    socket.on('disconnect', () => {
      console.log(`[socket] Client disconnected: ${socket.id}`);
    });
  });
}
