# Session Log — 2026-04-14 (4+ uur)

**Van**: Bob (deze sessie)
**Aan**: Bob (volgende sessie) + Chris
**Doel**: volledige context overdracht — wat is gebouwd, wat is getest, wat is de status van elk onderdeel, waar moet de volgende sessie oppakken.

---

## 0. TL;DR

Wat Chris begin van de sessie had: V2 onboarding pipeline (scraper + 12 source docs + 8 specialists) die bij hands-off test op cocreators.com (2026-04-14 02:15) **pass met concerns** scoorde (131/148). 6 launch blockers geïdentificeerd.

Wat er daarna is gebouwd in deze sessie (chronologisch):

1. **V2.1 scraper enrichment** wired — social URLs, contact info (email/phone/adres/KvK/BTW), content blocks (FAQ/pricing/testimonials), asset download, BrandConfig sync — compleet in crawler + seed-sources
2. **Scraper decision memo** — Playwright blijft, geen Scrapy swap
3. **SEO Machine Spec reverse-engineering** voor Gina/Driftawave (eerste echte user) — 18 secties geanalyseerd
4. **GPT deep-research prompt** geschreven voor expert frameworks per specialist
5. **Crawl research library** in `docs/crawl-research/` — 10 subfolders, 30k woorden, Sonnet 4.6 vs Opus 4.6, Anthropic prompt engineering, Vercel AI SDK, edge cases, grounding, quality gates
6. **Specialist templates v3** met XML, grounding, framework-naming — alle 8 herschreven
7. **Per-specialist data self-check** — `hasEnoughSourceData` — als bronnen te dun, specialist skipt zichzelf, geen LLM call, geen doc
8. **countMeaningfulWords** — markdown-noise strippen voor eerlijke word count
9. **Timeouts verhoogd** — default 120s, Victor 240s (was 90s/90s)
10. **maxOutputTokens verhoogd** — 8000 standaard, 12000 voor Victor
11. **Structured handover document** vervangt template-dump fallback
12. **Skip-step flow** — `User.skippedOnboardingSteps` JSON + `/api/onboarding/skip-step` + `<SkipStepButton>` universeel
13. **Activity log UI** in StepGenerate met live SSE events + fallback stall banner
14. **Background wiki synthesis** — `/api/onboarding/seed-documents/background` fire-and-forget + status endpoint uitgebreid + `<WikiSynthesisCard>` widget op dashboard + first-action
15. **Stop-knop fix** — `activeAbortControllers` registry (OpenWebUI pattern, direct abort geen polling) + client-side onmiddellijke UI-reset + anti-stale filter
16. **Test skill** geüpdatet met V2.1 enrichment + server log capture + log analyse discipline

Tests gedraaid in deze sessie (hands-off via gstack-browse):

| # | Site | Resultaat | Wiki docs | Totaal woorden | Duur | Opmerking |
|---|---|---|---|---|---|---|
| 1 | cocreators.com (V2.1) | PASS (145/167) met 1 launch-blocker | 7/8 ≥800w, Victor 230w fallback | 10.929 | **19m 51s** (>15min cap) | Victor timeout → fix toegepast |
| 2 | co-creatie.ai (V3) | VOLLEDIG SUCCES | 8/8 ≥1087w | 12.074 | 6m 13s | |
| 3 | keyholders.agency (V3) | VOLLEDIG SUCCES | 8/8 ≥1196w | 12.230 | 8m 08s | |
| 4 | claudeskills.nl (V3) | PARTIAL SUCCES | 4 geschreven (Alex/Lisa/Sanne/Victor), 4 expliciet geskipt (insufficient data) | ~5.000 | ~5 min | Self-check werkt zoals bedoeld op one-pager |
| 5 | cocreators.com (V3 async) | **ABANDON — 1/8 wiki doc** | Alex 1415w, rest niet geschreven | 1.415 | onbekend (server restarts tussen tests) | **root cause onbekend** — zie §5 |

Snelste single-site runtime: **co-creatie.ai 6m 13s**. Lisa-regressie definitief opgelost (+115% vs v2). Alle Victor-timeouts weg na bump naar 240s.

