import { NextRequest } from 'next/server';
import { convertToModelMessages } from 'ai';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import {
  getDefaultModel,
  getRoutingConfig,
  checkGuardrails,
} from '@/lib/openrouter-config';
import { getModelForUser } from '@/lib/provider-routing';
import { logUsage, createUsageAccumulator, mergeUsageIntoAccumulator } from '@/lib/providers/usage-tracker';
import {
  buildOrchestratorContext,
  parseDelegations,
  executeDelegatedAgent,
} from '@/lib/agent-dispatch';
import { compactMessages, shouldCompact } from '@/lib/session-compaction';
import { parseMention, buildCharacterPrompt, getCharacterMeta, type CharacterMeta } from '@/lib/chat/character-routing';
import { streamWithTools } from '@/lib/chat/tool-loop';
import { getAllowedTools } from '@/lib/tools/policy';

const MAX_DOC_CHARS = 8000;
const MAX_TOTAL_CHARS = 20000;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: sessionId } = await params;
    console.log('[stream] POST request received for session:', sessionId);

    const authSession = await auth();
    let userId = authSession?.user?.id;
    console.log('[stream] Auth session userId:', userId);

    // Fallback: if auth() doesn't return an ID, try to get first user (dev only)
    if (!userId) {
      const firstUser = await prisma.user.findFirst({ select: { id: true } });
      if (firstUser && process.env.NODE_ENV !== 'production') {
        userId = firstUser.id;
        console.log('[stream] Auth returned no userId, falling back to first user (dev mode)');
      } else {
        return new Response(JSON.stringify({ error: 'Unauthorized. Please re-login.' }), {
          status: 401, headers: { 'Content-Type': 'application/json' },
        });
      }
    }

    // Verify user exists in DB (handles stale JWT after DB reset)
    const userExists = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!userExists) {
      // Stale JWT — user ID in token doesn't exist in DB anymore
      const firstUser = await prisma.user.findFirst({ select: { id: true } });
      if (firstUser && process.env.NODE_ENV !== 'production') {
        userId = firstUser.id;
        console.log(`[stream] Stale JWT userId, reassigning to ${userId} (dev mode)`);
      } else {
        return new Response(JSON.stringify({ error: 'Session expired. Please re-login.' }), {
          status: 401, headers: { 'Content-Type': 'application/json' },
        });
      }
    }

    let session = await prisma.chatSession.findFirst({
      where: { id: sessionId, userId },
    });

    // Dev fallback: if session exists but userId doesn't match (after DB reseed)
    if (!session) {
      const existing = await prisma.chatSession.findUnique({ where: { id: sessionId } });
      if (existing && process.env.NODE_ENV !== 'production') {
        session = await prisma.chatSession.update({
          where: { id: sessionId },
          data: { userId },
        });
        console.log(`[stream] Reassigned session ${sessionId} to user ${userId} (dev mode)`);
      } else {
        return new Response(JSON.stringify({ error: 'Chat session not found' }), {
          status: 404, headers: { 'Content-Type': 'application/json' },
        });
      }
    }

    const body = await request.json();
    const { messages, model, taggedDocumentIds } = body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return new Response('Messages are required', { status: 400 });
    }

    const adminDefault = await getDefaultModel();
    const selectedModel = model || session.model || adminDefault;

    // Check guardrails before proceeding
    const guardrailCheck = await checkGuardrails(userId, selectedModel);
    if (!guardrailCheck.allowed) {
      return new Response(JSON.stringify({ error: guardrailCheck.reason }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Extract text from v6 message format (parts array) or legacy content string
    function extractText(msg: any): string {
      if (typeof msg?.content === 'string') return msg.content;
      if (Array.isArray(msg?.parts)) return msg.parts.filter((p: any) => p.type === 'text').map((p: any) => p.text).join('');
      if (Array.isArray(msg?.content)) return msg.content.filter((p: any) => p.type === 'text').map((p: any) => p.text).join('');
      return '';
    }

    let lastUserMessage = [...messages]
      .reverse()
      .find((m: { role: string }) => m.role === 'user');

    const lastUserText = extractText(lastUserMessage);

    // --- @mention character routing ---
    // Load company name for character prompts
    const brandConfig = await prisma.brandConfig.findFirst({ select: { companyName: true } });
    const companyName = brandConfig?.companyName || 'jouw bedrijf';

    let characterPrompt = '';
    let characterMeta: CharacterMeta | null = null;
    if (lastUserText) {
      const mention = parseMention(lastUserText);
      if (mention) {
        characterPrompt = buildCharacterPrompt(mention.character, companyName);
        characterMeta = getCharacterMeta(mention.character);
        // Replace user message content with clean version (without @Name) for the LLM
        const lastIdx = messages.length - 1 - [...messages].reverse().findIndex((m: any) => m.role === 'user');
        if (lastIdx >= 0 && lastIdx < messages.length) {
          messages[lastIdx] = { role: 'user', content: mention.cleanMessage };
        }
      }
    }

    // Determine tools (interactive mode = all tools when @mention is used)
    const allowedTools = getAllowedTools(null, characterMeta ? 'interactive' : 'interactive');

    let savedMessageId: string | null = null;
    if (lastUserMessage) {
      const saved = await prisma.message.create({
        data: {
          sessionId,
          role: 'USER',
          content: lastUserText || extractText(lastUserMessage),
          model: selectedModel,
        },
      });
      savedMessageId = saved.id;
    }

    if (session.title === 'New conversation' && lastUserText) {
      const truncatedTitle =
        lastUserText.length > 60
          ? lastUserText.slice(0, 57) + '...'
          : lastUserText;

      await prisma.chatSession.update({
        where: { id: sessionId },
        data: { title: truncatedTitle },
      });
    }

    // --- @mention document injection ---
    let documentContext = '';
    if (taggedDocumentIds && Array.isArray(taggedDocumentIds) && taggedDocumentIds.length > 0) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { canAccessKnowledge: true },
      });

      if (user?.canAccessKnowledge) {
        const docs = await prisma.knowledgeFile.findMany({
          where: { id: { in: taggedDocumentIds }, type: 'FILE' },
          select: { id: true, name: true, content: true },
        });

        let totalChars = 0;
        const docParts: string[] = [];

        for (const doc of docs) {
          const content = doc.content || '';
          const truncated = content.length > MAX_DOC_CHARS
            ? content.slice(0, MAX_DOC_CHARS) + '\n[...truncated]'
            : content;
          if (totalChars + truncated.length > MAX_TOTAL_CHARS) break;
          docParts.push(`--- Document: ${doc.name} ---\n${truncated}\n--- End: ${doc.name} ---`);
          totalChars += truncated.length;
        }

        documentContext = docParts.join('\n\n');

        if (savedMessageId) {
          for (const docId of taggedDocumentIds) {
            await prisma.messageDocumentTag.create({
              data: {
                messageId: savedMessageId!,
                knowledgeFileId: docId as string,
              },
            }).catch(() => {}); // ignore duplicate
          }
        }

        await prisma.documentAuditLog.createMany({
          data: taggedDocumentIds.map((docId: string) => ({
            action: 'TAG_IN_CHAT',
            knowledgeFileId: docId,
            userId,
            sessionId,
            messageId: savedMessageId,
            source: 'CHAT',
          })),
        });
      }
    }

    // Build orchestrator context (available specialist agents)
    const orchestratorContext = await buildOrchestratorContext(userId);

    const systemParts: string[] = [];
    if (characterPrompt) {
      systemParts.push(characterPrompt);
    }
    if (documentContext) {
      systemParts.push(
        `The user has tagged the following knowledge base documents for reference:\n\n${documentContext}\n\nUse these documents as context when responding.`
      );
    }
    if (orchestratorContext) {
      systemParts.push(orchestratorContext);
    }

    const augmentedMessages = systemParts.length > 0
      ? [
          {
            role: 'system' as const,
            content: systemParts.join('\n\n'),
          },
          ...messages.map((m: any) => ({
            role: m.role as 'user' | 'assistant' | 'system',
            content: extractText(m),
          })),
        ]
      : messages.map((m: any) => ({
          role: m.role as 'user' | 'assistant' | 'system',
          content: extractText(m),
        }));

    // --- Session compaction: summarise old messages when context grows too long ---
    // Translated from claw-code-main/rust/crates/runtime/src/compact.rs
    const messagesForCompaction = augmentedMessages.map((m) => ({
      role: m.role as 'user' | 'assistant' | 'system' | 'tool',
      content: m.content,
    }));
    let finalMessages = augmentedMessages;
    if (shouldCompact(messagesForCompaction)) {
      const compactionResult = compactMessages(messagesForCompaction);
      if (compactionResult.removedMessageCount > 0) {
        console.log(
          `[stream] Session compacted — removed ${compactionResult.removedMessageCount} messages, preserved ${messagesForCompaction.length - compactionResult.removedMessageCount}`
        );
        finalMessages = compactionResult.compactedMessages.map((m) => ({
          role: m.role as 'user' | 'assistant' | 'system',
          content: typeof m.content === 'string'
            ? m.content
            : m.content.map((b) => b.text ?? JSON.stringify(b)).join(' '),
        }));
      }
    }

    // --- Unified streaming: Vercel AI SDK with tool loop + character routing ---
    const startTime = Date.now();
    const usageAcc = createUsageAccumulator();

    console.log('[stream] About to resolve model:', selectedModel, 'for user:', userId);
    const routeResult = await getModelForUser(userId, selectedModel);
    const { model: aiModel, isDirect, credentialId } = routeResult;
    console.log('[stream] Model resolved:', selectedModel, 'isDirect:', isDirect, 'credentialId:', credentialId, 'provider:', (routeResult as any).provider);

    const systemPrompt = systemParts.length > 0 ? systemParts.join('\n\n---\n\n') : undefined;

    // Normalize messages: browser sends parts[], curl sends content string.
    // streamText needs { role, content } format.
    const modelMessages = finalMessages.map((m: any) => ({
      role: m.role as string,
      content: typeof m.content === 'string'
        ? m.content
        : Array.isArray(m.parts)
          ? m.parts.filter((p: any) => p.type === 'text').map((p: any) => p.text).join('')
          : Array.isArray(m.content)
            ? m.content.filter((p: any) => p.type === 'text').map((p: any) => p.text).join('')
            : '',
    }));

    const result = streamWithTools({
      model: aiModel,
      messages: modelMessages as any,
      system: systemPrompt || 'Je bent een behulpzame AI assistent. Antwoord in het Nederlands.',
      allowedTools,
      onFinish: async ({ text, usage, steps }) => {
        try {
          const latencyMs = Date.now() - startTime;

          mergeUsageIntoAccumulator(usageAcc, {
            input: usage?.inputTokens,
            output: usage?.outputTokens,
            total: (usage?.inputTokens || 0) + (usage?.outputTokens || 0),
          });

          // Collect tool calls from all steps
          const toolCallLog = (steps as any[])
            ?.flatMap((s: any) =>
              (s.toolCalls || []).map((tc: any, i: number) => ({
                name: tc.toolName,
                input: tc.args,
                result: (s.toolResults?.[i] as any)?.result?.slice?.(0, 5000) || '',
              })),
            )
            .filter((tc: any) => tc.name) || [];

          await prisma.message.create({
            data: {
              sessionId,
              role: 'ASSISTANT',
              content: text,
              model: selectedModel,
              tokens: (usage?.inputTokens || 0) + (usage?.outputTokens || 0) || null,
              characterId: characterMeta?.characterId || null,
              characterMeta: characterMeta ? (characterMeta as any) : undefined,
              toolCalls: toolCallLog.length > 0 ? (toolCallLog as any) : undefined,
            },
          });

          await prisma.chatSession.update({
            where: { id: sessionId },
            data: { updatedAt: new Date() },
          });

          // Check for agent delegations in the response
          const delegations = parseDelegations(text);
          for (const delegation of delegations) {
            try {
              const agentOutput = await executeDelegatedAgent({
                agentId: delegation.agentId,
                instruction: delegation.instruction,
                userId,
                chatSessionId: sessionId,
              });
              await prisma.message.create({
                data: {
                  sessionId,
                  role: 'ASSISTANT',
                  content: agentOutput.output,
                  model: selectedModel,
                  metadata: JSON.stringify({
                    delegatedAgentId: agentOutput.agentId ?? delegation.agentId,
                    delegatedTaskId: agentOutput.taskId,
                  }),
                },
              });
            } catch (delegateErr) {
              console.error('[stream/onFinish] Delegation error:', delegateErr);
            }
          }

          // --- Agent chaining: detect @Name mentions in assistant response ---
          // When a character mentions another character (e.g. "@Mark"), give that
          // character an automatic turn. Max 3 chain hops to prevent infinite loops.
          const chainDepth = (body as any).__chainDepth || 0;
          if (chainDepth < 3) {
            const mentionMatches = text.match(/@(\w+)/g);
            if (mentionMatches) {
              for (const mentionStr of mentionMatches) {
                const mentionedName = mentionStr.slice(1); // Remove @
                const { getCharacterByName: findChar, buildCharacterPrompt: buildPrompt, getCharacterMeta: getMeta } = await import('@/lib/chat/character-routing');
                const mentionedChar = findChar(mentionedName);
                if (mentionedChar && mentionedChar.id !== (characterMeta?.characterId || '')) {
                  try {
                    const chainPrompt = buildPrompt(mentionedChar, companyName);
                    const chainMeta = getMeta(mentionedChar);
                    const chainMessages = [
                      { role: 'system' as const, content: chainPrompt },
                      ...modelMessages.slice(modelMessages.findIndex((m: any) => m.role !== 'system')),
                      { role: 'assistant' as const, content: text },
                      { role: 'user' as const, content: `${characterMeta?.characterName || 'De gebruiker'} noemde jou. Reageer op het bovenstaande gesprek vanuit jouw expertise als ${mentionedChar.role}.` },
                    ];

                    const chainResult = await (await import('ai')).generateText({
                      model: aiModel,
                      messages: chainMessages as any,
                    });

                    await prisma.message.create({
                      data: {
                        sessionId,
                        role: 'ASSISTANT',
                        content: chainResult.text,
                        model: selectedModel,
                        characterId: chainMeta.characterId,
                        characterMeta: chainMeta as any,
                      },
                    });

                    console.log(`[stream] Chain hop ${chainDepth + 1}: ${mentionedChar.name} responded (${chainResult.text.length} chars)`);
                  } catch (chainErr) {
                    console.error(`[stream] Chain error for ${mentionedChar.name}:`, chainErr);
                  }
                  break; // Only chain to the first mentioned character per response
                }
              }
            }
          }

          // Log usage
          if (usage?.inputTokens || usage?.outputTokens) {
            await logUsage({
              userId,
              model: selectedModel,
              usage: usageAcc,
              endpoint: `/api/chat/${sessionId}/stream`,
              latencyMs,
            });
          }
        } catch (err) {
          console.error('[stream/onFinish] Error saving to DB:', err);
        }
      },
    });

    return result.toUIMessageStreamResponse();
  } catch (error: any) {
    console.error('[POST /api/chat/[id]/stream] Error:', error?.message || error, error?.stack?.slice(0, 500));
    return new Response(JSON.stringify({ error: error?.message || 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
