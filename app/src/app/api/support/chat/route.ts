import { NextRequest } from 'next/server';
import { streamText } from 'ai';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { getOpenRouterApiKey } from '@/lib/openrouter-config';
import { parseBody, SupportChatSchema } from '@/lib/validate';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const SUPPORT_SYSTEM_PROMPT = `Je bent de COCREATORS support assistent. \
Beantwoord vragen ALLEEN op basis van de meegeleverde documentatie. \
Als je het antwoord niet weet of de documentatie het niet beschrijft, zeg dat eerlijk: "Dat weet ik niet op basis van de beschikbare documentatie." \
Gebruik simpel Nederlands (B1 niveau). Geen technisch jargon. \
Geef korte, duidelijke antwoorden.`;

// Cheapest fast model for support queries
const SUPPORT_MODEL = 'google/gemini-2.0-flash-001';

export async function POST(request: NextRequest) {
  try {
    // Rate limit: 20 support queries per minute per IP
    const ip = getClientIp(request);
    const rateLimit = checkRateLimit(`support-chat:${ip}`, { limit: 20, windowMs: 60_000 });
    if (!rateLimit.success) {
      return new Response(
        JSON.stringify({ error: 'Te veel verzoeken. Probeer het over een minuut opnieuw.' }),
        { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '60' } }
      );
    }

    const session = await auth();
    if (!session?.user?.id) {
      return new Response('Unauthorized', { status: 401 });
    }

    const parsed = parseBody(SupportChatSchema, await request.json());
    if (!parsed.success) return parsed.response;
    const { question } = parsed.data;

    // Query platform docs from Knowledge Base
    const docs = await queryPlatformDocs(question.trim());

    // Build system prompt with injected docs
    let systemPrompt = SUPPORT_SYSTEM_PROMPT;
    if (docs.length > 0) {
      const ctx = docs
        .map(d => `--- ${d.source} ---\n${d.abstract}\n\n${d.content}\n--- Einde ---`)
        .join('\n\n');
      systemPrompt += `\n\n## Beschikbare documentatie\n\n${ctx}`;
    } else {
      systemPrompt += '\n\n(Geen relevante documentatie gevonden voor deze vraag.)';
    }

    const apiKey = await getOpenRouterApiKey();
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'AI provider niet geconfigureerd' }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const openrouter = createOpenRouter({ apiKey });
    const result = streamText({
      model: openrouter(SUPPORT_MODEL) as any,
      system: systemPrompt,
      prompt: question,
      maxOutputTokens: 1024,
    } as any);

    return result.toUIMessageStreamResponse();
  } catch (error) {
    console.error('[support/chat]', error);
    return new Response(
      JSON.stringify({ error: 'Er ging iets mis. Probeer het opnieuw.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

/**
 * Query knowledge docs with category='platform-docs' relevant to the question.
 * Falls back to all docs if no platform-docs exist.
 */
async function queryPlatformDocs(
  query: string
): Promise<Array<{ source: string; abstract: string; content: string }>> {
  const queryTokens = query
    .toLowerCase()
    .split(/[\s,.\-\/]+/)
    .filter(t => t.length > 2);
  const lowerQuery = query.toLowerCase();

  const files = await prisma.knowledgeFile.findMany({
    where: { type: 'FILE', category: 'platform-docs' },
    select: {
      name: true,
      content: true,
      abstract: true,
      keywords: true,
      tags: true,
    },
  });

  // Fallback: query all docs if no platform-docs exist
  const pool = files.length > 0
    ? files
    : await prisma.knowledgeFile.findMany({
        where: { type: 'FILE' },
        select: { name: true, content: true, abstract: true, keywords: true, tags: true },
      });

  // Score by relevance (simplified BM25 field weights)
  const scored = pool.map(file => {
    let score = 0;
    if (file.keywords) {
      const kw = file.keywords.toLowerCase();
      for (const t of queryTokens) if (kw.includes(t)) score += 4;
    }
    if (file.tags) {
      const tags = file.tags.toLowerCase();
      for (const t of queryTokens) if (tags.includes(t)) score += 3;
    }
    if (file.name.toLowerCase().includes(lowerQuery)) score += 2;
    for (const t of queryTokens) if (file.name.toLowerCase().includes(t)) score += 1;
    if (file.abstract?.toLowerCase().includes(lowerQuery)) score += 1;
    if (score === 0 && file.content?.toLowerCase().includes(lowerQuery)) score += 0.5;
    return { ...file, score };
  });

  return scored
    .filter(f => f.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(f => ({
      source: f.name,
      abstract: f.abstract || '',
      content: (f.content || '').slice(0, 3000),
    }));
}