Wat momenteel **kapot** is: de laatste cocreators.com run heeft maar 1 wiki doc (Alex). Geen POST naar `/seed-documents` of `/seed-documents/background` in server log — oorzaak onbekend. Zie §5.

Volgende stap (Chris beslist): overgaan van gstack-browse naar **manueel testen** waarbij Chris klikt en Bob via server log alles tracked (tokens, timing, errors, clicks, streaming). Zie §6.

---

## 1. V2.1 Scraper Enrichment (ingebouwd)

Uitgebreid in één coherente laag:

### Browser-injectable scripts (`app/src/lib/scrape/asset-discovery.ts`)
- `ASSET_DISCOVERY_SCRIPT`: images (logo/hero detectie), videos, backgroundImages, favicons, ogImages, brandColors (CSS custom properties + key elements), fonts, metadata, **socialLinks** (9 platforms met sharing-URL filter), **contactInfo** (mailto:/tel:/schema.org LocalBusiness JSON-LD parse + NL regex KvK/BTW/postcode)
- `CONTENT_BLOCKS_SCRIPT`: FAQ (details/summary + accordion patterns), pricing cards, testimonials/reviews
- `MULTI_STATE_SCRIPT`: tabs/accordions/carousels detectie
- Types: `SocialLinks`, `ContactInfo`, `FaqItem`, `PricingItem`, `TestimonialItem`, `ContentBlocks`
- Aggregatie-helpers: `mergeSocialLinks`, `mergeContactInfo`, `mergeContentBlocks`

### Crawler (`app/src/lib/crawl/crawler.ts`)
Homepage + elke sub-page loopt de ASSET_DISCOVERY + CONTENT_BLOCKS scripts. Per-page socialLinks/contactInfo/contentBlocks worden gebufferd. Na crawl-einde worden ze geaggregeerd in `BrandingData` (socialLinks, contactInfo) en een top-level `contentBlocks` (FAQ/pricing/testimonials union).

Homepage krijgt extra **asset-download**: `downloadDiscoveredAssets` pakt logo + 2 hero images + OG image, schrijft naar `/Onboarding/Website Assets/` als KnowledgeFile rows. Downloaded logo overschrijft `branding.logo` URL met intern pad.

### Source document mapper (`app/src/lib/onboarding/source-document-mapper.ts`)
Nieuwe `MapOptions`: `branding` + `contentBlocks`. Enrichment functies:
- `renderCompanyMeta` — 01-bedrijf-profiel krijgt sectie met primaire kleur, toneOfVoice, logo pad
- `renderContactSection` — 08-klant-contact krijgt gestructureerde emails/phones/adres/KvK/BTW + social media lijst
- `renderFaqBlocks` — 07-klant-faq krijgt ontdekte FAQ-paren als dedupe'd Q&A
- `renderTestimonialBlocks` — 09-klant-reviews krijgt quotes met author
- `renderPricingBlocks` — 05-aanbod-prijzen krijgt pricing cards

### Seed-sources (`app/src/app/api/onboarding/seed-sources/route.ts`)
Consumeert `scrapeAssets` JSON (branding + contentBlocks + downloadedAssets), persistent downloadedAssets via `persistDownloadedAssets`, sync'd BrandConfig (`companyName`, `websiteUrl`, `logo`, `primaryColor`, `secondaryColor`, `toneOfVoice`, `businessProfile`) via nieuwe `syncBrandConfig` helper.

### StepScrape UI (`app/src/app/setup/phase3/StepScrape.tsx`)
`complete` SSE-event verpakt nu branding+contentBlocks+downloadedAssets in scrapeAssets → wordt verstuurd naar `/api/onboarding/intelligence`.

---

## 2. Scraper Decision Memo

`docs/superpowers/specs/2026-04-14-scraper-decision-memo.md`

Drie opties geanalyseerd: (A) Scrapy swap, (B) ai-website-cloner-reference, (C) V2 Playwright behouden.

