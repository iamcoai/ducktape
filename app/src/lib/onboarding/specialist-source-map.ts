/**
 * Specialist Source Map — HARDCODED specialist → source document allowlist.
 *
 * This is the INPUT CONTRACT for the analysis generation phase. Each specialist
 * has a fixed list of source documents they may read (from the 12 fixed source
 * docs produced by source-document-mapper.ts) and a round number that controls
 * parallelism / dependency ordering.
 *
 * Rules are intentionally rigid to prevent AI "creativity" during the flow:
 * - Same input → same specialist assignments, every time
 * - No dynamic routing, no runtime decisions
 * - Each round's specialists run in parallel (max 2 concurrent)
 * - Specialists in later rounds receive earlier rounds as context
 */

import type { SourceDocumentId } from './source-document-mapper';

/* ================================================================
   Specialist Configuration
   ================================================================ */

export type SpecialistId =
  | 'alex'     // Bedrijfsprofiel
  | 'lisa'     // Brand Identity
  | 'sanne'    // Doelgroep & Groei
  | 'sophie'   // Klanten & Customer Success
  | 'max'      // Sales & Pipeline
  | 'tom'      // Aanbod & Product
  | 'mark'     // Operations
  | 'victor';  // Groei & Bottlenecks

export interface SpecialistSourceConfig {
  specialistId: SpecialistId;
  displayName: string;
  sectionKey: string;             // matches seed-documents / CI section keys
  outputFilename: string;         // wiki doc filename
  title: string;                  // human title
  sourceDocIds: SourceDocumentId[];  // which source docs to read (hardcoded)
  contextSpecialists: SpecialistId[]; // previous specialists whose output is context
  round: 1 | 2 | 3 | 4 | 5;       // scheduling round (round n requires round n-1 done)
  useAssetMetadata: boolean;      // Lisa needs brand colors/fonts/logo
}

export const SPECIALIST_SOURCE_MAP: SpecialistSourceConfig[] = [
  // ── Round 1 — Foundation ──
  {
    specialistId: 'alex',
    displayName: 'Alex',
    sectionKey: 'identity',
    outputFilename: 'bedrijfsprofiel.md',
    title: 'Bedrijfsprofiel',
    sourceDocIds: ['01-bedrijf-profiel', '02-bedrijf-over-ons', '03-bedrijf-team'],
    contextSpecialists: [],
    round: 1,
    useAssetMetadata: false,
  },

  // ── Round 2 — Identity + Audience ──
  {
    specialistId: 'lisa',
    displayName: 'Lisa',
    sectionKey: 'brand',
    outputFilename: 'brand-identity.md',
    title: 'Brand Identity & Communicatie',
    sourceDocIds: ['01-bedrijf-profiel', '02-bedrijf-over-ons'],
    contextSpecialists: ['alex'],
    round: 2,
    useAssetMetadata: true,
  },
  {
    specialistId: 'sanne',
    displayName: 'Sanne',
    sectionKey: 'customers',
    outputFilename: 'doelgroep-groei.md',
    title: 'Doelgroep, Marketing & Groei',
    sourceDocIds: ['01-bedrijf-profiel', '04-aanbod-diensten', '09-klant-reviews'],
    contextSpecialists: ['alex'],
    round: 2,
    useAssetMetadata: false,
  },

  // ── Round 3 — Customer + Product ──
  {
    specialistId: 'sophie',
    displayName: 'Sophie',
    sectionKey: 'customerSuccess',
    outputFilename: 'klantinzicht.md',
    title: 'Klanten & Customer Success',
    sourceDocIds: ['07-klant-faq', '09-klant-reviews', '08-klant-contact'],
    contextSpecialists: ['alex', 'sanne'],
    round: 3,
    useAssetMetadata: false,
  },
  {
    specialistId: 'tom',
    displayName: 'Tom',
    sectionKey: 'product',
    outputFilename: 'product-analyse.md',
    title: 'Aanbod & Product Analyse',
    sourceDocIds: ['04-aanbod-diensten', '06-aanbod-cases', '05-aanbod-prijzen'],
    contextSpecialists: ['alex'],
    round: 3,
    useAssetMetadata: false,
  },

  // ── Round 4 — Sales + Operations ──
  {
    specialistId: 'max',
    displayName: 'Max',
    sectionKey: 'sales',
    outputFilename: 'sales-playbook.md',
    title: 'Sales & Pipeline',
    sourceDocIds: ['04-aanbod-diensten', '05-aanbod-prijzen', '08-klant-contact'],
    contextSpecialists: ['sophie', 'sanne'],
    round: 4,
    useAssetMetadata: false,
  },
  {
    specialistId: 'mark',
    displayName: 'Mark',
    sectionKey: 'operations',
    outputFilename: 'operations-handboek.md',
    title: 'Operations & Delivery',
    sourceDocIds: ['02-bedrijf-over-ons', '06-aanbod-cases', '10-content-blog'],
    contextSpecialists: ['tom', 'max'],
    round: 4,
    useAssetMetadata: false,
  },

  // ── Round 5 — Synthesis ──
  {
    specialistId: 'victor',
    displayName: 'Victor',
    sectionKey: 'growth',
    outputFilename: 'groei-dashboard.md',
    title: 'Groei, KPI\'s & Bottlenecks',
    sourceDocIds: [],  // Victor synthesizes only from other specialists
    contextSpecialists: ['alex', 'lisa', 'sanne', 'sophie', 'tom', 'max', 'mark'],
    round: 5,
    useAssetMetadata: false,
  },
];

