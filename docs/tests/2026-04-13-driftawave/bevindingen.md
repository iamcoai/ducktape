# Test Bevindingen — Driftawave (13 april 2026)

## Test Context
- **Website**: https://driftawave.com (team retreats voor remote teams)
- **Pagina's gescrapt**: 38
- **Account**: admin@driftawave.com / admin123
- **Provider**: Anthropic (Claude Sonnet)
- **Server**: npm run dev (Next.js 15.3.2)
- **Tester**: Bob (CTO agent)
- **Totale sessie duur**: ~6 uur (build + test + iterate)

## Samenvatting

De unified onboarding flow is gebouwd en getest in één sessie. Drie aparte flows (`/setup`, OnboardingWizard modal, `/onboard` cinematic) zijn vervangen door één doorlopende flow met 5 fases en 8 AI specialists die het bedrijf analyseren.

## Bugs Gevonden + Gefixed

### Bug 1: syncStep overschrijft store step
- **Symptoom**: Na "Verder" klik terug bij account stap
- **Root cause**: `syncStep('phase3:specialist:alex')` deed `step.split(':').pop()` → `"alex"`. Router verwacht `"specialist:alex"`.
- **Fix**: Verwijderd store mutation uit syncStep — het is alleen voor backend sync

### Bug 2: SpecialistStep recycling (geen remount)
- **Symptoom**: Lisa toont Alex's avatar en velden
- **Root cause**: React recycled de component instance (zelfde positie in tree). Interne state (fieldValues) bleef van Alex.
- **Fix**: `key={charId}` op `<SpecialistStep>` forceert remount

### Bug 3: getNextSpecialist leest stale state
- **Symptoom**: "Verder → Alex" i.p.v. "Verder → Lisa"
- **Root cause**: `s.completeSpecialist()` + `s.getNextSpecialist()` in dezelfde sync keten. Zustand set() is gebatched — get() leest de vorige state.
- **Fix**: Inline berekening met `doneSet` i.p.v. store getter

### Bug 4: employeeCount type mismatch
- **Symptoom**: Workspace generatie crash met Prisma error
- **Root cause**: `BrandConfig.employeeCount` is `Int?`. Onboarding stuurt `"1-5"` als string.
- **Fix**: `parseEmployeeCount()` helper die eerste getal uit string haalt

### Bug 5: StepScrape duplicate log entries
- **Symptoom**: "Content analyseren..." 40x herhaald in activity log
- **Root cause**: Crawl API stuurt `phase: 'analysis'` event per pagina (progress update). StepScrape logde elke phase event als nieuwe entry.
- **Fix**: `lastPhaseRef` voor dedup — alleen fase-OVERGANGEN loggen, niet progress updates

### Bug 6: StepScrape SSE vs Polling
- **Symptoom**: "Website wordt bekeken..." zonder progressie
- **Root cause**: Crawl API is polling-based (POST start → GET poll), niet SSE. StepScrape probeerde response body als SSE stream te lezen.
- **Fix**: Volledige herschrijving naar polling-based met setInterval(600ms)

### Bug 7: StepFirstAction navigatie
- **Symptoom**: Klik op "Chat met je team" doet niks
- **Root cause**: `router.push('/chat')` in `/setup` page — setup zit buiten het app layout
- **Fix**: `window.location.href` voor hard navigate

### Bug 8: SSE stream breekt bij HMR
- **Symptoom**: Wiki synthese start opnieuw na page reload (0/8 terwijl docs al in DB)
- **Root cause**: Next.js HMR reloadt de pagina → StepGenerate remount → nieuwe seed-documents request
- **Fix**: Idempotent check in seed-documents route (docs ≥800w worden geskipt)

## Performance Observaties

| Metric | Eerste run | Na optimalisatie | Doel |
|---|---|---|---|
| Scrape | ~30s | ~30s | OK |
| Wiki synthese | ~13 min (seq) | ~7 min (parallel×2) | <10 min |
| Template docs | 173 w/doc | n/a | n/a |
| LLM docs | 1056 w/doc | 1106 w/doc | ≥800 |
| Totaal woorden | 1.383 (templates) | 8.849 (LLM) | ≥7000 |

## Document Kwaliteit Highlights

### Wat GOED werkt:
- Documenten citeren letterlijk de website ("Your developer in Amsterdam has never high-fived your Barcelona designer")
- Specifieke namen worden gevonden (Gina Schinkel, Sophia Kian, Intel, LinkedIn, SurePay)
- TOFU/MOFU/BOFU analyse is concreet ("CTA's zijn consistent maar niet urgent genoeg")
- SPIN vragen zijn op maat ("Hoeveel kost het als engagement bij 27% blijft — Gallup data")
- Klantpersona's hebben namen en psychografische profielen (Marcus, Sarah, David)
- Victor's scorecard geeft eerlijke scores (Data & Analytics: 3/10)

### Wat BETER kan:
- Sommige documenten <1000 woorden (product-analyse: 885, groei-dashboard: 872)
- "Other" categorie te breed bij scrape (veel retreat pagina's als "Other" i.p.v. "Services")
- Geen scrape van pricing informatie (niet op de website, maar dat zou expliciet benoemd moeten worden)
- Tone of voice analyse zou meer website quotes moeten bevatten

## Niet Getest

- Handmatig pad (zonder website URL)
- Andere website types (SaaS, e-commerce, B2C)
- Langere websites (100+ pagina's)
- Meerdere gebruikers op dezelfde tenant
- Mobile responsive onboarding flow
- Specialist overlay chat interactie (AI reageert op user vragen)