**Beslissing**: C — Playwright behouden + 2 snippets jatten uit cloner-reference (asset-discovery + CSS-extractor) + Opus 4.6 aanpak B voor synthesis (later). Scrapy = Python sidecar = breekt Node stack, onnodige tech debt. Onze bottleneck zit ná de HTTP laag.

Status: beslissing definitief. Cloner-snippets al deels verwerkt in asset-discovery.ts.

---

## 3. SEO Machine Spec Reverse-Engineering (Driftawave/Gina)

Chris's eerste echte user leverde `SEO Machine Spec v1.md` — 2913 regels, 18 secties, Po (SEO agent) + Gigi (strategic AI partner) pattern voor Driftawave.

### Document `docs/superpowers/specs/2026-04-14-seo-machine-reverse-engineering.md`
Reverse-engineering tabel (29 rijen): per sectie wat direct scrape-baar is, wat AI kan afleiden uit scrape, wat templates moeten zijn, wat we nog niet hebben.

**Kerninzicht**: ~50% klant-eigen data (scraper + AI synthese) en ~50% platform-template layer. Die tweede laag (KPI framework, content machine, workflow Kanban, guardrails, brief template, 90-day rollout, ICP writing matrix, trigger events, archetypes, industry benchmarks) bestaat bij ons VOLLEDIG NIET.

v1 dekking met huidige setup: 45-55% out of the box, oplopend tot 60-70% na 5-8 dagen sprint (templates + Po + Gigi specialisten + keyword seed generator + SEO Sergeant).

### Bericht aan Gina
Chris vroeg een bericht waarin ik deed alsof ik alleen de INDEX had gezien, niet haar strategie. Geleverd — kort (3 zinnen), respectvol.

### GPT Deep-Research Prompt
`docs/superpowers/specs/2026-04-14-gpt-deep-research-prompt.md` — voor elk van de 8 specialists: expert frameworks survey (April Dunford, Mark & Pearson, Revella, Christensen JTBD, SPIN, Challenger, MEDDPICC, Theory of Constraints, OKRs, AARRR), vocabulary uplift, section-by-section rewrite instructions, framework library, global coverage, machine-hooks.

Kritiek toegevoegd stuk: **Target runtime constraint** — Anthropic Claude Sonnet 4.6 via Vercel AI SDK, XML tags, grounding rules, chain-of-thought `<thinking>`, prefill patterns, few-shot anchoring, long-context placement, role + success_criteria separation.

Status: prompt klaar. Chris heeft de prompt nog NIET gefired bij ChatGPT.

---

## 4. Crawl Research Library

### Codex's bijdrage — `docs/codexcrawlerreseach/` (in `/ducktape/` checkout)
19 files, ~4.900 woorden. Werkte in een andere checkout zonder V2.1 files, zonder `/claude-api` skill, zonder context7. Solide conceptueel fundament (Anthropic XML patterns, AI SDK docs) maar abstract.

### Bob's bijdrage — `docs/crawl-research/` (in `/cocreators/` checkout)
19 files, ~30.178 woorden. Toegang tot V2.1 code, alle 3 test scorecards, `/claude-api` skill, context7 MCP.

**Kernbevindingen**:
1. Huidige code draait op `claude-sonnet-4-20250514` (Sonnet 4 mei 2024), NIET Sonnet 4.6. Migratie is stap 1.
2. "Retry schrijft door"-fenomeen verklaard — het is een nieuwe generateText call (stochastic sample), geen continuation.
3. Lisa's chronische <800w verklaard — B2B bronnen 01+02 hebben geen brand-voice samples. Fix: uitbreiden bronnen.
4. Naïeve `countWords` telt markdown-delimiters als woorden.
5. Mixed-model aanbevolen: Sonnet 4.6 voor 7 specialists + Opus 4.6 voor Victor. Kosten $0.31/onboarding.
6. 25-case edge-case matrix met huidige vs gewenste gedrag.
7. Anti-hallucinatie: 4-laags framework + `<source_ledger>` pattern.
8. Quality gates voorbij wordcount: meaningful count + per-sectie + template completeness + grounding trace + hallucination flags + markers.

