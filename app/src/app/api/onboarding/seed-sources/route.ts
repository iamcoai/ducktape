export const maxDuration = 60;

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { CrawledPage, BrandingData } from '@/lib/crawl/types';
import {
  mapPagesToSourceDocuments,
  sourceDocumentPath,
  WEBSITE_FOLDER_PATH,
  type SourceDocument,
} from '@/lib/onboarding/source-document-mapper';
import type { ContentBlocks } from '@/lib/scrape/asset-discovery';
import { persistDownloadedAssets, type DownloadedAsset } from '@/lib/scrape/enhanced-scraper';

/**
 * POST /api/onboarding/seed-sources
 *
 * Takes the scrapeData from CompanyIntelligence and writes the 12 fixed
 * source documents to /Kennisbank/Website/ as KnowledgeFile entries.
 *
 * Zero AI. Pure deterministic transformation. Idempotent: existing docs
 * with identical content are skipped.
 *
 * Response:
 * {
 *   success: boolean,
 *   documents: Array<{ filename, title, wordCount, sourcePageCount, isEmpty, action }>,
 *   stats: { total, created, updated, skipped, unchanged }
 * }
 */
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const startTime = Date.now();
  console.log(`[onboarding] ── Seed sources started ── user=${session.user.id}`);

  // Load scrapeData + scrapeAssets from CompanyIntelligence
  const ci = await prisma.companyIntelligence.findUnique({
    where: { userId: session.user.id },
    select: { scrapeData: true, scrapeAssets: true, websiteUrl: true },
  });

  if (!ci?.scrapeData) {
    console.log('[onboarding] seed-sources: no scrapeData');
    return new Response(
      JSON.stringify({ error: 'No scrape data — run crawl first' }),
      { status: 400 },
    );
  }

  let pages: CrawledPage[] = [];
  try {
    const parsed = JSON.parse(ci.scrapeData);
    pages = Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('[onboarding] seed-sources: invalid scrapeData JSON', err);
    return new Response(
      JSON.stringify({ error: 'Invalid scrape data' }),
      { status: 500 },
    );
  }

  // Parse scrapeAssets (V2.1: branding + contentBlocks + downloadedAssets)
  let branding: BrandingData | undefined;
  let contentBlocks: ContentBlocks | undefined;
  let downloadedAssets: DownloadedAsset[] = [];
  if (ci.scrapeAssets) {
    try {
      const parsed = JSON.parse(ci.scrapeAssets) as {
        branding?: BrandingData;
        contentBlocks?: ContentBlocks;
        downloadedAssets?: DownloadedAsset[];
      };
      branding = parsed.branding;
      contentBlocks = parsed.contentBlocks;
      downloadedAssets = parsed.downloadedAssets ?? [];
    } catch (err) {
      console.warn('[onboarding] seed-sources: scrapeAssets JSON invalid, continuing without enrichment', err);
    }
  }

  // Persist downloaded binary assets (logo/hero/og) as KnowledgeFile rows
  if (downloadedAssets.length > 0) {
    try {
      const created = await persistDownloadedAssets(downloadedAssets);
      console.log(`[onboarding] ✓ ${created} new binary asset(s) persisted to /Onboarding/Website Assets/`);
    } catch (err) {
      console.warn('[onboarding] asset persistence failed (non-fatal):', err);
    }
  }

  // Sync BrandConfig with the enriched scraper output — fixes stale companyName,
  // null websiteUrl, null toneOfVoice, missing logo/colors.
  try {
    await syncBrandConfig(session.user.id, branding, ci.websiteUrl);
  } catch (err) {
    console.warn('[onboarding] BrandConfig sync failed (non-fatal):', err);
  }

  // Map to 12 fixed source documents (deterministic), enriched with branding + content blocks
  const documents = mapPagesToSourceDocuments(pages, { branding, contentBlocks });

  // Ensure folder structure exists: /Kennisbank/Website/
  const kennisbank = await ensureFolder('/Kennisbank', 'Kennisbank', null);
  const websiteFolder = await ensureFolder(WEBSITE_FOLDER_PATH, 'Website', kennisbank.id);

  // Upsert each of the 12 source documents
  let created = 0;
  let updated = 0;
  let unchanged = 0;
  const results: Array<{
    filename: string;
    title: string;
    wordCount: number;
    sourcePageCount: number;
    isEmpty: boolean;
    action: 'created' | 'updated' | 'unchanged';
  }> = [];

  for (const doc of documents) {
    const path = sourceDocumentPath(doc.filename);
    const action = await upsertSourceDocument(path, websiteFolder.id, doc);

    if (action === 'created') created++;
    else if (action === 'updated') updated++;
    else unchanged++;

    results.push({
      filename: doc.filename,
      title: doc.title,
      wordCount: doc.wordCount,
      sourcePageCount: doc.sourcePageCount,
      isEmpty: doc.isEmpty,
      action,
    });

    const statusIcon = action === 'created' ? '✓' : action === 'updated' ? '↻' : '=';
    console.log(`[onboarding] ${statusIcon} ${doc.filename}  (${doc.sourcePageCount} pages → ${doc.wordCount}w)`);
  }

  const elapsed = Math.round((Date.now() - startTime) / 1000);
  console.log(`[onboarding] ── Seed sources complete ── ${created} created, ${updated} updated, ${unchanged} unchanged in ${elapsed}s`);

  return new Response(
    JSON.stringify({
      success: true,
      documents: results,
      stats: {
        total: 12,
        created,
        updated,
        unchanged,
        totalSourcePages: results.reduce((sum, r) => sum + r.sourcePageCount, 0),
        emptyDocs: results.filter((r) => r.isEmpty).length,
      },
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

/**
 * GET /api/onboarding/seed-sources
 *
 * Returns the current state of the 12 source documents in the DB.
 * Used by ReviewStep to show "we scraped and built these 12 docs".
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const files = await prisma.knowledgeFile.findMany({
    where: {
      path: { startsWith: `${WEBSITE_FOLDER_PATH}/` },
      type: 'FILE',
    },
    select: {
      name: true,
      path: true,
      wordCount: true,
      updatedAt: true,
    },
    orderBy: { path: 'asc' },
  });

  return new Response(JSON.stringify({ documents: files }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

/* ================================================================
   Helpers
   ================================================================ */

async function upsertSourceDocument(
  path: string,
  parentId: string,
  doc: SourceDocument,
): Promise<'created' | 'updated' | 'unchanged'> {
  // Find ALL existing records at this path (defensive against dupes from prior races)
  const existingAll = await prisma.knowledgeFile.findMany({
    where: { path, type: 'FILE' },
    orderBy: { createdAt: 'asc' },
  });

  // Delete duplicates if any (keep first only)
  if (existingAll.length > 1) {
    const dupeIds = existingAll.slice(1).map((e) => e.id);
    await prisma.knowledgeFile.deleteMany({ where: { id: { in: dupeIds } } });
    console.log(`[onboarding] Cleaned ${dupeIds.length} duplicate(s) at ${path}`);
  }

  const existing = existingAll[0];

  if (existing) {
    if (existing.content === doc.content) {
      return 'unchanged';
    }
    await prisma.knowledgeFile.update({
      where: { id: existing.id },
      data: {
        content: doc.content,
        wordCount: doc.wordCount,
        abstract: doc.title,
      },
    });
    return 'updated';
  }

  await prisma.knowledgeFile.create({
    data: {
      name: doc.filename,
      path,
      type: 'FILE',
      parentId,
      content: doc.content,
      category: 'website-source',
      language: 'nl',
      keywords: '',
      tags: 'bron,website,onboarding',
      abstract: doc.title,
      wordCount: doc.wordCount,
      mimeType: 'text/markdown',
    },
  });
  return 'created';
}

async function syncBrandConfig(
  _userId: string,
  branding: BrandingData | undefined,
  websiteUrl: string | null,
): Promise<void> {
  if (!branding && !websiteUrl) return;

  const payload: Record<string, unknown> = {};
  if (branding?.companyName) payload.companyName = branding.companyName;
  if (websiteUrl) payload.websiteUrl = websiteUrl;
  if (branding?.logo) payload.logo = branding.logo;
  if (branding?.primaryColor) payload.primaryColor = branding.primaryColor;
  if (branding?.secondaryColor) payload.secondaryColor = branding.secondaryColor;
  if (branding?.toneOfVoice) payload.toneOfVoice = branding.toneOfVoice.slice(0, 1000);
  if (branding?.description) payload.businessProfile = branding.description;

  if (Object.keys(payload).length === 0) return;

  const existing = await prisma.brandConfig.findFirst();
  if (existing) {
    await prisma.brandConfig.update({ where: { id: existing.id }, data: payload });
    console.log(`[onboarding] ✓ BrandConfig updated (${Object.keys(payload).join(',')})`);
  } else {
    await prisma.brandConfig.create({
      data: {
        companyName: (payload.companyName as string) || 'Mijn bedrijf',
        ...payload,
      },
    });
    console.log(`[onboarding] ✓ BrandConfig created (${Object.keys(payload).join(',')})`);
  }
}

async function ensureFolder(
  path: string,
  name: string,
  parentId: string | null,
): Promise<{ id: string }> {
  const existing = await prisma.knowledgeFile.findFirst({
    where: { path, type: 'FOLDER' },
    select: { id: true },
  });
  if (existing) return existing;

  return prisma.knowledgeFile.create({
    data: {
      name,
      path,
      type: 'FOLDER',
      parentId,
      language: 'nl',
      keywords: '',
      tags: '',
    },
    select: { id: true },
  });
}
