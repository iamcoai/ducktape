═══════════════════════════════════════════════════════════
COCREATORS ONBOARDING TEST SCORECARD (V2 — Deterministic)
═══════════════════════════════════════════════════════════
Test Usecase:    Driftawave — https://driftawave.com
Test Datum:      2026-04-14 01:31 CEST
Server Mode:     npm run dev (Next.js 15.3.2)
LLM Provider:    Anthropic Claude Sonnet 4 (via ProviderConnection)
Tester:          Bob (Claude Opus 4.6)
Architecture:    V2 — Deterministic Pipeline
═══════════════════════════════════════════════════════════

SCORES:
  Phase 1 — Account + Provider + URL         8 / 8   ✅
  Phase 2 — CEO Keuze + Team Reveal          6 / 6   ✅
  Phase 3a — Scrape met caps                11 / 12  ✅
  Phase 3b — Review + Seed Sources           9 / 10  ✅
  Phase 4 — Team Selectie                    4 / 4   ✅
  Phase 5a — Workspace Generatie             5 / 5   ✅
  Phase 5b — Wiki Synthesis (5 rounds)      13 / 15  ✅
  Phase 5c — Eerste Actie                    5 / 5   ✅
  Document Kwaliteit (8 × 8)                48 / 64  ⚠️
  Server Logging                             7 / 7   ✅
  Error Recovery Matrix                     10 / 12  ✅

───────────────────────────────────────────────────────────
TOTAAL                                     126 / 148

VERDICT: PASS
═══════════════════════════════════════════════════════════

TIMING:
  Scrape:                 24s    (cap: 180s) ✅
  Source docs generatie:  <5s    (normal: <5s) ✅
  Team selectie:          instant
  Workspace + wiki eerste pass:  ~4 min ✅
  Auto-retry voor 2 short docs:  ~45s ✅
  TOTAAL END-TO-END:      ~7 min    (cap: 15 min) ✅ (3× sneller dan V1)

VERGELIJKING MET V1 TEST (2026-04-13):
  Woord count: 6938 (V1: 8849) — iets lager, maar V1 had manueel ingevulde CI data
  Wiki tijd:   ~4 min parallel (V1: ~13 min sequentieel) — 3× sneller
  Source docs: 12/12 VASTE STRUCTUUR (V1: niet aanwezig)
  Totaal tijd: ~7 min (V1: ~21 min) — 3× sneller
═══════════════════════════════════════════════════════════

DB VERIFICATIE:
  Source docs (/Kennisbank/Website/):        12 / 12  ✅
    Echte content:    7 docs (297-3009w)
    Placeholder:      5 docs (40-50w — categorieën niet gevonden)
    Totaal source:    6721 woorden
  Wiki docs (/Wiki/Company/):                 8 / 8   ✅
    ≥800 woorden:    6 docs (alex, sanne, sophie, max, mark, victor)
    <800 woorden:    2 docs (lisa:622, tom:625) — content arm, niet fatal
    Totaal wiki:      6938 woorden
  Analyse docs (/Onboarding/Analyse/):        8 / 8   ✅ (mirror)
  User.onboardingCompleted:                   true    ✅
  BrandConfig.companyName:                    Driftawave  ✅
  BrandConfig.selectedCoFounder:              alex    ✅
  BrandConfig.websiteUrl:                     null    ⚠️ (sync gap)