### Dit sessie-log zelf
`docs/crawl-research/_SESSION-LOG-2026-04-14.md` (dit bestand).

---

## 5. V3 Code Changes (ingebouwd, `npm run dev` / `npx tsx server.ts` reflects these)

### Model migratie
`seed-documents/route.ts:95`: `anthropic/claude-sonnet-4-20250514` → `anthropic/claude-sonnet-4-6`

### Data self-check
`seed-documents/route.ts`: nieuwe `hasEnoughSourceData(config, sourceDocMap, scrapeAssets)` — elke specialist (behalve Victor) checkt of zijn toegewezen bronnen ≥40 meaningful words per doc EN totaal ≥400 chars. Victor altijd `true` (synthese). Lisa mag brand-assets meetellen als een "bron".

Classification: `skip` (al klaar ≥800w) / `insufficient-data` (self-skip) / `generate`.

SSE events: `{ type: 'skipped', reason: 'insufficient-data', ...message }` — UI toont geel "geen bruikbare data" tile.

### Meaningful word count
`countMeaningfulWords` vervangt `countWords`. Strips code blocks, heading markers, bullet markers, numbered lists, table rows, blockquote markers, bold/italic/inline-code/link delimiters.

### Timeouts
`specialist-source-map.ts`:
- `PER_SPECIALIST_TIMEOUT_MS = 120_000` (was 90s)
- `VICTOR_TIMEOUT_MS = 240_000` (nieuw, voor round 5 synthese)
- `PER_SPECIALIST_RETRY_DELAY_MS = 15_000` (was 30s)
- `OVERALL_PHASE_TIMEOUT_MS = 900_000` (was 600s)

`seed-documents/route.ts`: conditional `specialistTimeout = config.specialistId === 'victor' ? VICTOR_TIMEOUT_MS : PER_SPECIALIST_TIMEOUT_MS`.

### maxOutputTokens
4000 → 8000 voor rondes 1-4, 12000 voor Victor.

### Templates v3
`specialist-templates-v2.ts` — alle 8 templates herschreven met:
- `<role>` block met expliciete expert frameworks per specialist (Dunford/Sinek/Christensen voor Alex, Mark & Pearson/Aaker voor Lisa, Revella/Moesta/AARRR voor Sanne, Murphy/Mehta/NPS/Gainsight voor Sophie, Rackham/Dixon/MEDDPICC voor Max, Cagan/Torres/Kano voor Tom, Goldratt/Ohno/Nonaka/SECI voor Mark, Doerr/Amplitude/AARRR/Grove voor Victor)
- `<absolute_rules>` met grounding regels + "geen preamble" + "Niet vermeld op de website" als expliciete fallback
- Uitgebreide H2-structuur met framework-toepassings-instructies per sectie
- `<success_criteria>` self-check aan einde

### Structured handover (fallback)
`renderTemplateFallback` vervangen. Geen template-dump meer. Per specialist een vast stel concrete vragen (`SPECIALIST_HANDOVER_QUESTIONS`) gecategoriseerd per thema. Friendly `explainReason` mapping (no-llm-available / too-short / rate-limit / timeout / etc).

### Skip-step flow
- Schema: `User.skippedOnboardingSteps String?` (JSON array).
- Route: `/api/onboarding/skip-step` POST — body `{step, reason?}`, upsert in User.
- Route GET — returnt `{skipped: [...]}` voor toekomstige Co-CEO Overlay heropname.
- Component: `<SkipStepButton step={...} onSkipped={() => ...}>` — herbruikbaar.
- Integratie: in `setup/page.tsx` via `<WithProgress>` wrapper — rechtsbovenin elke fase-step.

### Activity log + fallback timer (StepGenerate)
- Nieuwe `ActivityLogEntry[]` state met `log(kind, message)` helper.
- `STREAM_STALL_MS = 30_000` — toont fallback-banner "Het AI team heeft even tijd nodig...".
- Per SSE event een `log(...)` call (start, round-start, skipped/already-done, skipped/insufficient-data, generating, done, error, complete).
- UI: sectie "Activiteit" met tijdstempels + kleurcodering per kind.
- `docsSkippedNoData` banner als specialists zichzelf hebben geskipt.
- Verify-retry logic: `accountedFor = complete + skippedNoDataNow`. Als ≥8 → done. Anders retry seed-documents.

