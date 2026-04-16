═══════════════════════════════════════════════════════════
COCREATORS ONBOARDING TEST SCORECARD (V2 — HANDS-OFF)
═══════════════════════════════════════════════════════════
Test Usecase:    Cocreators — https://cocreators.com
Test Datum:      2026-04-14 02:15 CEST
Server Mode:     npm run dev (Next.js 15.3.2)
LLM Provider:    Anthropic Claude Sonnet 4
Tester:          Bob (Claude Opus 4.6) — HANDS-OFF mode
Architecture:    V2 — Deterministic Pipeline
Co-CEO Chosen:   Alex
═══════════════════════════════════════════════════════════

⏱ TIMING (PRIMAIRE METRIC):
  Start:            02:15:06   (eerste "Account aanmaken" klik)
  Eind:             02:23:40   (first-action cards + onboardingCompleted=true)
  ELAPSED:          8m 34s      (cap: 15m) ✅
  Uitkomst:         SUCCESS
═══════════════════════════════════════════════════════════

SCORES:
  Phase 1 — Account + Provider + URL         8 / 8   ✅
  Phase 2 — CEO Keuze + Team Reveal          6 / 6   ✅
  Phase 3a — Scrape met caps                12 / 12  ✅
  Phase 3b — Review + Seed Sources           8 / 10  ⚠️ (assets download = 0 zichtbaar)
  Phase 4 — Team Selectie                    3 / 4   ⚠️ (geselecteerde agents onduidelijk)
  Phase 5a — Workspace Generatie             4 / 5   ⚠️ (BrandConfig.companyName stale)
  Phase 5b — Wiki Synthesis                 12 / 15  ⚠️ (UI-DB desync + brand <800w)
  Phase 5c — Eerste Actie                    5 / 5   ✅
  Document Kwaliteit (8 × 8)                56 / 64  ✅ (alleen Lisa <800)
  Server Logging                             7 / 7   ✅
  Error Recovery Matrix                     10 / 12  ✅

───────────────────────────────────────────────────────────
TOTAAL                                     131 / 148

VERDICT: PASS
═══════════════════════════════════════════════════════════

OBSERVED TIMING (uit logs):
  Scrape start:           02:16:05
  Scrape klaar:           02:16:52  (47s)
  ReviewStep render:      02:17:05  (13s + seed-sources)
  Bevestig click:         02:17:33
  Workspace bouwen click: 02:17:53
  Round 1 (Alex) klaar:   02:18:38  (~45s)
  Round 2 (Lisa+Sanne):   02:19:24  (~46s)
  Round 3 (Sophie+Tom):   02:20:27  (~63s — met retry Lisa)
  Round 4 (Max+Mark):     02:20:59  (~32s)
  Round 5 (Victor):       02:21:31  (~32s)
  Retry (Sophie, Mark, Tom, Max, Lisa): 02:21:31 → 02:23:24 (~2min)
  Workspace klaar:        02:23:24
  First action zichtbaar: 02:23:34

  TOTAAL (eerste klik → klaar): 8m 34s ✅

DB VERIFICATIE:
  Source docs (/Kennisbank/Website/):        12 / 12  ✅
    Echte content:    8 docs (288-2365w)
    Placeholder:      4 docs (Pricing, Cases, FAQ, Reviews)
    Totaal source:    8.140 woorden
  Wiki docs (/Wiki/Company/):                 8 / 8   ✅
    ≥800 woorden:     7 docs
    <800 woorden:     1 doc (brand-identity: 645w)
    Totaal wiki:      7.540 woorden
  Analyse docs (/Onboarding/Analyse/):        8 / 8   ✅
  User.onboardingCompleted:                   true    ✅

  BrandConfig:
    companyName:      "Driftawave" ⚠️ STALE (test URL was cocreators.com)
    branch:           "overig" ⚠️ (cocreators is verzekering, niet "overig")
    selectedCoFounder: "alex"  ✅
    websiteUrl:       null     ⚠️
    toneOfVoice:      null     ⚠️

═══════════════════════════════════════════════════════════

UX PERSPECTIEF (als eerste-keer gebruiker):

### Phase 1 — Setup
UX:
  + Duidelijke titel "Maak je account aan"
  + B1 tekst, geen dev-speak
  + Privacy claim onderaan ("Je gegevens blijven lokaal...")
  + Progress indicator zichtbaar (1/5)
  - "Later instellen" bij provider step — geen uitleg wat je dan mist

### Phase 2 — Team
UX:
  + Character cards met rijke content (quotes, stats, moves)
  + Keyboard shortcuts getoond (← → enter)
  + Dubbele progress: team 1/10 + phase 2/5
  + "Auto" + "Overslaan" knoppen zijn user-controlled
  + Persistent sidebar toont Alex met avatar + intro dialog
  ? Als nieuwe gebruiker weet je niet wat "Co-Founder" precies inhoudt
  ? 10 teamleden presented — overweldigend voor eerste kennismaking

