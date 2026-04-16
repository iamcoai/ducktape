import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { SPECIALIST_SOURCE_MAP, MIN_WORDS_PER_DOCUMENT } from '@/lib/onboarding/specialist-source-map';

const WIKI_FOLDER_PATH = '/Wiki/Company';
const RUNNING_THRESHOLD_SECONDS = 90; // laatste wiki-write binnen 90s → we draaien nog

/**
 * GET /api/onboarding/seed-documents/status
 *
 * Gebruikt door de dashboard-widget en StepGenerate om progress te pollen
 * terwijl de wiki synthese in de achtergrond draait. Levert:
 *   - complete:    aantal docs ≥800 meaningful words
 *   - total:       aantal specialists in map (8)
 *   - totalWords:  som van alle woorden
 *   - running:     waar/onwaar (op basis van laatste updatedAt)
 *   - specialists: per specialist de huidige status uit DB
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const wikiDocs = await prisma.knowledgeFile.findMany({
    where: {
      path: { startsWith: `${WIKI_FOLDER_PATH}/` },
      type: 'FILE',
    },
    select: { name: true, content: true, wordCount: true, updatedAt: true },
  });

  const byFilename = new Map(wikiDocs.map((d) => [d.name, d]));

  let complete = 0;
  let totalWords = 0;
  let latestUpdate = 0;

  const specialists = SPECIALIST_SOURCE_MAP.map((cfg) => {
    const doc = byFilename.get(cfg.outputFilename);
    const wc = doc?.wordCount ?? 0;
    if (wc >= MIN_WORDS_PER_DOCUMENT) complete++;
    totalWords += wc;

    const ts = doc?.updatedAt ? doc.updatedAt.getTime() : 0;
    if (ts > latestUpdate) latestUpdate = ts;

    // Heuristic status — zonder in-memory state: wat we uit DB kunnen afleiden
    let status: 'pending' | 'done' | 'short' = 'pending';
    if (doc) status = wc >= MIN_WORDS_PER_DOCUMENT ? 'done' : 'short';

    return {
      specialistId: cfg.specialistId,
      displayName: cfg.displayName,
      filename: cfg.outputFilename,
      title: cfg.title,
      round: cfg.round,
      wordCount: wc,
      status,
      updatedAt: doc?.updatedAt?.toISOString() ?? null,
    };
  });

  // Zeg "running" als er recent (< 90s) nog een wiki-doc is ge-update,
  // OF als er nog specialists zonder document zijn (wachten op hun turn).
  const secondsSinceLastUpdate = latestUpdate ? (Date.now() - latestUpdate) / 1000 : Number.POSITIVE_INFINITY;
  const stillWorking = secondsSinceLastUpdate < RUNNING_THRESHOLD_SECONDS;
  const allComplete = complete >= SPECIALIST_SOURCE_MAP.length;
  const running = !allComplete && stillWorking;

  return NextResponse.json({
    complete,
    total: SPECIALIST_SOURCE_MAP.length,
    totalWords,
    running,
    allComplete,
    lastUpdateAt: latestUpdate ? new Date(latestUpdate).toISOString() : null,
    secondsSinceLastUpdate: Math.round(secondsSinceLastUpdate),
    specialists,
  });
}
