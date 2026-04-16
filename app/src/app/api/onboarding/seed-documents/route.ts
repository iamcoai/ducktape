export const maxDuration = 600;

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { generateText } from 'ai';
import { getModelForUser } from '@/lib/provider-routing';
import {
  SPECIALIST_SOURCE_MAP,
  getRounds,
  type SpecialistSourceConfig,
  PER_SPECIALIST_TIMEOUT_MS,
  VICTOR_TIMEOUT_MS,
  PER_SPECIALIST_RETRY_DELAY_MS,
  PER_SPECIALIST_MAX_RETRIES,
  MIN_WORDS_PER_DOCUMENT,
  TARGET_WORDS_PER_DOCUMENT,
  MAX_WORDS_PER_DOCUMENT,
} from '@/lib/onboarding/specialist-source-map';
import {
  SOURCE_DOCUMENTS,
  sourceDocumentPath,
  type SourceDocumentId,
} from '@/lib/onboarding/source-document-mapper';
import { getSpecialistTemplate } from '@/lib/onboarding/specialist-templates-v2';

const WIKI_FOLDER_PATH = '/Wiki/Company';

/**
 * Minimum aantal "meaningful" characters (niet-placeholder) dat een specialist
 * nodig heeft in zijn toegewezen bronnen voordat hij überhaupt een LLM-call mag doen.
 *
 * Onder deze threshold: specialist besluit zelfstandig — geen bruikbare data,
 * geen document gegenereerd. Gebruiker kan achteraf handmatig aanvullen.
 */
const MIN_MEANINGFUL_CHARS_PER_SPECIALIST = 400;

/** Marker-strings die duiden op een placeholder source doc (geen echte content) */
const PLACEHOLDER_MARKERS = [
  'Deze informatie is niet gevonden',
  'Geen bron-pagina\'s gevonden',
  '_Geen bron-pagina\'s_',
  'Voeg handmatig aan',
];

/**
 * Beslist of een specialist genoeg bruikbare bron-data heeft om een zinvolle
 * analyse te schrijven. Victor heeft altijd genoeg data (synthese uit andere
 * specialisten). Lisa mag ook brand-assets meetellen. Voor de rest: som van
 * non-placeholder content in de toegewezen source docs moet ≥ threshold zijn.
 */
function hasEnoughSourceData(
  config: SpecialistSourceConfig,
  sourceDocMap: Map<SourceDocumentId, string>,
  scrapeAssets: Record<string, unknown>,
): { enough: boolean; meaningfulChars: number; availableSources: number } {
  // Victor synthetiseert uit eerdere specialisten — altijd toelaatbaar
  if (config.specialistId === 'victor') {
    return { enough: true, meaningfulChars: 0, availableSources: 0 };
  }

  let totalMeaningful = 0;
  let availableSources = 0;

  for (const sourceId of config.sourceDocIds) {
    const content = sourceDocMap.get(sourceId) ?? '';
    if (!content || content.trim().length === 0) continue;

    const isPlaceholder = PLACEHOLDER_MARKERS.some((m) => content.includes(m));
    if (isPlaceholder) continue;

    const meaningful = countMeaningfulWords(content);
    if (meaningful >= 40) {
      totalMeaningful += content.length;
      availableSources += 1;
    }
  }

  // Lisa mag brand-assets meetellen (logo + kleuren + fonts = brand voice signaal)
  if (config.useAssetMetadata && scrapeAssets && Object.keys(scrapeAssets).length > 0) {
    totalMeaningful += JSON.stringify(scrapeAssets).length;
    availableSources += 1;
  }

  return {
    enough: totalMeaningful >= MIN_MEANINGFUL_CHARS_PER_SPECIALIST && availableSources >= 1,
    meaningfulChars: totalMeaningful,
    availableSources,
  };
}

