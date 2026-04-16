# 01 — Runtime Architecture: hoe de onboarding pipeline werkt

**Stand**: V2 deterministische pipeline (gecommit 2026-04-14), V2.1 plan open.
**Doel**: exact vastleggen welke code op welk moment draait, welke data waar heen gaat, en **welke bytes Claude uiteindelijk ziet** in het systeembericht en het user-bericht per specialist.

---

## 1. End-to-end flow (hoog niveau)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  /setup UI (5 phases)                                                        │
│                                                                              │
│  Phase 1: Account + Provider + URL                                           │
│  Phase 2: Co-founder keuze (alex | linn)                                     │
│  Phase 3a: StepScrape  → POST /api/admin/crawl (SSE start)                  │
│                         → GET  /api/admin/crawl (polling events)            │
│  Phase 3b: ReviewStep  → POST /api/onboarding/seed-sources                  │
│  Phase 4:  Team keuze  → persist in BrandConfig.selectedCoFounder etc.      │
│  Phase 5a: StepGenerate (workspace generator)                                │
│                        → POST /api/onboarding/generate                      │
│  Phase 5b: StepGenerate wiki synthesis                                       │
│                        → POST /api/onboarding/seed-documents (SSE)          │
│  Phase 5c: First action cards                                                │
└──────────────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  Prisma / SQLite                                                             │
│  • User.onboardingCompleted                                                  │
│  • CompanyIntelligence.scrapeData (CrawledPage[] JSON)                       │
│  • CompanyIntelligence.scrapeAssets (branding+contentBlocks+downloads JSON)  │
│  • BrandConfig.{companyName, websiteUrl, branch, selectedCoFounder, ...}    │
│  • KnowledgeFile[]: /Kennisbank/Website/*.md (12 source docs)               │
│  • KnowledgeFile[]: /Wiki/Company/*.md (8 specialist synthesis docs)        │
│  • KnowledgeFile[]: /Onboarding/Analyse/*.md (mirror van wiki)              │
│  • KnowledgeFile[]: /Onboarding/Website Assets/* (logo/hero/og binary)      │
└──────────────────────────────────────────────────────────────────────────────┘
```

Elke blok hieronder beschrijft één stap met `file:line` verwijzingen.

---

## 2. Phase 3a — Scrape

### 2.1 Entry

- UI-component: `app/src/app/setup/phase3/StepScrape.tsx`.
- API: `POST /api/admin/crawl` (start) — niet in leeslijst maar aangeroepen vanuit `StepScrape`; de gebruikte runner is `runCrawl()` in `app/src/lib/crawl/crawler.ts:54`.

### 2.2 Crawler binnenkant

`app/src/lib/crawl/crawler.ts`:

| Locatie | Gedrag |
|---|---|
| `PAGE_TIMEOUT = 15_000` (r27) | per-page hard-cap (Playwright `waitUntil: 'domcontentloaded'`) |
| `CONCURRENCY = 3` (r28) | parallel pages per batch |
| `MAX_CRAWL_TIME = 3 * 60 * 1000` (r29) | 180s total cap |
| `MAX_TOTAL_PAGES = 60` (r30) | hard cap regardless of sitemap size |
| `MAX_CONSECUTIVE_FAILURES = 10` (r31) | circuit breaker |
| `PER_CATEGORY_MAX` (r34-45) | Company=1, About=6, Services=15, Pricing=3, Portfolio=10, Blog=10, FAQ=3, Contact=2, Legal=3, Other=7 |

Fases binnen de crawl:

1. **Discovery** (r91-170)
   - `robots.txt` fetch → `parseRobotsTxt` (r94-99)
   - `sitemap.xml` fetch → `parseSitemap` (r103-109)
   - Homepage load via Playwright met `waitUntil: 'networkidle'` (r121)
   - Twee browser-injectable scripts op homepage:
     - `ASSET_DISCOVERY_SCRIPT` → sociale links + contact info + images + colors + fonts (r125)
     - `CONTENT_BLOCKS_SCRIPT` → FAQ / pricing / testimonials DOM-patterns (r134)
   - `downloadDiscoveredAssets()` voor logo/hero/og (r143)
2. **Scraping** (r172-342)
   - BFS met `processUrl()` (r221), concurrency 3
   - Per page: dezelfde 2 scripts draaien weer (r249-265) → per-page `socialLinks` / `contactInfo` / `contentBlocks`
   - Categoriseert via `categorisePage(url, title)` en enforce't `PER_CATEGORY_MAX`
   - Circuit breaker bij 10 opeenvolgende failures (r315-319)
3. **Analysis** (r344-410)
   - `extractBranding()` (r349) → companyName / description / colors / fonts / logo / toneOfVoice
   - `mergeSocialLinks()`, `mergeContactInfo()`, `mergeContentBlocks()` → aggregatie over alle pagina's
   - Promote downloaded logo path naar `branding.logo` (r360-365)
4. **Structuring + complete** (r412-432)
   - Dedup op `normaliseUrl()` (r416-422)
   - SSE `type: 'complete'` met `{pages, branding, contentBlocks, downloadedAssets}` (r425-431)

### 2.3 Wat landt in de DB na de crawl

De crawl output wordt via een route (niet in leeslijst) weggeschreven naar `CompanyIntelligence`:

- `CompanyIntelligence.scrapeData` = JSON van `CrawledPage[]` (incl. `socialLinks`, `contactInfo`, `contentBlocks` per page)
- `CompanyIntelligence.scrapeAssets` = JSON `{branding, contentBlocks, downloadedAssets}`
- `CompanyIntelligence.websiteUrl` = de URL die de user invoerde

**Hypothese (niet bewezen zonder extra grep)**: `BrandConfig` wordt op dit moment nog NIET gesynchroniseerd — pas in `seed-sources`. Zie cocreators-hands-off scorecard: companyName blijft stale tot er iets schrijft. Confirmed dat V2.1 plan dit expliciet fixt in `seed-sources` (zie sectie 3 hieronder).

---

## 3. Phase 3b — Seed sources (12 vaste markdown documenten)

### 3.1 Route

`app/src/app/api/onboarding/seed-sources/route.ts`:

| Stap | Regels | Gedrag |
|---|---|---|
| Auth | r32-35 | `auth()` → 401 als geen session |
| Load CI | r41-64 | `scrapeData` → `CrawledPage[]`; fail met 400 als niet aanwezig |
| Parse assets | r67-84 | `scrapeAssets` → `{branding, contentBlocks, downloadedAssets}` |
| Persist binary assets | r86-93 | `persistDownloadedAssets()` → rows onder `/Onboarding/Website Assets/` |
| **Sync BrandConfig** | r97-101 | `syncBrandConfig()` (r254-285): upsert `companyName`, `websiteUrl`, `logo`, `primaryColor`, `secondaryColor`, `toneOfVoice.slice(0,1000)`, `businessProfile` |
| Map → 12 docs | r104 | `mapPagesToSourceDocuments(pages, {branding, contentBlocks})` |
| Ensure folders | r107-108 | `/Kennisbank` → `/Kennisbank/Website` |
| Upsert per doc | r111-142 | `upsertSourceDocument(path, parentId, doc)` → create/update/unchanged + defensive dedup (r206-216) |

### 3.2 De 12 vaste source documents

Het contract is gedefinieerd in `app/src/lib/onboarding/source-document-mapper.ts`:

| ID | Filename | Route (uit page.category) |
|---|---|---|
| 01 | `01-bedrijf-profiel.md` | `Company` |
| 02 | `02-bedrijf-over-ons.md` | `About` zonder /team URL-pattern |
| 03 | `03-bedrijf-team.md` | `About` met /team URL-pattern (r60, `TEAM_URL_PATTERN`) |
| 04 | `04-aanbod-diensten.md` | `Services` |
| 05 | `05-aanbod-prijzen.md` | `Pricing` |
| 06 | `06-aanbod-cases.md` | `Portfolio` zonder testimonial-keyword |
| 07 | `07-klant-faq.md` | `FAQ` |
| 08 | `08-klant-contact.md` | `Contact` |
| 09 | `09-klant-reviews.md` | `Portfolio` met testimonial/review keyword (r61, `REVIEWS_URL_PATTERN`) |
| 10 | `10-content-blog.md` | `Blog` (gesorteerd op URL descending voor meest recente) |
| 11 | `11-legal-documenten.md` | `Legal` |
| 12 | `12-overig-pagina.md` | `Other` of default |

**Enrichment regels** (`enrichSourceDocument`, r166-203):

- `01-bedrijf-profiel.md` → append `renderCompanyMeta(branding)` (companyName + description + toneOfVoice[:400] + kleuren + logo)
- `08-klant-contact.md` → append `renderContactSection(branding)` (adres + email + telefoon + KvK + BTW + social media)
- `07-klant-faq.md` → append `renderFaqBlocks()` (max 25 FAQ items gedetecteerd op alle pagina's)
- `09-klant-reviews.md` → append `renderTestimonialBlocks()` (max 15 testimonials)
- `05-aanbod-prijzen.md` → append `renderPricingBlocks()` (max 10 pricing blocks)

**Caps per doc** (r104-105):
- `MAX_PAGE_CONTENT_CHARS = 3000` → per-page content wordt afgekapt
- `MAX_PAGES_PER_DOC = 10` → max 10 pages per source doc

**Placeholder als categorie leeg** (r290-315): header + "Deze informatie is niet gevonden op de website tijdens de scrape." Dit is wat specialists later als input krijgen voor lege categorieën.

### 3.3 Wat zit er nu in `/Kennisbank/Website/`

12 `KnowledgeFile`-rijen, `type: 'FILE'`, `category: 'website-source'`, `tags: 'bron,website,onboarding'`, `parentId` = de Website folder.

---

## 4. Phase 5b — Seed documents (8 specialist wiki docs)

Dit is waar de Claude-calls gebeuren en waar de research-vragen leven. Alle `file:line` verwijzingen hieronder zijn uit `app/src/app/api/onboarding/seed-documents/route.ts` tenzij anders vermeld.

### 4.1 Input collectie

1. **Auth + start log** (r48-54): `session.user.id` wordt de `userId` voor provider routing.
2. **Load 12 source docs uit DB** (r57-70):
   ```ts
   const sourceDocsInDb = await prisma.knowledgeFile.findMany({
     where: { path: { startsWith: '/Kennisbank/Website/' }, type: 'FILE' },
     select: { path: true, name: true, content: true },
   });
   // Build Map<SourceDocumentId, string>  (default '' als niet in DB)
   ```
3. **Load CI** (r78-90): `scrapeAssets` JSON (voor Lisa's brand-assets veld).
4. **Load BrandConfig.companyName** (r82-85): dit is de NAAM die in elke prompt terechtkomt. Default "Het bedrijf" als geen BrandConfig.
5. **Resolve LLM model** (r93-100):
   ```ts
   const resolved = await getModelForUser(session.user.id, 'anthropic/claude-sonnet-4-20250514');
   model = resolved.model;
   ```
   — **BELANGRIJK**: de hardcoded model-id is `anthropic/claude-sonnet-4-20250514`. Dit is **Claude Sonnet 4** (mei 2024 release), NIET Sonnet 4.6. Zie sectie 5 en doc 02 voor de model-keuze discussie.

### 4.2 Scheduling

- **Rounds** (`specialist-source-map.ts` r44-142): 5 rounds, met `contextSpecialists` dependencies tussen rounds.
- **Parallel cap**: batches van 2 binnen een round (r198-199 in seed-documents). `MAX_PARALLEL_PER_ROUND = 2`.
- **Idempotent skip**: docs in `/Wiki/Company/` met `wordCount ≥ MIN_WORDS_PER_DOCUMENT (800)` worden geskipped (r113-121). Generated-content van geskipped specialists wordt wel gebruikt als context voor latere rounds (r170-172).
- **Timeouts** (uit `specialist-source-map.ts`):
  - `PER_SPECIALIST_TIMEOUT_MS = 90_000` (r182) → AbortController per specialist
  - `PER_SPECIALIST_MAX_RETRIES = 1` (r184) → 1 retry na rate-limit/5xx/timeout
  - `PER_SPECIALIST_RETRY_DELAY_MS = 30_000` → 30s backoff
  - `OVERALL_PHASE_TIMEOUT_MS = 600_000` (10 min hard cap voor hele phase)

### 4.3 Per-specialist generatie — de exacte Anthropic call

`generateSpecialistDocument()` (r339-420) → `buildConstrainedPrompt()` (r426-509) → `generateText()` (r366-373).

**De call zelf** (r366-373):

```ts
const result = await generateText({
  model,
  system: prompt.system,
  messages: [{ role: 'user', content: prompt.user }],
  maxOutputTokens: 4000,
  temperature: 0.3,
  abortSignal: abortController.signal,
});
```

Parameter analyse (gebaseerd op Vercel AI SDK v6 + `@ai-sdk/anthropic@3`):

| AI SDK param | → Anthropic API param | Waarde | Implicatie |
|---|---|---|---|
| `model` | model | `anthropic/claude-sonnet-4-20250514` | Sonnet 4 (niet 4.6) |
| `system` | `system` (top-level string) | `prompt.system` | ~300-1500 tokens Dutch instructies + template |
| `messages` | `messages` array | 1 user message | `prompt.user` bevat bronnen + context |
| `maxOutputTokens` | `max_tokens` | **4000** | dit is tegelijk min én ceiling voor Claude |
| `temperature` | `temperature` | 0.3 | laag → consistent, weinig variatie |
| `abortSignal` | HTTP abort | 90s AbortController | timeout/cancel via controller |

**Geen caching configuratie**, geen `thinking` param, geen `output_config.effort`, geen `providerOptions.anthropic.cacheControl`, geen `stopSequences`.

### 4.4 System message bytes — `buildConstrainedPrompt.system`

Uit r464-482:

```
Je bent {displayName}, specialist op het gebied van {title}.
Je schrijft ÉÉN document: {outputFilename} voor het bedrijf "{companyName}".

HARDE REGELS:
- Schrijf 1200 woorden (min 800, max 1800).
- Volg onderstaand template EXACT. Alle secties invullen.
- Gebruik ALLEEN informatie uit de bijgeleverde bron-documenten ("### Bron:" blokken).
- Citaten gebruiken: > "exacte zin" — uit [filename.md]
- Als data ontbreekt voor een sectie, schrijf letterlijk: "Niet vermeld op de website. Deze informatie moet handmatig worden aangevuld."
- NOOIT verzinnen: geen feiten, getallen, namen, cases, of producten die niet in de bronnen staan.
- NOOIT algemene industrie-kennis gebruiken. Alleen wat in de bronnen staat.
- Schrijf in B1 Nederlands: professioneel maar toegankelijk.
- Schrijf in markdown formaat.

TEMPLATE (volg exact deze sectie-structuur):

{template uit getSpecialistTemplate(id)}
```

Observaties voor latere rapporten:

- Geen XML-tags (`<source_doc>`, `<template>`, `<rules>`). Alles is plat markdown.
- Geen `<thinking>` sectie, geen prefill, geen few-shot.
- De woordcount-target staat in natuurlijke taal; niet als formele success criterion.
- Grounding is via negative rules ("NOOIT verzinnen") + fallback zinletter ("Niet vermeld op de website...").
- Het template zelf (uit `specialist-templates-v2.ts`) bevat de sectie-headers en korte Dutch beschrijvingen per sectie — geen examples, geen framework-vocabulary.

### 4.5 User message bytes — `buildConstrainedPrompt.user`

Uit r484-506:

```
Genereer het "{title}" document voor "{companyName}".

## JOUW BRONNEN (je mag ALLEEN deze gebruiken)

### Bron: 01-bedrijf-profiel.md — Bedrijf — Profiel

{source doc 01 content — tot 3000 chars per page × tot 10 pages}

---

### Bron: 02-bedrijf-over-ons.md — Bedrijf — Over Ons

{source doc 02 content}

---

...

### Bron: brand-assets.json — Visuele merkdata

```json
{eerste 2000 chars van scrapeAssets}
```

## CONTEXT VAN ANDERE SPECIALISTS (referentie, niet dupliceren)

### Alex (Bedrijfsprofiel)

{eerste 2000 chars van Alex's generated content}
...[ingekort voor context]

---

### Sanne (Doelgroep, Marketing & Groei)

{eerste 2000 chars van Sanne's output}
...[ingekort voor context]

## JOUW OUTPUT

Schrijf nu het complete document. Volg het template exact. Gebruik citaten uit de bronnen waar relevant.
```

Observaties:

- Source blocks zijn `### Bron: {filename} — {title}` (markdown header), niet XML — dus Claude moet zelf boundary-detection doen.
- `brand-assets.json` alleen voor Lisa (`useAssetMetadata: true`, specialist-source-map r69).
- Context van previous specialists is gecapped op 2000 chars per specialist (r460) → Victor, die 7 specialists als context krijgt, krijgt tot 14000 chars aan "referentie" materiaal.
- Geen expliciete "wat je moet NIET doen"-lijst in de user message — die leeft in de system message.

### 4.6 Word count check + retry

Na `generateText` retour (r376-392):

```ts
const wordCount = countWords(result.text);
if (wordCount < 200) {
  if (attempt < PER_SPECIALIST_MAX_RETRIES) { sleep; continue; }
  return templateFallback('llm-output-too-short');
}
return {
  status: wordCount >= MIN_WORDS_PER_DOCUMENT ? 'success' : 'partial',
  content: result.text,
};
```

`countWords()` (r550-552):

```ts
function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}
```

Dit is **naïef**: frontmatter, code blocks, tabel-pipes, bullets — alles telt als woord.
Een 850-woord doc kan effectief ~600 woorden tekst zijn als er veel markdown-overhead is. Relevant voor rapport 08.

**Idempotente regenerate voor `<800` docs**: wiki doc wordt wél opgeslagen bij `status: 'partial'` (r262-275), dus bij re-run van de route wordt hij via de idempotent check van r117 niet geskipped (`wc >= 800` is false). Hij gaat dus opnieuw door de LLM. **Dit is de "retry-schrijft-meer" observatie van Chris.** De "eerste pass" eindigt bij 620w, de 2e pass schrijft een nieuwe response die meestal langer is — niet omdat hij "doorging", maar omdat de LLM opnieuw wordt aangeroepen zonder herinnering aan de vorige output.

### 4.7 Output persistence

Per specialist (r229-290):

1. **Wiki doc** (primary) → `/Wiki/Company/{outputFilename}` met `category: 'wiki'`, `keywords: 'wiki,{id},{sectionKey}'`, `tags: 'wiki,company,{id}'`
2. **Analyse mirror** → `/Onboarding/Analyse/{outputFilename}` met `category: 'onboarding'`

SSE events per specialist:

- `round-start` met de specialist-lijst voor deze round
- `generating` zodra de LLM call begint
- `done` na succes (+ `wordCount`, `elapsedMs`, `generationStatus`)
- `error` bij failure (+ `fallback: 'template'`)

### 4.8 Template fallback

`renderTemplateFallback()` (r515-544): bij failure wordt de template ZELF geschreven (met `{companyName}` substitutie) plus een WARNING blockquote. Dit produceert meestal 200-400 woorden — een user krijgt dan op dat tabblad letterlijk de blanke template met section headers en instructie-zinnen. De analyse mirror bevat hetzelfde.

---

## 5. Waar Sonnet 4 nu wordt gebruikt (model audit)

| Call site | Model hard-coded? | Model ID |
|---|---|---|
| seed-documents route r95 | ja | `anthropic/claude-sonnet-4-20250514` (Sonnet 4, niet 4.6) |
| turn-executor `resolveModel()` r61-67 | ja (fallback) | zelfde string |
| CLAUDE.md diverse sections | ja | diverse claims over Sonnet 4 |

**Conclusie**: de pipeline draait nu op **Sonnet 4 mei 2024**, niet op Sonnet 4.6 (okt 2025). Dit is een belangrijke feit voor doc 02: de "Sonnet 4.6 vs Opus 4.6" vraag mist een voorvraag — eerst migreren naar 4.6, dan pas vergelijken met Opus.

---

## 6. Soul System assembly — wordt NIET gebruikt in onboarding

Voor volledigheid: `assembleSystemPrompt()` in `app/src/lib/soul/assemble.ts` (r316-351) bouwt een 6-laags character prompt voor chat. Deze wordt **niet** gebruikt door `seed-documents/route.ts`. De onboarding specialists draaien met een nieuwe, kortere `buildConstrainedPrompt` die alleen character naam + rol + template krijgt — geen CV, geen team awareness, geen handoff syntax, geen user context.

Dat is een bewuste keuze (onboarding schrijft 1 document, niet een chat-turn) maar heeft een consequentie: de specialist "weet" veel minder over zichzelf dan in chat. Alex's SPIN Selling-kennis uit zijn soul template komt hier niet tot zijn recht. Relevant voor doc 09 (GPT framework upgrade hooks).

---

## 7. Diagram — welke data waar heen gaat

```
[user url input]
       │
       ▼
   Playwright crawler (≤180s, ≤60 pages)
       │   ├─ homepage + per-page ASSET_DISCOVERY_SCRIPT  → socialLinks + contactInfo
       │   ├─ homepage + per-page CONTENT_BLOCKS_SCRIPT   → FAQ/pricing/testimonials
       │   └─ downloadDiscoveredAssets() → logo/hero/og binary
       ▼
CompanyIntelligence.scrapeData  ←── CrawledPage[]
CompanyIntelligence.scrapeAssets ←── {branding, contentBlocks, downloadedAssets}
       │
       ▼
   POST /api/onboarding/seed-sources
       │   ├─ syncBrandConfig(branding, websiteUrl)       → BrandConfig upsert
       │   ├─ persistDownloadedAssets()                    → /Onboarding/Website Assets/
       │   └─ mapPagesToSourceDocuments(pages, opts)       → 12 fixed source docs
       ▼
KnowledgeFile[12] in /Kennisbank/Website/
       │
       ▼
   POST /api/onboarding/seed-documents (SSE)
       │   Rounds 1 → 5 (max 2 parallel per round)
       │   Per specialist:
       │       buildConstrainedPrompt(config, sourceDocMap, context, scrapeAssets, companyName)
       │       → generateText({model: sonnet-4-20250514, maxOutputTokens: 4000, temperature: 0.3})
       │       → countWords() → 'success' | 'partial' | 'failed'
       │       → upsertDocument(wiki) + upsertDocument(analyse-mirror)
       ▼
KnowledgeFile[8] in /Wiki/Company/           + KnowledgeFile[8] in /Onboarding/Analyse/
       │
       ▼
[first action cards — onboardingCompleted = true]
```

---

## 8. Sleuteltakeaways voor volgende subfolders

1. **Geen XML tags in de prompts** (sectie 4.4-4.5). Dat is één van Anthropic's primaire aanbevelingen en komt in doc 03/xml-tags terug.
2. **Geen caching configuratie** (sectie 4.3). De system message is ~deels statisch per specialist — zou prima met `providerOptions.anthropic.cacheControl: {type: 'ephemeral'}` geserveerd kunnen worden. Doc 04/token-budget.
3. **Word count is het enige quality-gate signal** (sectie 4.6) en wordt naïef gemeten. Doc 08.
4. **Grounding is puur via negative rules** ("NOOIT verzinnen", "Niet vermeld op de website"). Geen XML absolute constraints, geen quote-first pattern, geen source IDs. Doc 07.
5. **Retry triggert nieuwe complete generatie**, niet een continuation. De "schrijft alsnog meer"-observatie is een artefact van stochastic sampling bij een 2e call, niet een echte voortzetting. Doc 08.
6. **Model is Sonnet 4 (2024-05-14), niet 4.6**. Doc 02.
7. **Context-limit per source doc is hard**: 10 pages × 3000 chars = 30k chars per bron voor Lisa's bedrijf-profiel doc. Bij 3 bronnen voor Alex = tot 90k chars ≈ 22k tokens, plus brand-assets + context. Onder Sonnet 4/4.6's 200K context window, geen probleem. Doc 03/long-context.
8. **Placeholder-only bronnen**: als een specialist 3 bronnen krijgt en er 2 placeholder zijn (zoals Tom bij Driftawave: diensten + cases + prijzen allemaal leeg), heeft de prompt feitelijk 1 echte bron. De output is dan bijna volledig template-fallback vrij gegenereerd zonder grounding data. Doc 05 en 06.

---

## 9. Referenties

- `app/src/lib/crawl/crawler.ts` (632 regels)
- `app/src/lib/crawl/types.ts` (85 regels)
- `app/src/lib/scrape/asset-discovery.ts` (563 regels)
- `app/src/lib/scrape/enhanced-scraper.ts` (348 regels)
- `app/src/lib/onboarding/source-document-mapper.ts` (369 regels)
- `app/src/lib/onboarding/specialist-source-map.ts` (194 regels)
- `app/src/lib/onboarding/specialist-templates-v2.ts` (310 regels)
- `app/src/app/api/onboarding/seed-sources/route.ts` (311 regels)
- `app/src/app/api/onboarding/seed-documents/route.ts` (628 regels)
- `app/src/lib/soul/assemble.ts` (364 regels, NIET gebruikt in onboarding)
- `app/src/lib/soul/turn-executor.ts` (616 regels, NIET gebruikt in onboarding)
