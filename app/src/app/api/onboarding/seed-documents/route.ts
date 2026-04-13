export const maxDuration = 300;

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { generateText } from 'ai';
import { getModelForUser } from '@/lib/provider-routing';
import { DEEP_DOCUMENT_PROMPTS, buildDeepDocumentPrompt } from '@/lib/onboarding/deep-document-prompts';
import { renderSpecialistDocument } from '@/lib/onboarding/specialist-templates';

/**
 * POST /api/onboarding/seed-documents
 *
 * SSE stream that generates deep specialist documents one by one.
 * Each document completion sends an event to the client so the UI
 * can show real-time progress per specialist.
 *
 * Events:
 * - { type: 'start', total: 8 }
 * - { type: 'generating', sectionKey, title, specialist, index, total }
 * - { type: 'done', sectionKey, title, specialist, wordCount, index, total }
 * - { type: 'error', sectionKey, message }
 * - { type: 'complete', totalDocs, totalWords, mode }
 */
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const ci = await prisma.companyIntelligence.findUnique({
    where: { userId: session.user.id },
  });

  if (!ci) {
    return new Response(JSON.stringify({ error: 'No CompanyIntelligence' }), { status: 404 });
  }

  // Parse sections
  const sections: Record<string, Record<string, unknown>> = {};
  for (const key of ['identity', 'brand', 'customers', 'customerSuccess', 'sales', 'product', 'operations', 'growth']) {
    const raw = (ci as Record<string, unknown>)[key];
    if (typeof raw === 'string' && raw) {
      try { sections[key] = JSON.parse(raw); } catch { /* skip */ }
    }
  }

  let scrapeData: unknown[] = [];
  if (ci.scrapeData) {
    try { scrapeData = JSON.parse(ci.scrapeData); } catch { /* skip */ }
  }

  const companyName = (sections.identity?.companyName as string) || 'Bedrijf';

  // Resolve LLM
  let model: Awaited<ReturnType<typeof getModelForUser>>['model'] | null = null;
  try {
    const resolved = await getModelForUser(session.user.id, 'anthropic/claude-sonnet-4-20250514');
    model = resolved.model;
  } catch {
    console.log('[seed-documents] No LLM — template fallback');
  }

  // Filter active sections
  const active = DEEP_DOCUMENT_PROMPTS.filter((p) => {
    const data = sections[p.sectionKey];
    return data && Object.keys(data).filter((k) => !k.startsWith('_')).length > 0;
  });

  // SSE stream
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      function send(event: Record<string, unknown>) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      }

      send({ type: 'start', total: active.length, mode: model ? 'llm' : 'template' });

      // Ensure folders
      const analyseFolder = await ensureFolder('/Onboarding/Analyse', 'Analyse');
      const wikiFolder = await ensureFolder('/Wiki/Company', 'Company', '/Wiki');

      let totalWords = 0;
      let docsSeeded = 0;

      // Character display names
      const specialistNames: Record<string, string> = {
        identity: 'Alex', brand: 'Lisa', customers: 'Sanne', customerSuccess: 'Sophie',
        sales: 'Max', product: 'Tom', operations: 'Mark', growth: 'Victor',
      };

      for (let i = 0; i < active.length; i++) {
        const prompt = active[i];
        const sectionData = sections[prompt.sectionKey]!;
        const specialist = specialistNames[prompt.sectionKey] || prompt.sectionKey;

        send({
          type: 'generating',
          sectionKey: prompt.sectionKey,
          title: prompt.title,
          specialist,
          index: i,
          total: active.length,
        });

        let document: string;

        if (model && scrapeData.length > 0) {
          try {
            const { system, user } = buildDeepDocumentPrompt(
              prompt, sectionData, scrapeData, sections, companyName,
            );

            console.log(`[seed-documents] Generating ${prompt.title} (${specialist})...`);
            const result = await generateText({
              model,
              system,
              messages: [{ role: 'user', content: user }],
              maxOutputTokens: 4000,
              temperature: 0.3,
            });

            document = result.text;
          } catch (err) {
            console.error(`[seed-documents] LLM failed for ${prompt.sectionKey}:`, err);
            document = renderSpecialistDocument(prompt.sectionKey, sectionData, companyName) || '';
            send({ type: 'error', sectionKey: prompt.sectionKey, message: `LLM fallback: ${(err as Error).message?.slice(0, 100)}` });
          }
        } else {
          document = renderSpecialistDocument(prompt.sectionKey, sectionData, companyName) || '';
        }

        if (!document) continue;

        const wordCount = document.split(/\s+/).length;
        totalWords += wordCount;

        const abstract = document.split('\n').find((line) =>
          line.trim() && !line.startsWith('#') && !line.startsWith('---') && !line.startsWith('|') && !line.startsWith('>')
        )?.trim().slice(0, 200) || '';

        // Save to both locations
        await upsertKnowledgeFile(`/Onboarding/Analyse/${prompt.filename}`, {
          name: prompt.filename, parentId: analyseFolder.id, content: document,
          category: 'onboarding', keywords: `onboarding,analyse,${prompt.sectionKey}`,
          tags: 'onboarding,analyse', abstract, wordCount,
        });

        await upsertKnowledgeFile(`/Wiki/Company/${prompt.filename}`, {
          name: prompt.filename, parentId: wikiFolder.id, content: document,
          category: 'wiki', keywords: `wiki,company,${prompt.sectionKey}`,
          tags: 'wiki,company', abstract, wordCount,
        });

        docsSeeded++;

        send({
          type: 'done',
          sectionKey: prompt.sectionKey,
          title: prompt.title,
          specialist,
          wordCount,
          index: i,
          total: active.length,
        });

        console.log(`[seed-documents] ✓ ${prompt.title}: ${wordCount} woorden (${i + 1}/${active.length})`);
      }

      send({
        type: 'complete',
        totalDocs: docsSeeded,
        totalWords,
        mode: model && scrapeData.length > 0 ? 'llm-synthesized' : 'template-fallback',
      });

      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}

async function upsertKnowledgeFile(
  path: string,
  data: { name: string; parentId: string; content: string; category: string; keywords: string; tags: string; abstract: string; wordCount: number },
) {
  const existing = await prisma.knowledgeFile.findFirst({ where: { path } });
  if (existing) {
    await prisma.knowledgeFile.update({ where: { id: existing.id }, data: { content: data.content, abstract: data.abstract, wordCount: data.wordCount } });
  } else {
    await prisma.knowledgeFile.create({
      data: { name: data.name, path, type: 'FILE', parentId: data.parentId, content: data.content, category: data.category, language: 'nl', keywords: data.keywords, tags: data.tags, abstract: data.abstract, wordCount: data.wordCount, mimeType: 'text/markdown' },
    });
  }
}

async function ensureFolder(path: string, name: string, parentPath?: string) {
  let folder = await prisma.knowledgeFile.findFirst({ where: { path, type: 'FOLDER' } });
  if (!folder) {
    let parentId: string | null = null;
    if (parentPath) {
      let parent = await prisma.knowledgeFile.findFirst({ where: { path: parentPath, type: 'FOLDER' } });
      if (!parent) {
        parent = await prisma.knowledgeFile.create({ data: { name: parentPath.split('/').pop() || parentPath, path: parentPath, type: 'FOLDER', language: 'nl', keywords: '', tags: '' } });
      }
      parentId = parent.id;
    }
    folder = await prisma.knowledgeFile.create({ data: { name, path, type: 'FOLDER', parentId, language: 'nl', keywords: '', tags: '' } });
  }
  return folder;
}
