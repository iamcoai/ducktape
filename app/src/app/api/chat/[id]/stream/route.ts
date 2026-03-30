import { NextRequest } from 'next/server';
import { streamText } from 'ai';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import {
  getOpenRouterApiKey,
  getDefaultModel,
  getRoutingConfig,
  checkGuardrails,
} from '@/lib/openrouter-config';

const MAX_DOC_CHARS = 8000;
const MAX_TOTAL_CHARS = 20000;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: sessionId } = await params;

    const authSession = await auth();
    let userId = authSession?.user?.id;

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

    const augmentedMessages = documentContext
      ? [
          {
            role: 'system' as const,
            content: `The user has tagged the following knowledge base documents for reference:\n\n${documentContext}\n\nUse these documents as context when responding. You can quote from them and answer questions about their contents.`,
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

    const apiKey = await getOpenRouterApiKey();
    const openrouter = createOpenRouter({
      apiKey: apiKey || process.env.OPENROUTER_API_KEY,
    });

    // Get routing config for provider preferences
    const routingConfig = await getRoutingConfig();
    const startTime = Date.now();

    const result = streamText({
      model: openrouter(selectedModel),
      messages: augmentedMessages,
      ...(routingConfig?.provider
        ? { experimental_providerMetadata: { openrouter: routingConfig.provider as Record<string, string> } }
        : {}),
      onFinish: async ({ text, usage }) => {
        try {
          const latencyMs = Date.now() - startTime;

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

          if (usage?.totalTokens) {
            await prisma.usageLog.create({
              data: {
                userId,
                model: selectedModel,
                tokens: usage.totalTokens,
                promptTokens: usage.promptTokens ?? 0,
                completionTokens: usage.completionTokens ?? 0,
                cost: estimateCost(selectedModel, usage.totalTokens),
                endpoint: `/api/chat/${sessionId}/stream`,
                latencyMs,
              },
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

function estimateCost(model: string, tokens: number): number {
  const rates: Record<string, number> = {
    'openai/gpt-4o': 0.000005,
    'openai/gpt-4o-mini': 0.00000015,
    'anthropic/claude-sonnet-4': 0.000003,
    'anthropic/claude-3.5-haiku': 0.0000008,
    'google/gemini-2.0-flash-001': 0.0000001,
    'meta-llama/llama-3.1-70b-instruct': 0.0000009,
  };
  const rate = rates[model] ?? 0.000003;
  return parseFloat((tokens * rate).toFixed(6));
}