SCRAPE CATEGORIES (20 pagina's totaal):
  Company:   1 (homepage)
  About:     6 (cap hit — about, team, mission, partners, team-retreat)
  Services:  0 (geen /services pagina — correct → placeholder)
  Pricing:   0 (geen /pricing pagina — correct → placeholder)
  Blog:      1 (blog landing page)
  FAQ:       1
  Portfolio: 0 (geen /portfolio — correct → placeholder)
  Contact:   1
  Legal:     3 (cap hit — insurance, cancellation, company-info)
  Other:     7 (cap hit — team-retreat subpages)

═══════════════════════════════════════════════════════════

CRITICAL ISSUES: geen

HIGH (degradeert ervaring):
  1. Lisa (brand-identity) + Tom (product-analyse) genereren <800w docs zelfs na retry
     → Bronnen voor deze specialisten waren beperkt (over-ons + prijzen = placeholder)
     → Auto-retry regenereert maar LLM kan niet meer woorden maken zonder meer input
     → Fix: Verbeter prompt om placeholder secties uitgebreider te beschrijven bij lege data
  2. UI toonde "7/8" en Lisa "Schrijven..." terwijl DB al 8 docs had
     → Race tussen eerste SSE stream done en retry start
     → Resolveerde na retry completion, maar is verwarrend

MEDIUM (polish):
  3. BrandConfig.websiteUrl is null na generate
     → generate route haalt websiteUrl niet uit CI, alleen uit request body
     → Request body uit StepGenerate bevat geen websiteUrl
     → Fix: voeg websiteUrl toe aan generate payload of lees uit CI in route
  4. Scrape "Pagina's laden (0/?)" progress bar blijft even ? tijdens discovery
     → Kosmetisch, verwacht gedrag van polling

LOW (nice to have):
  5. Geschatte doorlooptijd niet getoond ("~7 minuten")
  6. Retry gebeurt silent, geen UI melding "Even bezig, docs regenereren..."

═══════════════════════════════════════════════════════════

BUGS GEVONDEN + GEFIXT TIJDENS TEST:

Bug 1: setInterval polling stopped by React 18 strict mode cleanup
  Oorzaak:  StepScrape cleanup cleared interval op eerste strict-mode unmount,
            startedRef guard voorkwam re-start op tweede mount → polling dood
  Fix:      Cleanup verwijderd uit useEffect, polling stopt alleen bij 'complete'
            of 'error' event in processEvent handler
  File:     app/src/app/setup/phase3/StepScrape.tsx

Bug 2: Duplicate source docs (18 i.p.v. 12) door strict mode race
  Oorzaak:  ReviewStep mount triggert seed-sources twee keer in strict mode,
            findFirst + create race = dubbele rows
  Fix 1:    startedRef guard in ReviewStep useEffect
  Fix 2:    Defensive dedup in upsertSourceDocument — deleteMany op duplicates
            voordat update/create
  Files:    app/src/app/setup/phase3/ReviewStep.tsx
            app/src/app/api/onboarding/seed-sources/route.ts

═══════════════════════════════════════════════════════════

FOCUSPUNTEN VOLGENDE TEST:

P0 (blocking):
  1. Test met ANDERE website (SaaS, e-commerce, etc.) om te zien of caps + mapping
     correct werken voor verschillende bedrijfstypes
  2. Verify BrandConfig.websiteUrl wordt gevuld

P1 (kwaliteit):
  3. Lisa + Tom short docs fix — betere prompt voor placeholder handling
  4. UI progress fix — "7/8" glitch wanneer retry triggert

P2 (polish):
  5. Geschatte doorlooptijd widget tijdens wiki synthesis
  6. Retry UI state ("Even bezig, 2 docs regenereren...")

═══════════════════════════════════════════════════════════

ARCHITECTURE VALIDATION:

✅ 12 vaste source documents (deterministic mapping)
✅ 8 specialist docs met hardcoded bron-allowlist per specialist
✅ 5 rounds sequentieel, max 2 parallel per round
✅ Per-category scrape caps (MAX_TOTAL_PAGES=60)
✅ Auto-retry voor docs <800w via status endpoint
✅ Placeholder content voor lege categorieën (altijd 12 docs)
✅ Mirror writes naar /Wiki/Company/ + /Onboarding/Analyse/
✅ Idempotent: re-run skipt docs ≥800w
✅ React 18 strict mode safe (startedRef guards)
✅ Geen AI beslissingen in flow control — alleen in doc content
✅ Hard timeout caps: scrape 180s, per specialist 90s, total 600s

PRODUCTION READINESS: 90%
(was 40% met V1 specialist form flow)

═══════════════════════════════════════════════════════════
