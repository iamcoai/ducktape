export const maxDuration = 300;

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { generateText } from 'ai';
import { getModelForUser } from '@/lib/provider-routing';
import { DEEP_DOCUMENT_PROMPTS, buildDeepDocumentPrompt } from '@/lib/onboarding/deep-document-prompts';
import { renderSpecialistDocument } from '@/lib/onboarding/specialist-templates';

const MIN_WORDS_SKIP = 800; // Skip regeneration if doc already has ≥800 words

/**
 * POST /api/onboarding/seed-documents
 *
 * IDEMPOTENT: checks DB for existing docs before LLM calls.
 * Documents with ≥800 words are skipped (already generated).
 * SSE stream shows per-document progress including skipped docs.
 *
 * Events:
 * - { type: 'start', total, existing, toGenerate, mode }
 * - { type: 'skipped', sectionKey, title, specialist, wordCount, index, total }
 * - { type: 'generating', sectionKey, title, specialist, index, total }
 * - { type: 'done', sectionKey, title, specialist, wordCount, index, total }
 * - { type: 'error', sectionKey, message }
 * - { type: 'complete', totalDocs, totalWords, generated, skipped, mode }
 */
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const startTime = Date.now();
  console.log(`[onboarding] ── Wiki seed started ── user=${session.user.id}`);

  const ci = await prisma.companyIntelligence.findUnique({
    where: { userId: session.user.id },
  });

  if (!ci) {
    console.log('[onboarding] No CompanyIntelligence found');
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
    console.log(`[onboarding] LLM model resolved`);
  } catch {
    console.log('[onboarding] No LLM — template fallback');
  }

  // Filter active sections
  const active = DEEP_DOCUMENT_PROMPTS.filter((p) => {
    const data = sections[p.sectionKey];
    return data && Object.keys(data).filter((k) => !k.startsWith('_')).length > 0;
  });

  // IDEMPOTENT CHECK: find existing docs with ≥800 words
  const existingDocs = await prisma.knowledgeFile.findMany({
    where: { path: { startsWith: '/Wiki/Company/' }, type: 'FILE' },
    select: { path: true, wordCount: true },
  });
  const existingMap = new Map(existingDocs.map((d) => [d.path, d.wordCount]));

  const toGenerate: typeof active = [];
  const alreadyDone: Array<{ prompt: (typeof active)[number]; wordCount: number }> = [];

  for (const prompt of active) {
    const existing = existingMap.get(`/Wiki/Company/${prompt.filename}`);
    if (existing && existing >= MIN_WORDS_SKIP) {
      alreadyDone.push({ prompt, wordCount: existing });
    } else {
      toGenerate.push(prompt);
    }
  }

  console.log(`[onboarding] ${active.length} sections active, ${alreadyDone.length} already done (≥${MIN_WORDS_SKIP}w), ${toGenerate.length} to generate`);

  const specialistNames: Record<string, string> = {
    identity: 'Alex', brand: 'Lisa', customers: 'Sanne', customerSuccess: 'Sophie',
    sales: 'Max', product: 'Tom', operations: 'Mark', growth: 'Victor',
  };

  // SSE stream
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      function send(event: Record<string, unknown>) {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch { /* stream closed */ }
      }

      send({
        type: 'start',
        total: active.length,
        existing: alreadyDone.length,
        toGenerate: toGenerate.length,
        mode: model ? 'llm' : 'template',
      });

      // Ensure folders
      const analyseFolder = await ensureFolder('/Onboarding/Analyse', 'Analyse');
      const wikiFolder = await ensureFolder('/Wiki/Company', 'Company', '/Wiki');

      let totalWords = 0;
      let docsGenerated = 0;
      let docsSkipped = 0;

      // Emit skipped docs first (instant — no LLM call)
      for (let i = 0; i < alreadyDone.length; i++) {
        const { prompt, wordCount } = alreadyDone[i];
        const specialist = specialistNames[prompt.sectionKey] || prompt.sectionKey;
        totalWords += wordCount;
        docsSkipped++;
        send({
          type: 'skipped',
          sectionKey: prompt.sectionKey,
          title: prompt.title,
          specialist,
          wordCount,
          index: i,
          total: active.length,
        });
        console.log(`[onboarding] ⏭ ${prompt.title} (${specialist}): skipped, ${wordCount}w already in DB`);
      }

      // Generate remaining docs in parallel batches of 2
      for (let i = 0; i < toGenerate.length; i += 2) {
        const batch = toGenerate.slice(i, i + 2);

        const results = await Promise.all(batch.map(async (prompt) => {
          const sectionData = sections[prompt.sectionKey]!;
          const specialist = specialistNames[prompt.sectionKey] || prompt.sectionKey;
          const globalIdx = alreadyDone.length + i + batch.indexOf(prompt);

          send({
            type: 'generating',
            sectionKey: prompt.sectionKey,
            title: prompt.title,
            specialist,
            index: globalIdx,
            total: active.length,
          });

          const docStart = Date.now();
          let document: string;

          if (model && scrapeData.length > 0) {
            try {
              const { system, user } = buildDeepDocumentPrompt(
                prompt, sectionData, scrapeData, sections, companyName,
              );

              const result = await generateText({
                model,
                system,
                messages: [{ role: 'user', content: user }],
                maxOutputTokens: 4000,
                temperature: 0.3,
              });
              document = result.text;
            } catch (err) {
              console.error(`[onboarding] ✗ LLM failed for ${prompt.sectionKey}:`, (err as Error).message?.slice(0, 200));
              document = renderSpecialistDocument(prompt.sectionKey, sectionData, companyName) || '';
              send({ type: 'error', sectionKey: prompt.sectionKey, message: `LLM fallback: ${(err as Error).message?.slice(0, 100)}` });
            }
          } else {
            document = renderSpecialistDocument(prompt.sectionKey, sectionData, companyName) || '';
          }

          const elapsed = ((Date.now() - docStart) / 1000).toFixed(1);
          return { prompt, specialist, document, elapsed, globalIdx };
        }));

        // Save results
        for (const { prompt, specialist, document, elapsed, globalIdx } of results) {
          if (!document) continue;

          const wordCount = document.split(/\s+/).length;
          totalWords += wordCount;
          docsGenerated++;

          const abstract = document.split('\n').find((line) =>
            line.trim() && !line.startsWith('#') && !line.startsWith('---') && !line.startsWith('|') && !line.startsWith('>')
          )?.trim().slice(0, 200) || '';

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

          send({
            type: 'done',
            sectionKey: prompt.sectionKey,
            title: prompt.title,
            specialist,
            wordCount,
            index: globalIdx,
            total: active.length,
          });

          console.log(`[onboarding] ✓ ${prompt.title} (${specialist}): ${wordCount}w in ${elapsed}s`);
        }
      }

      const totalElapsed = ((Date.now() - startTime) / 1000).toFixed(1);

      send({
        type: 'complete',
        totalDocs: docsGenerated + docsSkipped,
        totalWords,
        generated: docsGenerated,
        skipped: docsSkipped,
        mode: model && scrapeData.length > 0 ? 'llm-synthesized' : 'template-fallback',
      });

      console.log(`[onboarding] ── Wiki seed complete ── ${docsGenerated} generated, ${docsSkipped} skipped, ${totalWords} words, ${totalElapsed}s`);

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
      if (!parent) parent = await prisma.knowledgeFile.create({ data: { name: parentPath.split('/').pop() || parentPath, path: parentPath, type: 'FOLDER', language: 'nl', keywords: '', tags: '' } });
      parentId = parent.id;
    }
    folder = await prisma.knowledgeFile.create({ data: { name, path, type: 'FOLDER', parentId, language: 'nl', keywords: '', tags: '' } });
  }
  return folder;
}