/**
 * POST /api/onboarding/seed-documents
 *
 * NEW ARCHITECTURE (2026-04-14):
 * - Reads the 12 fixed source documents from /Kennisbank/Website/ (from seed-sources)
 * - Each specialist has a HARDCODED allowlist of which source docs they may read
 * - Specialists run in rounds (1→5) with parallel execution within a round (max 2)
 * - Strict LLM prompts: only use the provided sources, no invention
 * - Template fallback on LLM failure (never block the flow)
 * - Idempotent: docs ≥800 words are skipped
 *
 * SSE Events:
 * - { type: 'start', totalSpecialists, rounds, existing, toGenerate, mode }
 * - { type: 'round-start', round, specialists[] }
 * - { type: 'skipped', specialistId, filename, wordCount, round }
 * - { type: 'generating', specialistId, filename, round }
 * - { type: 'done', specialistId, filename, wordCount, round, elapsedMs }
 * - { type: 'error', specialistId, message, fallback }
 * - { type: 'complete', totalDocs, totalWords, generated, skipped, failed, mode }
 */
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const startTime = Date.now();
  console.log(`[onboarding] ── Wiki synthesis started ── user=${session.user.id}`);

  // Load source documents from DB (created by seed-sources)
  const sourceDocsInDb = await prisma.knowledgeFile.findMany({
    where: {
      path: { startsWith: '/Kennisbank/Website/' },
      type: 'FILE',
    },
    select: { path: true, name: true, content: true },
  });

  const sourceDocMap = new Map<SourceDocumentId, string>();
  for (const def of SOURCE_DOCUMENTS) {
    const expectedPath = sourceDocumentPath(def.filename);
    const match = sourceDocsInDb.find((d) => d.path === expectedPath);
    sourceDocMap.set(def.id, match?.content ?? '');
  }

  const missingSources = SOURCE_DOCUMENTS.filter((d) => !sourceDocMap.get(d.id));
  if (missingSources.length > 0) {
    console.log(`[onboarding] ⚠️  ${missingSources.length} source docs missing — run seed-sources first`);
  }

  // Load CI for companyName + brand assets
  const ci = await prisma.companyIntelligence.findUnique({
    where: { userId: session.user.id },
    select: { scrapeAssets: true, websiteUrl: true },
  });
  const brandConfig = await prisma.brandConfig.findFirst({
    select: { companyName: true },
  });
  const companyName = brandConfig?.companyName || 'Het bedrijf';

  let scrapeAssets: Record<string, unknown> = {};
  try {
    if (ci?.scrapeAssets) scrapeAssets = JSON.parse(ci.scrapeAssets);
  } catch { /* ignore */ }

  // Resolve LLM model — Claude Sonnet 4.6 (1M context, cheapest tier for this volume)
  let model: Awaited<ReturnType<typeof getModelForUser>>['model'] | null = null;
  try {
    const resolved = await getModelForUser(session.user.id, 'anthropic/claude-sonnet-4-6');
    model = resolved.model;
    console.log('[onboarding] LLM model resolved: claude-sonnet-4-6');
  } catch {
    console.log('[onboarding] ⚠️  No LLM — template fallback mode');
  }

  // Idempotent check: find existing wiki docs with sufficient word count
  const existingWikiDocs = await prisma.knowledgeFile.findMany({
    where: {
      path: { startsWith: `${WIKI_FOLDER_PATH}/` },
      type: 'FILE',
    },
    select: { path: true, wordCount: true, content: true },
  });
  const existingMap = new Map(existingWikiDocs.map((d) => [d.path, { wc: d.wordCount, content: d.content ?? '' }]));

  // Classify each specialist: already done / insufficient source data / needs generation
  type Work = {
    config: SpecialistSourceConfig;
    status: 'skip' | 'insufficient-data' | 'generate';
    existingContent?: string;
    existingWordCount?: number;
    meaningfulChars?: number;
    availableSources?: number;
  };

  const work: Work[] = SPECIALIST_SOURCE_MAP.map((config) => {
    const wikiPath = `${WIKI_FOLDER_PATH}/${config.outputFilename}`;
    const existing = existingMap.get(wikiPath);
    if (existing && existing.wc >= MIN_WORDS_PER_DOCUMENT) {
      return { config, status: 'skip', existingContent: existing.content, existingWordCount: existing.wc };
    }

    // Per-specialist self-check: heb ik überhaupt genoeg bruikbare bron-data?
    const dataCheck = hasEnoughSourceData(config, sourceDocMap, scrapeAssets);
    if (!dataCheck.enough) {
      return {
        config,
        status: 'insufficient-data',
        meaningfulChars: dataCheck.meaningfulChars,
        availableSources: dataCheck.availableSources,
      };
    }

    return { config, status: 'generate' };
  });

  const toSkip = work.filter((w) => w.status === 'skip');
  const toSkipInsufficient = work.filter((w) => w.status === 'insufficient-data');
  const toGenerate = work.filter((w) => w.status === 'generate');

  console.log(
    `[onboarding] ${SPECIALIST_SOURCE_MAP.length} specialists — ` +
    `${toSkip.length} already done, ` +
    `${toSkipInsufficient.length} skipped (insufficient data), ` +
    `${toGenerate.length} to generate`,
  );

  // SSE stream
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: Record<string, unknown>) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch { /* stream closed */ }
      };

      // Ensure folders
      await ensureFolder('/Wiki', 'Wiki', null);
      const wikiFolder = await ensureFolder(WIKI_FOLDER_PATH, 'Company', '/Wiki');
      await ensureFolder('/Onboarding', 'Onboarding', null);
      const analyseFolder = await ensureFolder('/Onboarding/Analyse', 'Analyse', '/Onboarding');

      send({
        type: 'start',
        totalSpecialists: SPECIALIST_SOURCE_MAP.length,
        rounds: getRounds().length,
        existing: toSkip.length,
        insufficientData: toSkipInsufficient.length,
        toGenerate: toGenerate.length,
        mode: model ? 'llm' : 'template',
      });

      // Emit skipped (already done) specialists first (instant, no LLM)
      for (const w of toSkip) {
        send({
          type: 'skipped',
          reason: 'already-done',
          specialistId: w.config.specialistId,
          specialistName: w.config.displayName,
          filename: w.config.outputFilename,
          title: w.config.title,
          wordCount: w.existingWordCount ?? 0,
          round: w.config.round,
        });
        console.log(`[onboarding] ⏭ ${w.config.outputFilename} (${w.config.displayName}): ${w.existingWordCount}w already in DB`);
      }

      // Emit insufficient-data specialists — specialist besluit zelf: geen bruikbare bron, geen doc
      for (const w of toSkipInsufficient) {
        send({
          type: 'skipped',
          reason: 'insufficient-data',
          specialistId: w.config.specialistId,
          specialistName: w.config.displayName,
          filename: w.config.outputFilename,
          title: w.config.title,
          meaningfulChars: w.meaningfulChars ?? 0,
          availableSources: w.availableSources ?? 0,
          round: w.config.round,
          message: `${w.config.displayName} vond onvoldoende bruikbare data op de website (${w.availableSources ?? 0} bruikbare bron${(w.availableSources ?? 0) === 1 ? '' : 'nen'}). Geen document gegenereerd — handmatig aanvullen mogelijk in de kennisbank.`,
        });
        console.log(
          `[onboarding] ⏭ ${w.config.outputFilename} (${w.config.displayName}): ` +
          `insufficient data (${w.availableSources}src / ${w.meaningfulChars}ch)`,
        );
      }

      // Track generated content for context passing between rounds
      const generatedContent = new Map<string, string>();
      // Pre-populate with existing content (so later rounds can use as context)
      for (const w of toSkip) {
        if (w.existingContent) generatedContent.set(w.config.specialistId, w.existingContent);
      }

      let totalWords = toSkip.reduce((sum, w) => sum + (w.existingWordCount ?? 0), 0);
      let generated = 0;
      let failed = 0;

      // Execute rounds sequentially, max 2 parallel within a round
      const rounds = getRounds();
      for (const round of rounds) {
        // Only include specialists that need generation in this round
        const toRunThisRound = round.specialists.filter((s) =>
          toGenerate.find((w) => w.config.specialistId === s.specialistId),
        );
        if (toRunThisRound.length === 0) continue;

        send({
          type: 'round-start',
          round: round.round,
          specialists: toRunThisRound.map((s) => ({
            specialistId: s.specialistId,
            name: s.displayName,
            filename: s.outputFilename,
          })),
        });

        // Chunk into batches of 2 to respect rate limits
        for (let i = 0; i < toRunThisRound.length; i += 2) {
          const batch = toRunThisRound.slice(i, i + 2);

          const results = await Promise.all(batch.map(async (config) => {
            send({
              type: 'generating',
              specialistId: config.specialistId,
              specialistName: config.displayName,
              filename: config.outputFilename,
              title: config.title,
              round: config.round,
            });

            const docStart = Date.now();
            const result = await generateSpecialistDocument({
              config,
              sourceDocMap,
              contextFromPreviousSpecialists: config.contextSpecialists
                .map((id) => ({
                  specialist: SPECIALIST_SOURCE_MAP.find((c) => c.specialistId === id),
                  content: generatedContent.get(id) ?? '',
                }))
                .filter((c) => c.specialist && c.content),
              scrapeAssets,
              companyName,
              model,
            });

            return { config, result, elapsedMs: Date.now() - docStart };
          }));

          // Save + emit results
          for (const { config, result, elapsedMs } of results) {
            const wordCount = countMeaningfulWords(result.content);
            const abstract = extractAbstract(result.content);
            const keywords = `wiki,${config.specialistId},${config.sectionKey}`;

            // Save to Wiki (primary)
            await upsertDocument(`${WIKI_FOLDER_PATH}/${config.outputFilename}`, {
              name: config.outputFilename,
              parentId: wikiFolder.id,
              content: result.content,
              category: 'wiki',
              keywords,
              tags: `wiki,company,${config.specialistId}`,
              abstract,
              wordCount,
            });

            // Save to Analyse (mirror, for history/traceability)
            await upsertDocument(`/Onboarding/Analyse/${config.outputFilename}`, {
              name: config.outputFilename,
              parentId: analyseFolder.id,
              content: result.content,
              category: 'onboarding',
              keywords: `onboarding,analyse,${config.specialistId}`,
              tags: `onboarding,analyse,${config.specialistId}`,
              abstract,
              wordCount,
            });

            generatedContent.set(config.specialistId, result.content);
            totalWords += wordCount;

            if (result.status === 'success' || result.status === 'partial') {
              generated++;
              send({
                type: 'done',
                specialistId: config.specialistId,
                specialistName: config.displayName,
                filename: config.outputFilename,
                title: config.title,
                wordCount,
                round: config.round,
                elapsedMs,
                generationStatus: result.status,
              });
              console.log(`[onboarding] ✓ ${config.outputFilename} (${config.displayName}): ${wordCount}w in ${Math.round(elapsedMs / 1000)}s [${result.status}]`);
            } else {
              failed++;
              send({
                type: 'error',
                specialistId: config.specialistId,
                specialistName: config.displayName,
                filename: config.outputFilename,
                message: result.errorMessage ?? 'Generation failed',
                fallback: 'template',
                wordCount,
                round: config.round,
              });
              console.log(`[onboarding] ✗ ${config.outputFilename} (${config.displayName}): ${result.errorMessage ?? 'failed'} — template fallback saved`);
            }
          }
        }
      }

      const elapsed = Math.round((Date.now() - startTime) / 1000);
      send({
        type: 'complete',
        totalDocs: toSkip.length + generated,
        totalWords,
        generated,
        skipped: toSkip.length,
        skippedInsufficientData: toSkipInsufficient.length,
        failed,
        totalSpecialists: SPECIALIST_SOURCE_MAP.length,
        mode: model ? 'llm-synthesized' : 'template-fallback',
        elapsedSeconds: elapsed,
      });

      console.log(
        `[onboarding] ── Wiki synthesis complete ── ` +
        `${generated} generated, ${toSkip.length} skipped (done), ` +
        `${toSkipInsufficient.length} skipped (no data), ${failed} failed, ` +
        `${totalWords} words, ${elapsed}s`,
      );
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