### Background async flow (later, na "5 min wachten" klacht)
- `/api/onboarding/seed-documents/background` (POST) — fire-and-forget. Doet interne fetch naar `/seed-documents` en drain de SSE body. Returnt direct `202 {started: true}`. De Node process houdt de async work draaiend.
- `/api/onboarding/seed-documents/status` (GET) — uitgebreid met `running: boolean`, `allComplete: boolean`, `specialists: [...]`. Polling endpoint voor dashboard widget.
- `<WikiSynthesisCard>` — polling widget (4s interval). Toont header + progress bar + per-specialist status + kennisbank link + dismiss knop (24h localStorage). Zelf-verbergend als niets te melden.
- Ingebouwd op `/dashboard-content.tsx` (boven de hero) + `/setup/phase5/StepFirstAction.tsx` (boven de CTA cards).
- `StepGenerate`: legacy SSE-flow verwijderd (~220 regels). Nu: workspace-gen → background trigger → direct `setPhase('done')` → first-action zichtbaar binnen ~30s ipv 6-7 min.

### Stop-knop fix (OpenWebUI pattern)
`turn-executor.ts`:
- `activeAbortControllers: Map<sessionId, Set<AbortController>>` registry.
- `registerAbortController(sessionId, ctrl)` returnt unregister.
- `markSessionInterrupted(sessionId)` — abort ALLE controllers van die session direct (geen 150ms polling meer).
- `streamText` calls krijgen `abortSignal: abortCtrl.signal`.
- Op runSingleTurn einde: `unregisterAbort()`.

`chat-socket.ts`:
- State: `stoppedAt: number` (timestamp).
- `stopChat()` emit `chat:stop` + reset `streamingMessage`/`typingCharacter` onmiddellijk + zet `stoppedAt = Date.now()`.
- `chat:response` handler: early return als `Date.now() - stoppedAt < STOP_GUARD_MS (2000)`.
- `chat:typing` handler: idem.
- `sendMessage` reset `stoppedAt = 0` zodat nieuwe user-turn niet geblokkeerd.

Chris heeft geverifieerd: werkt nu DIRECT (<50ms abort).

### Test skill update (`.claude/skills/cocreators-onboarding-test/SKILL.md`)
- V2.1 enrichment checks (Stap 4b, 12 punten): crawler enrichment log, social/email/phone/adres/KvK/BTW counts, content-blocks, asset persistence, 08-klant-contact enriched section.
- BrandConfig sync V2.1 verificatie (Stap 6b, 7 punten).
- Scorecard total: 148 → **167 punten**. VERDICT thresholds: PASS ≥140 / CONCERNS ≥115 / FAIL <115.
- **Stap 10b Server Log Diepte-analyse** — verplicht pre-test: `/tmp/cocreators-logs/server.log` + `test-start-marker`. Post-test: `this-test.log` filter + grep op CRAWLER/ONBOARDING/SOUL/ERRORS/HTTP 4xx-5xx/RATE LIMIT. Scorecard moet sectie "Server log bevindingen" met ≥5 concrete observaties hebben.

---

## 6. Tests gedraaid

### Test #1 — cocreators.com V2.1 (pre-v3)
- Datum 2026-04-14 05:19-05:38
- Duur: **19m 51s** (over 15min cap)
- 7/8 wiki docs ≥800w. Lisa eindelijk 1337w (was 622w chronisch).
- Victor 230w fallback (2× 90s timeout).
- BrandConfig volledig correct gesynct (companyName=Cocreators, websiteUrl, toneOfVoice, logo, colors).
- Scorecard: 145/167 = PASS met 1 launch-blocker.
- Fix doorgevoerd: VICTOR_TIMEOUT_MS 240s, default 120s.
- Scorecard: `docs/tests/2026-04-14-cocreators-v3/scorecard.md`.

