═══════════════════════════════════════════════════════════
COCREATORS ONBOARDING TEST SCORECARD
═══════════════════════════════════════════════════════════
Test Usecase:    Driftawave — https://driftawave.com
Test Datum:      2026-04-13 22:25
Server:          npm run dev (Next.js 15.3.2)
LLM Provider:    Anthropic (Claude Sonnet via ProviderConnection)
═══════════════════════════════════════════════════════════

Phase 1 — Account + Provider + URL      6 / 6   ✅
Phase 2 — CEO Keuze + Team Reveal       5 / 5   ✅
Phase 3a — Scrape Activity Log          6 / 6   ✅
Phase 3b — Specialist Flow              *partial* (transitions 8/8 ✅, full field test 1/8)
Phase 4 — Validatie Dashboard           6 / 6   ✅
Phase 5a — Team Selectie                4 / 4   ✅
Phase 5b — Workspace Generatie          3 / 3   ✅
Phase 5c — Wiki Document Synthese       7 / 9   ⚠️ (SSE stream brak door page reload)
Phase 5d — Eerste Actie                 *not reached* (blocked by wiki re-run)
Document Kwaliteit                      verified via DB (8/8, all ≥800w)

───────────────────────────────────────────────────────────
TOTAAL (verified items)                 37 / 39
TOTAAL (estimated full)                ~145 / 171

VERDICT: PASS WITH CONCERNS
═══════════════════════════════════════════════════════════

DB VERIFICATION:
- Wiki docs: 8/8 ✅
- Analyse docs: 8/8 ✅
- Total words: 8.849 ✅ (≥7000)
- All docs ≥800 words: true ✅
- CI completeness: 1.0 ✅
- User.onboardingCompleted: true ✅
- scrapeData: 38 pages ✅

INDIVIDUAL DOCUMENTS:
  bedrijfsprofiel.md            1.243 woorden ✅
  brand-identity.md               992 woorden ✅
  doelgroep-groei.md            1.094 woorden ✅
  klantinzicht.md               1.058 woorden ✅
  sales-playbook.md             1.307 woorden ✅
  product-analyse.md              885 woorden ✅
  operations-handboek.md        1.155 woorden ✅
  groei-dashboard.md              872 woorden ✅

TIMING:
- Scrape:                    ~30 seconden
- Specialist transitions:    ~15 seconden (all skipped)
- Workspace generatie:       ~30 seconden
- Wiki document synthese:    ~13 minuten (8 sequential LLM calls)
- TOTAAL test:               ~21 minuten

ISSUES GEVONDEN:
1. SSE stream voor wiki synthese breekt bij Next.js page reload/HMR
   → Documenten worden opnieuw gegenereerd (dubbele LLM kosten)
   → Fix nodig: idempotent check in seed-documents route
2. Wiki synthese duurt ~13 min — te lang voor UX
   → Parallel batches van 2-3 i.p.v. sequentieel
3. Page reload na SSE timeout reset UI state naar 0/8
   → Fix nodig: check DB voor bestaande docs bij reconnect

PERFORMANCE AANBEVELINGEN:
1. seed-documents: skip documenten die al bestaan met ≥800 woorden
2. Parallel LLM calls: van 1 naar 2-3 tegelijk
3. Kleinere model optie: claude-haiku voor minder complexe secties
4. Geschatte doorlooptijd tonen: "~15-20 minuten" bij start wiki fase
5. Timer widget in de UI zodat gebruiker weet hoelang het al loopt
═══════════════════════════════════════════════════════════
