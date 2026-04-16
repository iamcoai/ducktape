# Onboarding Flow Architectuur (V2 — Deterministic Pipeline)

## Route
`/setup` — één route, full-page, 5-phase state machine.

## De 5 fases (deterministisch, hardcoded timeouts)

```
FASE 1 — SETUP (user-paced)
├── Stap 1: Account aanmaken (POST /api/auth/setup)
├── Stap 2: AI Provider koppelen
└── Stap 3: Website URL invoeren

FASE 2 — KENNISMAKING (~25s)
├── Stap 4: Kies Co-CEO (Alex of Linn)
└── Stap 5: Team reveal animatie

FASE 3 — BEDRIJF ONTDEKKEN (≤180s hard cap)
├── Stap 6a: Scrape (Playwright met hardcoded caps)
└── Stap 6b: Review read-only dashboard (NO per-specialist forms)
    └── auto-trigger POST /api/onboarding/seed-sources

FASE 4 — TEAM KEUZE (~10s)
└── Stap 7: AI team samenstellen

FASE 5 — WORKSPACE OPBOUW (≤600s hard cap voor wiki)
├── Stap 8: Workspace generatie (SSE)
├── Stap 9: Wiki synthesis (SSE, 5 rounds, 8 docs)
└── Stap 10: Eerste actie CTA
```

## Component Tree

```
app/src/app/setup/
├── page.tsx                         → 5-phase state machine router
├── SetupProgress.tsx                → Top phase bar (5 steps: Setup/Team/Scrape/Team keuze/Workspace)
├── phase1/
│   ├── StepAccount.tsx             → Account form
│   ├── StepProvider.tsx            → Provider grid
│   └── StepUrl.tsx                 → URL input
├── phase2/
│   └── StepOnboard.tsx             → ChoosePhase + RevealPhase (cinematic)
├── phase3/
│   ├── StepScrape.tsx              → Polling crawl API + activity log (with startedRef guard)
│   └── ReviewStep.tsx              → Read-only review of 12 source docs + assets (NEW V2)
└── phase5/
    ├── StepTeamSelect.tsx          → Agent toggle grid
    ├── StepGenerate.tsx            → Workspace + Wiki SSE with status verify + retry
    └── StepFirstAction.tsx         → 4 CTA cards
```

## Kern library modules (V2)

```
app/src/lib/onboarding/
├── source-document-mapper.ts       → Deterministic CrawledPage[] → 12 fixed docs
├── specialist-source-map.ts        → Hardcoded specialist → source IDs + rounds
└── specialist-templates-v2.ts      → Fixed markdown templates per specialist

app/src/lib/crawl/
├── crawler.ts                      → Playwright + hardcoded caps (MAX 60 pages, 180s)
└── categorizer.ts                  → Regex-based URL → category (no AI)
```

## API Routes

| Route | Method | Doel |
|---|---|---|
| `/api/auth/setup` | POST | Account aanmaken |
| `/api/auth/provider/apikey` | POST | API key opslaan |
| `/api/admin/branding` | POST | Co-CEO keuze opslaan |
| `/api/admin/crawl` | POST | Start crawl (returnt crawlId) |
| `/api/admin/crawl?id=X&after=N` | GET | Poll crawl events |
| `/api/onboarding/intelligence` | POST | scrapeData opslaan in CI |
| `/api/onboarding/seed-sources` | **POST** | 12 vaste source docs schrijven (NEW V2) |
| `/api/onboarding/seed-sources` | GET | Return huidige source docs in DB (NEW V2) |
| `/api/onboarding/generate` | POST | Workspace genereren (SSE) |
| `/api/onboarding/seed-documents` | POST | Wiki synthesis 5 rounds (SSE, new shape) |
| `/api/onboarding/seed-documents/status` | **GET** | Check hoeveel wiki docs ≥800w zijn (NEW V2) |
| `/api/onboarding/complete` | POST | User.onboardingCompleted = true |

## De 12 Vaste Source Documents

Altijd exact deze 12, regardless van website. Lege categorieën = placeholder doc.

