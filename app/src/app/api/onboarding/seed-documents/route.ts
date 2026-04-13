export const maxDuration = 300; // 5 minutes for LLM synthesis

import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { generateText } from 'ai';
import { getModelForUser } from '@/lib/provider-routing';
import { DEEP_DOCUMENT_PROMPTS, buildDeepDocumentPrompt } from '@/lib/onboarding/deep-document-prompts';
import { renderSpecialistDocument, getAllSpecialistTemplates } from '@/lib/onboarding/specialist-templates';

/**
 * POST /api/onboarding/seed-documents
 *
 * Generates deep specialist documents using LLM synthesis:
 * 1. Reads all CompanyIntelligence sections + scrape data
 * 2. Per specialist: LLM call with website data + field data → 1000+ word document
 * 3. Saves as KnowledgeFile under /Onboarding/Analyse/ and /Wiki/Company/
 *
 * Falls back to template rendering if LLM is unavailable.
 */
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const ci = await prisma.companyIntelligence.findUnique({
    where: { userId: session.user.id },
  });

  if (!ci) return NextResponse.json({ error: 'No CompanyIntelligence found' }, { status: 404 });

  // Parse all sections
  const sections: Record<string, Record<string, unknown>> = {};
  const sectionKeys = ['identity', 'brand', 'customers', 'customerSuccess', 'sales', 'product', 'operations', 'growth'];

  for (const key of sectionKeys) {
    const raw = (ci as Record<string, unknown>)[key];
    if (typeof raw === 'string' && raw) {
      try { sections[key] = JSON.parse(raw); } catch { /* skip */ }
    }
  }

  // Parse scrape data
  let scrapeData: unknown[] = [];
  if (ci.scrapeData) {
    try { scrapeData = JSON.parse(ci.scrapeData); } catch { /* skip */ }
  }

  const companyName = (sections.identity?.companyName as string) || 'Bedrijf';

  // Resolve LLM model
  let model: Awaited<ReturnType<typeof getModelForUser>>['model'] | null = null;
  try {
    const resolved = await getModelForUser(session.user.id, 'anthropic/claude-sonnet-4-20250514');
    model = resolved.model;
  } catch {
    console.log('[seed-documents] No LLM model available, using template fallback');
  }

  const seededFiles: string[] = [];
  const errors: string[] = [];

  // Ensure folder structure
  const analyseFolder = await ensureFolder('/Onboarding/Analyse', 'Analyse');
  const wikiCompanyFolder = await ensureFolder('/Wiki/Company', 'Company', '/Wiki');

  // Process specialists in parallel batches of 2 (to avoid rate limits)
  const activeSections = DEEP_DOCUMENT_PROMPTS.filter((prompt) => {
    const data = sections[prompt.sectionKey];
    return data && Object.keys(data).filter((k) => !k.startsWith('_')).length > 0;
  });

  async function generateDocument(prompt: (typeof DEEP_DOCUMENT_PROMPTS)[number]): Promise<{
    prompt: typeof prompt;
    document: string;
    error?: string;
  }> {
    const sectionData = sections[prompt.sectionKey]!;

    if (model && scrapeData.length > 0) {
      try {
        const { system, user } = buildDeepDocumentPrompt(
          prompt, sectionData, scrapeData, sections, companyName,
        );

        console.log(`[seed-documents] Generating ${prompt.title} via LLM...`);
        const result = await generateText({
          model,
          system,
          messages: [{ role: 'user', content: user }],
          maxOutputTokens: 4000,
          temperature: 0.3,
        });

        const words = result.text.split(/\s+/).length;
        console.log(`[seed-documents] ✓ ${prompt.title}: ${words} woorden`);
        return { prompt, document: result.text };
      } catch (err) {
        console.error(`[seed-documents] ✗ LLM failed for ${prompt.sectionKey}:`, err);
        const fallback = renderSpecialistDocument(prompt.sectionKey, sectionData, companyName) || '';
        return { prompt, document: fallback, error: `LLM failed: ${(err as Error).message}` };
      }
    }

    const fallback = renderSpecialistDocument(prompt.sectionKey, sectionData, companyName) || '';
    return { prompt, document: fallback };
  }

  // Run in batches of 2 to avoid rate limits
  for (let i = 0; i < activeSections.length; i += 2) {
    const batch = activeSections.slice(i, i + 2);
    const results = await Promise.all(batch.map(generateDocument));

    for (const { prompt, document, error } of results) {
      if (error) errors.push(`${prompt.sectionKey}: ${error}`);
      if (!document) continue;

      const wordCount = document.split(/\s+/).length;
      const abstract = document.split('\n').find((line) =>
        line.trim() && !line.startsWith('#') && !line.startsWith('---') && !line.startsWith('|') && !line.startsWith('>')
      )?.trim().slice(0, 200) || '';

      // Save to /Onboarding/Analyse/
      const analysePath = `/Onboarding/Analyse/${prompt.filename}`;
      await upsertKnowledgeFile(analysePath, {
        name: prompt.filename,
        parentId: analyseFolder.id,
        content: document,
        category: 'onboarding',
        keywords: `onboarding,analyse,${prompt.sectionKey},${prompt.title.toLowerCase()}`,
        tags: 'onboarding,analyse',
        abstract,
        wordCount,
      });
      seededFiles.push(analysePath);

      // Save to /Wiki/Company/
      const wikiPath = `/Wiki/Company/${prompt.filename}`;
      await upsertKnowledgeFile(wikiPath, {
        name: prompt.filename,
        parentId: wikiCompanyFolder.id,
        content: document,
        category: 'wiki',
        keywords: `wiki,company,${prompt.sectionKey},${prompt.title.toLowerCase()}`,
        tags: 'wiki,company',
        abstract,
        wordCount,
      });
      seededFiles.push(wikiPath);
    }
  }

  return NextResponse.json({
    ok: true,
    seeded: seededFiles.length,
    files: seededFiles,
    errors: errors.length > 0 ? errors : undefined,
    mode: model ? 'llm-synthesized' : 'template-fallback',
  });
}