### Phase 3a — Scrape
UX:
  + 3-segment progress bar (Ontdekken / Pagina's laden / Analyseren)
  + Activity log met timestamps + real-time updates
  + Per-pagina category display ("About", "Services", etc.)
  + Honest feedback "27 pagina's geanalyseerd"
  - "Pagina's laden (0/?)" toont '?' aan begin — onduidelijk
  ? Geen schatting hoelang scrape duurt (maar is snel, 47s)

### Phase 3b — Review
UX:
  + Clean summary: 27 pagina's, 8/12 docs, 8.140 woorden
  + Per-doc breakdown met aantal pagina's + woorden
  + "4 categorieën zonder content" transparent gemeld
  + "Wat gaat er nu gebeuren?" zet goede verwachting
  ⚠️ "Assets gedownload: 0" — maar cocreators.com HEEFT logo. Bug?
  ⚠️ Geen preview van brand colors/fonts zichtbaar (in text dump)
  ? Gebruiker weet niet hoe lang de volgende stap duurt

### Phase 4 — Team keuze
UX:
  + "Op basis van je bedrijfsanalyse raden we deze teamleden aan"
    → legt AI-logic helder uit
  + 10 teamleden zichtbaar met rol
  + Toggle per card mogelijk
  ⚠️ "4 teamleden geselecteerd" — maar welke 4? Niet duidelijk in text
  ? Waarom 4 en niet 8 of 10? Geen uitleg van de keuze

### Phase 5a — Workspace Generatie
UX:
  + 7 workspace stappen zichtbaar (Branding / Afdelingen / etc.)
  + Progress bar tot 50% tijdens workspace gen
  ⚠️ Alles gaat zo snel dat de stappen amper leesbaar zijn
  ? Wordt de gebruiker voorbereid op de ~5-8 min wiki synthesis?

### Phase 5b — Wiki Synthesis
UX:
  + Per-specialist status zichtbaar ("Schrijven..." / word count)
  + Woord count wordt getoond zodra doc klaar is
  + Progress bar in stappen (0% → 100%)
  ⚠️ UI toont "7/8" terwijl DB al 8/8 heeft — desync 30-60s
  ⚠️ UI toont zelfs "5/8" terwijl DB al 7 docs heeft
  ⚠️ Retries zijn NIET getoond — gebruiker ziet niet dat er iets geregenereerd wordt
  ⚠️ "Workspace klaar!" verschijnt pas wanneer retries klaar zijn, niet als eerste pass klaar is
  ? Gebruiker heeft geen idee waarom het "nog een keer" 2 min duurt

### Phase 5c — Eerste Actie
UX:
  + 4 duidelijke CTA cards (Chat / Projecten / Kennisbank / CRM)
  + "Je bedrijf is 0% compleet" — transparant
  ⚠️ "0% compleet" is ontmoedigend — er zijn 8 wiki docs + 12 bron-docs gemaakt
  ? Wat betekent "0% compleet"? Geen uitleg van de metric

═══════════════════════════════════════════════════════════

CRITICAL ISSUES (blokkeer gebruiker):
  Geen

HIGH (degradeert ervaring):
  1. **BrandConfig.companyName = "Driftawave"** — test was op cocreators.com!
     Pipeline heeft BEKEND ISSUE: generate route leest companyName uit
     lege zustand store (geen specialist forms meer in V2).
     Impact: hele platform toont verkeerde bedrijfsnaam na onboarding.

  2. **BrandConfig.branch = "overig"** — cocreators is verzekering
     voor zonne-energie, niet "overig". Generate route heeft geen
     branche classifier voor V2 flow.

  3. **BrandConfig.websiteUrl = null** — cocreators.com werd ingevoerd
     maar niet gepersisteerd in BrandConfig.

  4. **BrandConfig.toneOfVoice = null** — brand info ging verloren.

  5. **UI-DB desync tijdens wiki synthesis** — UI toont 5/8 of 7/8
     terwijl DB al verder is. 30-60s delay. Retries onzichtbaar
     voor gebruiker.

  6. **"Assets gedownload: 0"** in review — cocreators.com heeft
     een logo. Asset download faalt of wordt niet getoond.

MEDIUM (UX polish):
  7. **Lisa (brand-identity) blijft 645w** — 3e keer in 3 tests
     onder 800w. Bronnen zijn bedrijf-profiel + over-ons, die
     bij B2B websites geen brand info bevatten.

  8. **Retry onzichtbaar voor gebruiker** — de ~2 min retry na
     eerste pass is een black box. UI toont niet "Even regenereren..."

  9. **"Je bedrijf is 0% compleet"** op first-action — ontmoedigend
     na succesvolle onboarding. Metric onduidelijk.

  10. **Team keuze: "4 teamleden geselecteerd"** — welke 4?

  11. **Pagina's laden (0/?)** — de '?' is verwarrend bij scrape start.

LOW:
  12. **"Later instellen" bij provider** — geen uitleg wat je mist
      als je geen provider aansluit.

═══════════════════════════════════════════════════════════

FOCUSPUNTEN VOLGENDE ITERATIE:

### P0 — Blocking voor launch
1. **BrandConfig sync fix** — companyName, branch, websiteUrl,
    toneOfVoice moeten correct uit scraper/CI komen
2. **UI retry feedback** — tonen wanneer docs worden geregenereerd

### P1 — UX improvements  
3. **Asset download debug** — waarom 0 getoond bij cocreators.com
4. **Progress duration indicators** — "Dit duurt ~8 min"
5. **Team keuze transparency** — welke 4 geselecteerd?

### P2 — Copy refinement
6. "0% compleet" vervangen door "Workspace klaar! Voeg handmatig
    meer info toe om completeness te verhogen"
7. "Pagina's laden (0/?)" → "Pagina's ontdekken..."
8. "Later instellen" → uitleg wat je mist
═══════════════════════════════════════════════════════════
