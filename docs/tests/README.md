# COCREATORS Onboarding — Test Tracking

## Hoe te testen

Zeg `test onboarding` of `/cocreators-onboarding-test` in Claude Code. De skill bevat het volledige protocol (148 punten, V2 scorecard), quick start commando's, bekende gotchas, en error herkenning patronen.

## Test Geschiedenis

| Datum | Bedrijf | Architectuur | Score | Timer | Verdict | Folder | Modus |
|---|---|---|---|---|---|---|---|
| 2026-04-14 | **Cocreators (hands-off)** | V2 deterministic | **131/148** | **8m 34s** | **PASS** | [2026-04-14-cocreators-hands-off/](2026-04-14-cocreators-hands-off/) | HANDS-OFF (zero interference) |
| 2026-04-14 | Cocreators (met fixes) | V2 deterministic | 126/148 | ~7 min | PASS | [2026-04-14-cocreators-v2/](2026-04-14-cocreators-v2/) | Met interferentie |
| 2026-04-14 | Driftawave | V2 deterministic | 126/148 | ~7 min | PASS | [2026-04-14-driftawave-v2/](2026-04-14-driftawave-v2/) | Met interferentie |
| 2026-04-13 | Driftawave | V1 specialist forms | ~145/171 | ~21 min | PASS WITH CONCERNS | [2026-04-13-driftawave/](2026-04-13-driftawave/) | Met manuale DB fills |

## V2 vs V1 Architectuur

**V1 (2026-04-13)**: 8 specialist-formulieren in Phase 3, elk met 10-12 velden die de gebruiker handmatig moest valideren. AI "suggesties" werden nooit gegenereerd (feature was stub). CI sections werden handmatig gevuld of via DB scripts.

**V2 (2026-04-14)**: Volledig deterministische pipeline. Phase 3 = scrape → review (read-only). Scraper produceert altijd 12 vaste source documents. 8 specialisten lezen elk een hardcoded subset van die bronnen en schrijven hun wiki doc. Geen user input, geen AI flow-beslissingen.

| Metric | V1 | V2 | Delta |
|---|---|---|---|
| Totale tijd | ~21 min | ~7 min | -67% |
| Wiki synthesis | ~13 min sequentieel | ~4 min (5 rounds, parallel) | -70% |
| User input Phase 3 | 8 forms × 12 velden | 0 (review only) | -100% |
| Source docs in kennisbank | Geen | 12 vaste | NEW |
| Edge cases gedekt | ~8 | 25 expliciet | +300% |

## Focuspunten Volgende Test

### P0 — LAUNCH BLOCKERS (bevestigd door hands-off test)
1. **BrandConfig sync** — 4 velden stale of null na V2 onboarding:
   - companyName blijft "Driftawave" ook bij cocreators.com test
   - branch = "overig" (geen classification in V2)
   - websiteUrl = null
   - toneOfVoice = null
   Fix: scraper `branding.companyName + branding.colors/fonts` doorzetten naar BrandConfig in generate route

2. **UI-DB desync tijdens wiki synthesis** — hands-off test bewees dat UI 30-60s achter loopt op DB. SSE event matching op specialistId werkt niet altijd. Retry is onzichtbaar voor gebruiker.

3. **Asset download faalt of wordt niet getoond** — cocreators.com heeft logo, maar Review toont "Assets gedownload: 0"

### P1 — UX Critical
4. **Retry visibility** — explicit `retry-start` SSE event + UI banner zodat gebruiker weet dat er ~2 min extra gaat zijn
5. **"0% compleet"** op first-action card → ontmoedigend, hernoemen

### P2 — Content
6. **Lisa <800w pattern** (3e test op rij) — template uitbreiden zodat placeholder secties actionable content bevatten
7. **Test met SaaS bedrijf** voor verificatie rijke bronnen → 8/8 ≥800w

### P3 — Polish
8. "Pagina's laden (0/?)" aan begin scrape — '?' verwarrend
9. Team keuze "4 teamleden geselecteerd" — welke 4?
10. "Later instellen" bij provider — geen uitleg wat je mist

## Baseline Metrics (V2 — Driftawave)

| Metric | Waarde | Doel |
|---|---|---|
| Scrape pagina's | 20 (cap werkte) | ≤60 |
| Scrape tijd | ~24s | <45s |
| Source docs | 12/12 | 12/12 ALTIJD |
| Source docs met echte content | 7 | varieert per website |
| Source placeholders | 5 | aanvaardbaar |
| Wiki documenten | 8/8 | 8/8 ALTIJD |
| Woord count totaal (wiki) | 6.938 | ≥6400 (8 × 800) |
| Wiki docs ≥800w | 6/8 | 8/8 ideaal |
| Wiki synthesis tijd | ~4 min parallel | <10 min |
| Auto-retry tijd | ~45s | <2 min |
| Totale test tijd | ~7 min | <15 min (cap) |
| LLM mode | llm-synthesized | altijd LLM als provider beschikbaar |

## Hardcoded Limits (uit V2 architectuur)

- `MAX_CRAWL_TIME = 180s` (3 min)
- `MAX_TOTAL_PAGES = 60`
- `PER_PAGE_TIMEOUT = 15s`
- `MAX_CONSECUTIVE_FAILURES = 10` (circuit breaker)
- `PER_SPECIALIST_TIMEOUT_MS = 90s`
- `PER_SPECIALIST_MAX_RETRIES = 1`
- `OVERALL_PHASE_TIMEOUT_MS = 600s` (10 min)
- `MIN_WORDS_PER_DOCUMENT = 800`
- `MAX_PARALLEL_PER_ROUND = 2`

Per-category scrape caps:
```
Company:   1   About:    6    Services: 15
Pricing:   3   Blog:    10    FAQ:       3
Portfolio: 10  Contact:  2    Legal:     3
Other:     7
```