```
/Kennisbank/Website/
├── 01-bedrijf-profiel.md       ← category Company (homepage)
├── 02-bedrijf-over-ons.md      ← category About (zonder /team in URL)
├── 03-bedrijf-team.md          ← category About met /team|/people in URL
├── 04-aanbod-diensten.md       ← category Services
├── 05-aanbod-prijzen.md        ← category Pricing
├── 06-aanbod-cases.md          ← category Portfolio (zonder testimonial in title/URL)
├── 07-klant-faq.md             ← category FAQ
├── 08-klant-contact.md         ← category Contact
├── 09-klant-reviews.md         ← category Portfolio met testimonial/review/case-study
├── 10-content-blog.md          ← category Blog (10 meest recente)
├── 11-legal-documenten.md      ← category Legal
└── 12-overig-pagina.md         ← category Other
```

## Specialist → Source Mapping (HARDCODED)

Uit `app/src/lib/onboarding/specialist-source-map.ts`:

| Round | Specialist | Section | Sources | Context |
|---|---|---|---|---|
| 1 | Alex | identity | 01, 02, 03 | — |
| 2 | Lisa | brand | 01, 02 + assets | Alex |
| 2 | Sanne | customers | 01, 04, 09 | Alex |
| 3 | Sophie | customerSuccess | 07, 09, 08 | Alex, Sanne |
| 3 | Tom | product | 04, 06, 05 | Alex |
| 4 | Max | sales | 04, 05, 08 | Sophie, Sanne |
| 4 | Mark | operations | 02, 06, 10 | Tom, Max |
| 5 | Victor | growth | — (synthese) | alle 7 vorige |

**Parallelle execution**: max 2 per batch. Rounds lopen sequentieel (round n wacht op round n-1).

## Hardcoded Caps (nooit overschreden)

Uit `app/src/lib/crawl/crawler.ts`:
```
MAX_CRAWL_TIME         = 180s (3 min)
MAX_TOTAL_PAGES        = 60
PER_PAGE_TIMEOUT       = 15s
CONCURRENCY            = 3 parallel
MAX_CONSECUTIVE_FAILURES = 10 (circuit breaker)
MIN_PAGES_FOR_SUCCESS  = 3

perCategoryMax:
  Company:   1
  About:     6
  Services:  15
  Pricing:   3
  Blog:      10    (sorted by URL descending — newest win)
  FAQ:       3
  Portfolio: 10
  Contact:   2
  Legal:     3
  Other:     7
```

Uit `app/src/lib/onboarding/specialist-source-map.ts`:
```
PER_SPECIALIST_TIMEOUT_MS    = 90_000  (90s per LLM call)
PER_SPECIALIST_RETRY_DELAY_MS = 30_000 (30s on 429/5xx)
PER_SPECIALIST_MAX_RETRIES   = 1       (1 retry dan fallback)
OVERALL_PHASE_TIMEOUT_MS     = 600_000 (10 min hard cap)
MAX_PARALLEL_PER_ROUND       = 2

MIN_WORDS_PER_DOCUMENT       = 800   (regenerate threshold)
TARGET_WORDS_PER_DOCUMENT    = 1200
MAX_WORDS_PER_DOCUMENT       = 1800
```

## SSE Event Types

### Crawl Events (POST /api/admin/crawl polling GET)
```typescript
type CrawlEvent =
  | { type: 'phase'; phase: 'discovery'; progress: number; totalUrls?: number }
  | { type: 'page-start'; url: string; index: number; total: number }
  | { type: 'page-done'; url: string; title: string; category: PageCategory; index: number; total: number }
  | { type: 'page-error'; url: string; error: string; index: number; total: number }
  | { type: 'phase'; phase: 'analysis'; progress: number; branding?: BrandingData }
  | { type: 'phase'; phase: 'structuring'; progress: number }
  | { type: 'complete'; pages: CrawledPage[]; branding: BrandingData }
  | { type: 'error'; message: string };
```

### Seed Documents Events (POST /api/onboarding/seed-documents)
```typescript
| Event | Shape |
|---|---|
| start | { totalSpecialists, rounds, existing, toGenerate, mode } |
| round-start | { round, specialists: Array<{specialistId, name, filename}> } |
| skipped | { specialistId, specialistName, filename, title, wordCount, round } |
| generating | { specialistId, specialistName, filename, title, round } |
| done | { specialistId, specialistName, filename, title, wordCount, round, elapsedMs, generationStatus } |
| error | { specialistId, specialistName, filename, message, fallback, wordCount, round } |
| complete | { totalDocs, totalWords, generated, skipped, failed, mode, elapsedSeconds } |
```