/* ================================================================
   Round Scheduling
   ================================================================ */

export const MAX_PARALLEL_PER_ROUND = 2; // rate limit safety

export interface Round {
  round: number;
  specialists: SpecialistSourceConfig[];
}

export function getRounds(): Round[] {
  const byRound = new Map<number, SpecialistSourceConfig[]>();
  for (const config of SPECIALIST_SOURCE_MAP) {
    const arr = byRound.get(config.round) ?? [];
    arr.push(config);
    byRound.set(config.round, arr);
  }
  const rounds: Round[] = [];
  const sortedKeys = [...byRound.keys()].sort((a, b) => a - b);
  for (const roundNum of sortedKeys) {
    rounds.push({ round: roundNum, specialists: byRound.get(roundNum) ?? [] });
  }
  return rounds;
}

export function getSpecialistConfig(id: SpecialistId): SpecialistSourceConfig | undefined {
  return SPECIALIST_SOURCE_MAP.find((c) => c.specialistId === id);
}

export function getSpecialistBySection(sectionKey: string): SpecialistSourceConfig | undefined {
  return SPECIALIST_SOURCE_MAP.find((c) => c.sectionKey === sectionKey);
}

/* ================================================================
   Timeouts (hardcoded — never let the flow block)
   ================================================================ */

export const PER_SPECIALIST_TIMEOUT_MS = 120_000;  // 120s per LLM call (default voor round 1-4)
/** Victor synthetiseert 7 specialist-outputs + 12k maxOutputTokens — moet langer mogen duren. */
export const VICTOR_TIMEOUT_MS = 240_000;           // 4 min voor round 5 synthese
export const PER_SPECIALIST_RETRY_DELAY_MS = 15_000; // 15s backoff on 429/5xx
export const PER_SPECIALIST_MAX_RETRIES = 1;         // 1 retry max
export const OVERALL_PHASE_TIMEOUT_MS = 900_000;     // 15 min hard cap for entire wiki synthesis

/* ================================================================
   Document length requirements
   ================================================================ */

export const MIN_WORDS_PER_DOCUMENT = 800;   // below this → regenerate on re-run
export const TARGET_WORDS_PER_DOCUMENT = 1200; // prompt target
export const MAX_WORDS_PER_DOCUMENT = 1800;  // prompt upper bound