### Test #2 — co-creatie.ai
- Duur: **6m 13s**
- 8/8 docs ≥1087w. Total 12.074 woorden.
- Victor 2057w in 101s (binnen 240s). Geen timeouts. Geen fallbacks.
- `insufficient-data` skip count: 0 (rijke 9-pagina website).
- BrandConfig correct.
- Status: **VOLLEDIG SUCCES**.

### Test #3 — keyholders.agency
- Duur: **8m 08s**
- 8/8 docs ≥1196w. Total 12.230 woorden.
- Victor 1981w in 99s. Mark 1736w in 82s (binnen 120s).
- 16 pagina's gescraped. 7/12 bron-documenten met content.
- `insufficient-data` skip count: 0.
- BrandConfig correct.
- Status: **VOLLEDIG SUCCES**.

### Test #4 — claudeskills.nl (one-pager test)
- Maar 1 pagina gescraped. 2/12 bron-documenten met content.
- 4 specialists (Sophie/Tom/Max/Mark) skipten zichzelf wegens **insufficient data** — precies zoals Chris had gevraagd.
- UI toonde amber banner "4 specialisten vond onvoldoende data op je website".
- 4 specialists (Alex/Lisa/Sanne/Victor) schreven wel:
  - Alex 1286w
  - Lisa 1137w
  - Sanne 1655w
  - Victor 1722w
- Status: **VERIFICATIE VAN DATA SELF-CHECK** — werkt exact zoals ontworpen.

### Test #5 — cocreators.com async (Chris's handmatige)
- Na background architecture + stop-knop fix
- Server is 2× herstart tijdens deze test (eerste keer voor middleware error, tweede voor stop-fix restart)
- DB resultaat: **alleen 1/8 wiki doc (Alex 1415w)**. Geen Lisa/Sanne/Sophie/Tom/Max/Mark/Victor.
- Server log: GEEN POST naar `/seed-documents` of `/seed-documents/background` zichtbaar. Geen `[onboarding] Wiki synthesis started` log regel.
- **Root cause onbekend**. Hypotheses:
  - (a) Background fetch gestart tijdens eerste server, maar server restart kapte het mid-flight
  - (b) StepGenerate's `await fetch('/seed-documents/background')` hangt en `setPhase('done')` komt er nooit
  - (c) De gebruiker is een UI pad gegaan dat geen background call triggered
- Widget toonde "Je kennisbank is klaar" op 1/8 door oude condition `complete >= 1 && !running`. Bob heeft die condition tijdelijk gewijzigd naar `isStalled` display, **Chris eist revert — gebeurd** — om root cause niet te verdoezelen.

---

## 7. Wat momenteel **niet werkt** (open issues)

1. **Cocreators async test — 1/8 wiki docs**. Reason unknown. Server log heeft geen POST call naar background endpoint. Zie §6 hypotheses.
2. **Category overwrite op wiki docs**. De Alex doc in DB heeft `category: 'about'` ipv `'wiki'` (waarschijnlijk door een editor-save of oude processDocument call). Heeft nu geen runtime-effect in de widget omdat die op path filtert, maar andere delen van de app kunnen de doc niet als wiki herkennen.
3. **branch="overig"** voor niche bedrijven (solar insurance). Branche-classifier is primitive.
4. **Stream-stall banner** verschijnt al bij 30s. Misschien 60s beter.
5. **Title "Workspace klaar!"** bij minder dan 8 docs kan misleidend zijn. Geen expliciete "gedeeltelijk klaar" staat in productie.
6. **businessProfile veld** bevat leeg JSON blok in BrandConfig. Bug in `/api/onboarding/generate` route, los van deze sessie.
7. **Logo-download werkt soms maar toont "0 assets" UI**. BrandConfig.logo is wel gevuld (favicon URL), maar UI "Assets gedownload: 0" is verwarrend.

---

## 8. Beslissingen genomen deze sessie

