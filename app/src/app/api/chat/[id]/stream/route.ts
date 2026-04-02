import { NextRequest } from 'next/server';
import { streamText } from 'ai';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import {
  getDefaultModel,
  getRoutingConfig,
  checkGuardrails,
} from '@/lib/openrouter-config';
import { getModelForUser } from '@/lib/provider-routing';
import { streamCodexResponse } from '@/lib/providers/pi-ai-adapter';
import { parseModelId } from '@/lib/providers/registry';
import { resolveProviderCredentialOrder, getDecryptedCredential } from '@/lib/providers/auth-profiles';
import { logUsage, createUsageAccumulator, mergeUsageIntoAccumulator } from '@/lib/providers/usage-tracker';
import {
  buildOrchestratorContext,
  parseDelegations,
  executeDelegatedAgent,
} from '@/lib/agent-dispatch';
import { compactMessages, shouldCompact } from '@/lib/session-compaction';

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

    const lastUserMessage = [...messages]
      .reverse()
      .find((m: { role: string }) => m.role === 'user');

    let savedMessageId: string | null = null;
    if (lastUserMessage) {
      const saved = await prisma.message.create({
        data: {
          sessionId,
          role: 'USER',
          content: lastUserMessage.content,
          model: selectedModel,
        },
      });
      savedMessageId = saved.id;
    }

    if (session.title === 'New conversation' && lastUserMessage) {
      const truncatedTitle =
        lastUserMessage.content.length > 60
          ? lastUserMessage.content.slice(0, 57) + '...'
          : lastUserMessage.content;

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
          ...messages.map((m: { role: string; content: string }) => ({
            role: m.role as 'user' | 'assistant' | 'system',
            content: m.content,
          })),
        ]
      : messages.map((m: { role: string; content: string }) => ({
          role: m.role as 'user' | 'assistant' | 'system',
          content: m.content,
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

    // --- Streaming: OpenAI Codex OAuth uses pi-ai, everything else uses Vercel AI SDK ---
    const { providerId, modelName } = parseModelId(selectedModel);
    const startTime = Date.now();
    const usageAcc = createUsageAccumulator();

    // Check if this is an OpenAI OAuth credential → needs pi-ai (chatgpt.com/backend-api)
    // From OpenClaw: openai-codex-provider.ts — Codex tokens only work on chatgpt.com
    if (providerId === 'openai') {
      const credentials = await resolveProviderCredentialOrder(userId, 'openai');
      const oauthCred = credentials.find((c) => c.authType === 'oauth');
      if (oauthCred) {
        const decrypted = await getDecryptedCredential(oauthCred.id);
        if (decrypted) {
          console.log('[stream] Using pi-ai Codex adapter for OpenAI OAuth');

          // Save assistant message after streaming completes (fire-and-forget)
          const piResponse = streamCodexResponse({
            model: modelName,
            apiKey: decrypted.apiKey,
            messages: finalMessages,
            systemPrompt: systemParts.length > 0 ? systemParts.join('\n\n') : undefined,
          });

          return piResponse;
        }
      }
    }

    // --- All other providers: Vercel AI SDK ---
    const { model: aiModel, isDirect, credentialId } = await getModelForUser(userId, selectedModel);
    console.log('[stream] Model resolved:', selectedModel, 'isDirect:', isDirect, 'credentialId:', credentialId);

    const routingConfig = !isDirect ? await getRoutingConfig() : null;

    const routingMetadata = !isDirect && routingConfig?.provider
      ? { experimental_providerMetadata: { openrouter: routingConfig.provider as Record<string, string> } }
      : {};

    const result = streamText({
      model: aiModel,
      messages: finalMessages,
      ...routingMetadata,
      onFinish: async ({ text, usage }) => {
        try {
          const latencyMs = Date.now() - startTime;

          mergeUsageIntoAccumulator(usageAcc, {
            input: usage?.promptTokens,
            output: usage?.completionTokens,
            total: usage?.totalTokens,
          });

          await prisma.message.create({
            data: {
              sessionId,
              role: 'ASSISTANT',
              content: text,
              model: selectedModel,
              tokens: usage?.totalTokens ?? null,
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
                  content: agentOutput,
                  model: selectedModel,
                  metadata: JSON.stringify({ delegatedAgentId: delegation.agentId }),
                },
              });
            } catch (delegateErr) {
              console.error('[stream/onFinish] Delegation error:', delegateErr);
            }
          }

          // Log usage with real per-model costs from registry
          if (usage?.totalTokens) {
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

    return result.toDataStreamResponse();
  } catch (error) {
    console.error('[POST /api/chat/[id]/stream] Error:', error);
    return new Response('Internal server error', { status: 500 });
  }
}