async function upsertKnowledgeFile(
  path: string,
  data: {
    name: string;
    parentId: string;
    content: string;
    category: string;
    keywords: string;
    tags: string;
    abstract: string;
    wordCount: number;
  },
) {
  const existing = await prisma.knowledgeFile.findFirst({ where: { path } });
  if (existing) {
    await prisma.knowledgeFile.update({
      where: { id: existing.id },
      data: { content: data.content, abstract: data.abstract, wordCount: data.wordCount },
    });
  } else {
    await prisma.knowledgeFile.create({
      data: {
        name: data.name,
        path,
        type: 'FILE',
        parentId: data.parentId,
        content: data.content,
        category: data.category,
        language: 'nl',
        keywords: data.keywords,
        tags: data.tags,
        abstract: data.abstract,
        wordCount: data.wordCount,
        mimeType: 'text/markdown',
      },
    });
  }
}

async function ensureFolder(path: string, name: string, parentPath?: string) {
  let folder = await prisma.knowledgeFile.findFirst({
    where: { path, type: 'FOLDER' },
  });

  if (!folder) {
    let parentId: string | null = null;
    if (parentPath) {
      let parent = await prisma.knowledgeFile.findFirst({
        where: { path: parentPath, type: 'FOLDER' },
      });
      if (!parent) {
        parent = await prisma.knowledgeFile.create({
          data: {
            name: parentPath.split('/').pop() || parentPath,
            path: parentPath,
            type: 'FOLDER',
            language: 'nl',
            keywords: '',
            tags: '',
          },
        });
      }
      parentId = parent.id;
    }

    folder = await prisma.knowledgeFile.create({
      data: { name, path, type: 'FOLDER', parentId, language: 'nl', keywords: '', tags: '' },
    });
  }

  return folder;
}