- **Scraper**: Playwright blijft. Geen Scrapy swap.
- **Model**: Sonnet 4.6 voor alle 8 specialists. Geen mixed-model yet. (Research suggereerde Opus voor Victor, Chris zei dat niet nodig is.)
- **Wiki synthese**: async in achtergrond ipv synchrone blocking UI. Dashboard widget pollt voor progress.
- **ALLE specialists doen mee**, gebruiker bepaalt NIET. Self-check op data-sufficiency is de enige skip-reden.
- **GPT deep-research prompt** nog niet gefired. Templates v3 zijn "pragmatisch" geschreven op basis van bestaande research + canonieke framework-kennis, niet op basis van GPT output.
- **Geen Co-CEO Overlay** "retry skipped steps" bouwen in deze iteratie. Alleen skip-tracking.
- **Geen Opus 4.6** voor Victor nu — Chris wil Sonnet 4.6 everywhere omdat 1M context + cheapest.

---

## 9. Bekende werkende flows (verified hands-off)

- V3 scraper + 12 source docs + BrandConfig sync: **werkt** (4 tests)
- V3 templates + data-sufficiency + structured fallback: **werkt** (3 tests succesvol, 1 verified self-skip)
- Sonnet 4.6 timeouts (120/240s): **werkt** (3 tests — geen timeouts)
- Skip-step flow: **werkt** (button zichtbaar per fase, POST succes geverifieerd)
- Activity log: **werkt** (per-event log in StepGenerate)
- Async background + widget: **partial** — werkte voor co-creatie/keyholders, gefaald voor cocreators async run
- Stop-knop fix: **werkt** (Chris bevestigd <50ms abort)

---

## 10. Volgende sessie — waar oppakken

**Prioriteit 1**: Root cause van Test #5 cocreators async — waarom is de background call niet doorgekomen?
- Vraag Chris om test opnieuw te doen, met server log monitoring aan
- Check in StepGenerate UI flow of `fetch('/seed-documents/background')` daadwerkelijk wordt aangeroepen
- Check of er een error in de fetch was (await throw niet gevangen in try/catch?)
- Als background endpoint werkt in isolation (curl test) maar niet via StepGenerate → UI bug

**Prioriteit 2**: Manuele test strategy
- Chris klikt door onboarding
- Bob tracked via server log alles: tokens per LLM call, timing per fase, errors, clicks (via HTTP POST logs), streaming events
- Daarvoor hebben we nodig: enriched logging in `turn-executor.ts` met token usage + elapsed time per specialist + streaming chunk count. Nog niet gebouwd.
- Nieuwe skill sectie "Manual tracking mode" in `cocreators-onboarding-test/SKILL.md`

**Prioriteit 3**: Resterende bugs uit §7 (category, branch, stall-timeout, title, logo-UI)

**Prioriteit 4**: GPT deep-research prompt fire + templates v4 met vocabulary uplift (`docs/superpowers/specs/2026-04-14-gpt-deep-research-prompt.md`)

**Prioriteit 5**: "Machines" productcategorie — SEO Machine als eerste feature bovenop stable onboarding. Zie `docs/superpowers/specs/2026-04-14-seo-machine-reverse-engineering.md`.

---

## 11. Lessons learned (Bob persoonlijk)

1. **Communiceer changes vooraf**. Niet zwijgend pleisters plakken. Als ik een UI fix doe tijdens Chris's test, ga ik het zeggen.
2. **Onderscheid tussen "echte bugfix" en "ad-hoc DB patch"**. DB state fixen voor één test case is GEEN production fix.
3. **Commiteer na elke grote fase** — de 3 dev server restarts van vandaag hebben mogelijk running work gekapt. Volgende sessie: git commit per duidelijke milestone.
4. **Hard restart = lost state**. Als HMR Fast Refresh faalt, doe ik een hard restart van tsx/npm dev. Dat kapt alle running background work. Niet acceptabel tijdens tests.
5. **Chris verwacht transparantie over HMR**. Als ik aan UI sleutel terwijl hij in de browser zit, pushst HMR naar hem. Dat kan hij verwarren met "werd vanzelf beter". ALTIJD zeggen "ik pas X aan, je ziet het zo".

---

— Bob, 2026-04-14, einde sessie