/* ================================================================
   Specialist Document Generation (per specialist, constrained prompt)
   ================================================================ */

interface GenerationResult {
  status: 'success' | 'partial' | 'failed';
  content: string;
  errorMessage?: string;
}

interface GenerationInput {
  config: SpecialistSourceConfig;
  sourceDocMap: Map<SourceDocumentId, string>;
  contextFromPreviousSpecialists: Array<{ specialist: SpecialistSourceConfig | undefined; content: string }>;
  scrapeAssets: Record<string, unknown>;
  companyName: string;
  model: Awaited<ReturnType<typeof getModelForUser>>['model'] | null;
}

async function generateSpecialistDocument(input: GenerationInput): Promise<GenerationResult> {
  const { config, sourceDocMap, contextFromPreviousSpecialists, scrapeAssets, companyName, model } = input;

  // Build strict prompt with ONLY the allowed source docs
  const prompt = buildConstrainedPrompt({
    config,
    sourceDocMap,
    contextFromPreviousSpecialists,
    scrapeAssets,
    companyName,
  });

  // No LLM available → template fallback
  if (!model) {
    return {
      status: 'failed',
      content: renderTemplateFallback(config, companyName, 'no-llm-available'),
      errorMessage: 'No LLM provider configured',
    };
  }

  // LLM call with timeout + retry
  // Victor heeft een aparte, langere timeout omdat hij synthese uit 7 specialists doet.
  const specialistTimeout = config.specialistId === 'victor'
    ? VICTOR_TIMEOUT_MS
    : PER_SPECIALIST_TIMEOUT_MS;

  for (let attempt = 0; attempt <= PER_SPECIALIST_MAX_RETRIES; attempt++) {
    try {
      const abortController = new AbortController();
      const timeoutId = setTimeout(() => abortController.abort(), specialistTimeout);

      const result = await generateText({
        model,
        system: prompt.system,
        messages: [{ role: 'user', content: prompt.user }],
        maxOutputTokens: config.specialistId === 'victor' ? 12000 : 8000,
        temperature: 0.3,
        abortSignal: abortController.signal,
      });
      clearTimeout(timeoutId);

      const wordCount = countMeaningfulWords(result.text);
      if (wordCount < 200) {
        // Too short — treat as failure, try once more or fallback
        if (attempt < PER_SPECIALIST_MAX_RETRIES) {
          await sleep(PER_SPECIALIST_RETRY_DELAY_MS);
          continue;
        }
        return {
          status: 'failed',
          content: renderTemplateFallback(config, companyName, 'llm-output-too-short'),
          errorMessage: `LLM returned only ${wordCount} words`,
        };
      }

      return {
        status: wordCount >= MIN_WORDS_PER_DOCUMENT ? 'success' : 'partial',
        content: result.text,
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      const isRateLimit = /429|rate.?limit|too.?many/i.test(errMsg);
      const isTimeout = /abort|timeout/i.test(errMsg);
      const isRetriable = isRateLimit || isTimeout || /5\d\d/.test(errMsg);

      console.warn(`[onboarding] ${config.specialistId} attempt ${attempt + 1} failed: ${errMsg.slice(0, 120)}`);

      if (attempt < PER_SPECIALIST_MAX_RETRIES && isRetriable) {
        await sleep(PER_SPECIALIST_RETRY_DELAY_MS);
        continue;
      }

      return {
        status: 'failed',
        content: renderTemplateFallback(config, companyName, errMsg),
        errorMessage: errMsg.slice(0, 200),
      };
    }
  }

  return {
    status: 'failed',
    content: renderTemplateFallback(config, companyName, 'max-retries-exhausted'),
    errorMessage: 'Max retries exhausted',
  };
}

/* ================================================================
   Constrained Prompt Builder
   ================================================================ */

function buildConstrainedPrompt(args: {
  config: SpecialistSourceConfig;
  sourceDocMap: Map<SourceDocumentId, string>;
  contextFromPreviousSpecialists: Array<{ specialist: SpecialistSourceConfig | undefined; content: string }>;
  scrapeAssets: Record<string, unknown>;
  companyName: string;
}): { system: string; user: string } {
  const { config, sourceDocMap, contextFromPreviousSpecialists, scrapeAssets, companyName } = args;

  const template = getSpecialistTemplate(config.specialistId);

  // Build BRON section — only the allowed source docs
  const sourceBlocks: string[] = [];
  for (const sourceId of config.sourceDocIds) {
    const content = sourceDocMap.get(sourceId);
    const def = SOURCE_DOCUMENTS.find((d) => d.id === sourceId);
    if (!def) continue;
    sourceBlocks.push(
      `### Bron: ${def.filename} — ${def.title}\n\n${content || '_Geen content gevonden in deze bron._'}`,
    );
  }

  // Brand assets (only for Lisa)
  if (config.useAssetMetadata && scrapeAssets && Object.keys(scrapeAssets).length > 0) {
    sourceBlocks.push(
      `### Bron: brand-assets.json — Visuele merkdata\n\n\`\`\`json\n${JSON.stringify(scrapeAssets, null, 2).slice(0, 2000)}\n\`\`\``,
    );
  }

  // Context from previous specialists
  const contextBlocks: string[] = [];
  for (const { specialist, content } of contextFromPreviousSpecialists) {
    if (!specialist || !content) continue;
    contextBlocks.push(
      `### ${specialist.displayName} (${specialist.title})\n\n${content.slice(0, 2000)}\n...[ingekort voor context]`,
    );
  }

  const system = [
    `Je bent ${config.displayName}, specialist op het gebied van ${config.title}.`,
    `Je schrijft ÉÉN document: ${config.outputFilename} voor het bedrijf "${companyName}".`,
    '',
    'HARDE REGELS:',
    `- Schrijf ${TARGET_WORDS_PER_DOCUMENT} woorden (min ${MIN_WORDS_PER_DOCUMENT}, max ${MAX_WORDS_PER_DOCUMENT}).`,
    '- Volg onderstaand template EXACT. Alle secties invullen.',
    '- Gebruik ALLEEN informatie uit de bijgeleverde bron-documenten ("### Bron:" blokken).',
    '- Citaten gebruiken: > "exacte zin" — uit [filename.md]',
    '- Als data ontbreekt voor een sectie, schrijf letterlijk: "Niet vermeld op de website. Deze informatie moet handmatig worden aangevuld."',
    '- NOOIT verzinnen: geen feiten, getallen, namen, cases, of producten die niet in de bronnen staan.',
    '- NOOIT algemene industrie-kennis gebruiken. Alleen wat in de bronnen staat.',
    '- Schrijf in B1 Nederlands: professioneel maar toegankelijk.',
    '- Schrijf in markdown formaat.',
    '',
    'TEMPLATE (volg exact deze sectie-structuur):',
    '',
    template,
  ].join('\n');

  const userMessageSections: string[] = [
    `Genereer het "${config.title}" document voor "${companyName}".`,
    '',
    '## JOUW BRONNEN (je mag ALLEEN deze gebruiken)',
    '',
    sourceBlocks.join('\n\n---\n\n'),
  ];

  if (contextBlocks.length > 0) {
    userMessageSections.push(
      '',
      '## CONTEXT VAN ANDERE SPECIALISTS (referentie, niet dupliceren)',
      '',
      contextBlocks.join('\n\n---\n\n'),
    );
  }

  userMessageSections.push(
    '',
    '## JOUW OUTPUT',
    '',
    'Schrijf nu het complete document. Volg het template exact. Gebruik citaten uit de bronnen waar relevant.',
  );

  return { system, user: userMessageSections.join('\n') };
}

/* ================================================================
   Template Fallback (when LLM fails)
   ================================================================ */

/**
 * Structured handover document — geschreven wanneer de LLM faalt of uitvalt.
 *
 * Géén template-dump meer (die was onbruikbaar voor de gebruiker). In plaats
 * daarvan: per specialist een gerichte set concrete vragen die de gebruiker
 * zelf kan beantwoorden in de kennisbank-editor. Dit is productieve overdracht,
 * niet een foutbericht.
 */
function renderTemplateFallback(
  config: SpecialistSourceConfig,
  companyName: string,
  reason: string,
): string {
  const questions = SPECIALIST_HANDOVER_QUESTIONS[config.specialistId] ?? [];
  const friendlyReason = explainReason(reason);

  const lines: string[] = [
    `# ${config.title}: ${companyName}`,
    '',
    `> 💬 **${config.displayName} kon dit document niet automatisch schrijven.**`,
    `> ${friendlyReason}`,
    `>`,
    `> Je kunt dit zelf aanvullen door onderstaande vragen te beantwoorden.`,
    `> Later kan het AI team er alsnog mee aan de slag zodra er content staat.`,
    '',
    '---',
    '',
    `## Wat ${config.displayName} graag van je wil weten`,
    '',
  ];

  for (const group of questions) {
    lines.push(`### ${group.heading}`);
    lines.push('');
    for (const q of group.questions) {
      lines.push(`- ${q}`);
    }
    lines.push('');
    lines.push('**Antwoord:**');
    lines.push('');
    lines.push('_Schrijf hier je antwoord. Verwijder deze regel als je klaar bent._');
    lines.push('');
  }

  lines.push('---');
  lines.push('');
  lines.push(`_Gegenereerd door ${config.displayName} (${config.title}) op basis van een handover-template. Reden: ${reason}._`);

  return lines.join('\n');
}

function explainReason(reason: string): string {
  if (reason === 'no-llm-available') {
    return 'Er is geen AI-model geconfigureerd voor je werkruimte. Voeg er één toe bij Provider-instellingen.';
  }
  if (reason.startsWith('llm-output-too-short')) {
    return 'De AI kon niet genoeg concrete informatie uit je website halen om dit document te schrijven.';
  }
  if (/429|rate.?limit/i.test(reason)) {
    return 'De AI-provider had een tijdelijke limiet bereikt. Je kunt later op deze stap terugkomen.';
  }
  if (/5\d\d|timeout|abort/i.test(reason)) {
    return 'De AI-provider reageerde niet op tijd. Je kunt later op deze stap terugkomen.';
  }
  if (reason === 'max-retries-exhausted') {
    return 'De AI heeft het meerdere keren geprobeerd maar kon het document niet afmaken.';
  }
  return 'Er is een technisch probleem geweest tijdens het schrijven.';
}

/**
 * Per-specialist concrete handover-vragen. Deze worden alleen getoond in de
 * fallback UI wanneer de LLM faalt. Elke vraag is specifiek genoeg dat de
 * gebruiker in 2-3 zinnen kan antwoorden.
 */
const SPECIALIST_HANDOVER_QUESTIONS: Record<string, Array<{ heading: string; questions: string[] }>> = {
  alex: [
    {
      heading: 'Jouw bedrijf in het kort',
      questions: [
        'Wat doet jouw bedrijf precies? Omschrijf de kernactiviteit in 2-3 zinnen.',
        'Voor wie is jouw bedrijf? (sector, bedrijfsgrootte, rol van de beslisser)',
        'Wat is het eindresultaat dat klanten bij jou kopen?',
      ],
    },
    {
      heading: 'Missie, visie, waarden',
      questions: [
        'Waarom bestaat jouw bedrijf — wat is de missie achter het werk?',
        'Welke drie waarden zijn niet onderhandelbaar in hoe jullie werken?',
      ],
    },
    {
      heading: 'Team & organisatie',
      questions: [
        'Wie zijn de sleutelfiguren en wat doen ze? (naam, rol, relevante ervaring)',
        'Hoe groot is het team en hoe is het gestructureerd?',
      ],
    },
    {
      heading: 'Positionering & onderscheid',
      questions: [
        'Wat maakt jullie anders dan drie concrete concurrenten?',
        'Welke prijscategorie hanteren jullie (budget / mid-market / premium) en waarom?',
      ],
    },
  ],
  lisa: [
    {
      heading: 'Merk-essentie',
      questions: [
        'Welk gevoel willen jullie oproepen bij een eerste bezoeker op de website?',
        'Welke drie woorden vatten jullie merk het beste samen?',
      ],
    },
    {
      heading: 'Tone of voice',
      questions: [
        'Schrijven jullie formeel of informeel? (je vs u, vakjargon vs B1)',
        'Plak hieronder 1-2 zinnen uit jullie content die voelen als "dit is ons" — waarom voelen die goed?',
      ],
    },
    {
      heading: 'Merk-archetype (Mark & Pearson)',
      questions: [
        'Welk archetype past het beste: Held, Ontdekker, Magiër, Rebel, Verzorger, Schepper, Onschuldige, Wijze, Nar, Heerser, Gewone Man, of Minnaar? Leg kort uit waarom.',
      ],
    },
    {
      heading: 'Visuele identiteit',
      questions: [
        'Wat is jullie primaire kleur (hex-code)?',
        'Welke lettertypes gebruiken jullie voor koppen en body-tekst?',
        'Wat staat er op jullie logo — alleen tekst, een symbool, of beide?',
      ],
    },
    {
      heading: 'Communicatie-regels',
      questions: [
        'Drie woorden of uitdrukkingen die nooit gebruikt mogen worden in klantcommunicatie.',
        'Drie typerende uitdrukkingen die wél bij jullie merk horen.',
      ],
    },
  ],
  sanne: [
    {
      heading: 'Ideale klant (ICP)',
      questions: [
        'Wie is de ideale klant? (branche, omvang, rol van beslisser, locatie)',
        'Wat is de belangrijkste pijn die ze hebben voordat ze bij jullie komen?',
        'Welke trigger zet ze aan om oplossingen te zoeken zoals die van jullie?',
      ],
    },
    {
      heading: 'Marktsegmenten',
      questions: [
        'Noem 2-3 segmenten/niches die jullie bedienen en geef per segment een voorbeeld-klant.',
      ],
    },
    {
      heading: 'Groeikanalen',
      questions: [
        'Welk kanaal levert nu de meeste nieuwe klanten? (SEO, ads, referrals, outbound, events, partnerships)',
        'Welk kanaal zou je graag willen uitbouwen?',
      ],
    },
    {
      heading: 'Bewijs & testimonials',
      questions: [
        'Noem 1-3 klanten die het verhaal van jullie waarde goed vertellen (naam + case).',
      ],
    },
  ],
  sophie: [
    {
      heading: 'Top 5 klantvragen',
      questions: [
        'Wat zijn de 5 vragen die jullie het meest krijgen vóór aankoop?',
        'Wat zijn de 3 vragen die jullie het meest krijgen ná aankoop?',
      ],
    },
    {
      heading: 'Bezwaren',
      questions: [
        'Welke drie bezwaren hoor je het meest tijdens sales-gesprekken?',
        'Hoe weerleg je die nu meestal?',
      ],
    },
    {
      heading: 'Klantreis',
      questions: [
        'Wat zijn de stappen van eerste contact tot actieve klant? (schets in 5-7 stappen)',
        'Waar zit momenteel de grootste frictie in die reis?',
      ],
    },
    {
      heading: 'Succesverhalen',
      questions: [
        'Noem 2 cases waar een klant achteraf zei: "dit heeft ons écht geholpen". Wat maakte het succes?',
      ],
    },
  ],
  tom: [
    {
      heading: 'Kernaanbod',
      questions: [
        'Wat is het hoofdproduct of de hoofddienst? Beschrijf wat de klant precies krijgt.',
        'Hoe is het aanbod opgebouwd (pakketten, modules, tiers)?',
      ],
    },
    {
      heading: 'Prijsmodel',
      questions: [
        'Welke prijsmodellen hanteer je (eenmalig, abonnement, uurtje-factuurtje, projectprijs)?',
        'Wat is het instap-niveau en wat de enterprise-prijs?',
      ],
    },
    {
      heading: 'Use cases',
      questions: [
        'Noem 3 concrete use-cases met voor welke klant elk bedoeld is.',
      ],
    },
    {
      heading: 'Differentiators',
      questions: [
        'Wat kunnen jullie wat concurrenten niet kunnen (concrete features of outcomes)?',
        'Wat doen concurrenten beter dan jullie?',
      ],
    },
  ],
  max: [
    {
      heading: 'Value pitch',
      questions: [
        'Wat is de kernpitch in 3 zinnen? (probleem — oplossing — resultaat)',
      ],
    },
    {
      heading: 'Sales cyclus',
      questions: [
        'Hoe lang duurt een gemiddelde deal van eerste contact tot handtekening?',
        'Wie zijn de typische stakeholders die meebeslissen?',
      ],
    },
    {
      heading: 'Pipeline stages',
      questions: [
        'Noem de 5-7 stages van jullie huidige sales pipeline.',
        'Bij welke stage zit nu de grootste dropout?',
      ],
    },
    {
      heading: 'Ideale leadcriteria',
      questions: [
        'Wanneer is een lead voor jullie "gekwalificeerd"? Geef 3-5 concrete criteria.',
      ],
    },
    {
      heading: 'Prijsbezwaren',
      questions: [
        'Wat zijn de top-3 prijsbezwaren die je krijgt en hoe weerleg je ze?',
      ],
    },
  ],
  mark: [
    {
      heading: 'Delivery model',
      questions: [
        'Hoe leveren jullie de dienst/het product? (project, abonnement, SaaS, product + service)',
        'Wie is binnen het team verantwoordelijk voor de delivery?',
      ],
    },
    {
      heading: 'Workflows & methodieken',
      questions: [
        'Welke werkwijze of methodiek hanteren jullie? (Scrum, waterval, eigen proces)',
        'Welke 5 stappen doorloopt een klant typisch bij delivery?',
      ],
    },
    {
      heading: 'Kwaliteit & controles',
      questions: [
        'Welke certificaten, keurmerken of audits hebben jullie?',
        'Hoe borgen jullie de kwaliteit van de oplevering?',
      ],
    },
    {
      heading: 'Bottlenecks',
      questions: [
        'Waar zit de grootste operationele rem als jullie zouden verdubbelen in omvang?',
        'Welk proces schreeuwt nu het hardst om automatisering?',
      ],
    },
  ],
  victor: [
    {
      heading: 'Business snapshot',
      questions: [
        'Wat zijn jullie omzet en groeipercentage van het afgelopen jaar?',
        'Hoeveel actieve klanten hebben jullie momenteel?',
      ],
    },
    {
      heading: 'North Star',
      questions: [
        'Welke ene metric vat jullie succes het beste samen?',
        'Hoe staat die metric er vandaag voor en wat is het doel over 12 maanden?',
      ],
    },
    {
      heading: 'Kritieke KPI\'s',
      questions: [
        'Noem 5-7 KPI\'s waarop jullie besturen (new MRR, churn, CAC, LTV, etc.)',
      ],
    },
    {
      heading: '30-60-90 dag plan',
      questions: [
        'Welke drie acties staan binnen 30 dagen op de agenda?',
        'Welke drie binnen 60 dagen?',
        'Welke drie binnen 90 dagen?',
      ],
    },
    {
      heading: 'Red flags',
      questions: [
        'Wat baart jou op dit moment het meest zorgen in het bedrijf?',
      ],
    },
  ],
};

/* ================================================================
   Helpers
   ================================================================ */

/**
 * Telt "meaningful" woorden door markdown-noise te strippen:
 * code blocks, heading markers, bullet markers, table delimiters, frontmatter,
 * blockquote markers, italics/bold delimiters. Voorkomt dat een doc met veel
 * `####` of `| col |` als "lang" doorgaat terwijl de effectieve prose kort is.
 */
function countMeaningfulWords(text: string): number {
  return text
    .replace(/```[\s\S]*?```/g, '')          // strip fenced code blocks
    .replace(/^---$/gm, '')                   // strip frontmatter / hr separators
    .replace(/^#+\s*/gm, '')                  // strip heading markers (## ### etc)
    .replace(/^[-*+]\s+/gm, '')               // strip bullet markers (- * +)
    .replace(/^\d+\.\s+/gm, '')               // strip numbered list markers (1. 2.)
    .replace(/^\|.*?\|$/gm, '')               // strip table rows
    .replace(/^>\s*/gm, '')                   // strip blockquote markers
    .replace(/\*\*([^*]+)\*\*/g, '$1')        // keep bold content, strip delimiters
    .replace(/\*([^*]+)\*/g, '$1')            // keep italic content
    .replace(/`([^`]+)`/g, '$1')              // keep inline code content
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')  // keep link text, strip URL
    .split(/\s+/)
    .filter((w) => w.length > 0)
    .length;
}

/** Backwards-compat: gebruikt door abstract extraction (niet door word-count gates) */
function countWords(text: string): number {
  return countMeaningfulWords(text);
}

function extractAbstract(content: string): string {
  const firstPara = content
    .split('\n')
    .find((line) =>
      line.trim() &&
      !line.startsWith('#') &&
      !line.startsWith('---') &&
      !line.startsWith('|') &&
      !line.startsWith('>') &&
      !line.startsWith('_')
    );
  return (firstPara?.trim() ?? '').slice(0, 200);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function upsertDocument(
  path: string,
  data: {
    name: string; parentId: string; content: string; category: string;
    keywords: string; tags: string; abstract: string; wordCount: number;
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

async function ensureFolder(path: string, name: string, parentPath: string | null) {
  const existing = await prisma.knowledgeFile.findFirst({ where: { path, type: 'FOLDER' } });
  if (existing) return existing;

  let parentId: string | null = null;
  if (parentPath) {
    const parent = await prisma.knowledgeFile.findFirst({ where: { path: parentPath, type: 'FOLDER' } });
    if (parent) parentId = parent.id;
    else {
      const p = await prisma.knowledgeFile.create({
        data: {
          name: parentPath.split('/').pop() || parentPath,
          path: parentPath, type: 'FOLDER', language: 'nl', keywords: '', tags: '',
        },
      });
      parentId = p.id;
    }
  }

  return prisma.knowledgeFile.create({
    data: { name, path, type: 'FOLDER', parentId, language: 'nl', keywords: '', tags: '' },
  });
}
