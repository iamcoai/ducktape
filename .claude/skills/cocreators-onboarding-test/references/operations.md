# Operations — Quick Start, Gotchas, Error Patronen (V2)

## Bekende Gotchas (geleerd door pijn)

### 1. DB reset vereist server restart
Na `rm prisma/dev.db && npx prisma db push` houdt het Next.js proces de oude Prisma client in memory. De `POST /api/auth/setup` route retourneert "Setup already completed" terwijl de DB leeg is. **Fix**: kill het server proces en herstart.

### 2. gstack-browse MOET vanuit repo root
`B=".claude/skills/gstack-browse/dist/browse"` werkt alleen als je `cd` bent naar `/Users/christianbleeker/Desktop/cocreators`. Vanuit een andere directory: `Exit code 127: no such file or directory`.

### 3. npm run dev vs npx tsx server.ts
- `npm run dev` = Next.js dev server ZONDER Socket.IO
- `npx tsx server.ts` = custom server MET Socket.IO
- Voor pure onboarding flow (scrape + review + wiki) is `npm run dev` voldoende
- De Co-CEO overlay en chat features vereisen `npx tsx server.ts`

### 4. HMR breekt SSE streams — GEDEKT met auto-retry
Next.js HMR triggert wanneer bestanden wijzigen. Tijdens wiki synthesis kan dit de SSE stream breken.
**Guards in V2**:
- `seed-documents/status` GET endpoint checkt of alle 8 docs ≥800w zijn
- StepGenerate re-triggert seed-documents als docs incomplete zijn
- Idempotent: bestaande docs ≥800w worden geskipt in retry
- **Regel tijdens testen**: EDIT GEEN FILES tijdens Phase 5b

### 5. localStorage cocreators-setup key
Zustand persist key. Bij schone test MOET je `localStorage.clear()`. Bij grote sites: ~200KB scrapeData, kan 5MB limit raken bij 100+ pagina's. V2 heeft hardcoded cap (60 pages).

### 6. Scrape API is polling, NIET SSE
`POST /api/admin/crawl` → `{ crawlId }` immediate
`GET /api/admin/crawl?id=X&after=N` → `{ events, done, total }`
StepScrape pollt elke 600ms.

### 7. StepScrape startedRef guard (FIXED in V2)
React 18 strict mode triggered dubbele `useEffect` → dubbele "Website ontdekken" entries. **Fix**: `startedRef` guard prevent second run.

### 8. scrapeData opgeslagen in CI, source docs in Kennisbank
`CompanyIntelligence.scrapeData` = JSON blob met alle raw pages.
`/Kennisbank/Website/01-*.md` tot `12-*.md` = getransformeerde leesbare docs.
Beide zijn nodig — CI is de input voor `seed-sources`, kennisbank is de output.

### 9. seed-sources moet VOOR seed-documents
seed-documents leest uit `/Kennisbank/Website/`. Als seed-sources niet is gedraaid → specialisten krijgen lege bronnen.
**Guard**: ReviewStep triggert seed-sources automatisch op mount.
**Check in server log**: `[onboarding] ⚠️  12 source docs missing — run seed-sources first`

### 10. Specialist rounds zijn sequentieel met max 2 parallel
Round N wacht op round N-1. Binnen round: max 2 parallel om rate limits te vermijden.
- Round 1: Alex (alone)
- Round 2: Lisa + Sanne (parallel)
- Round 3: Sophie + Tom (parallel)
- Round 4: Max + Mark (parallel)
- Round 5: Victor (alone, synthesiseert uit alle 7 vorige)

Context wordt via `generatedContent` Map doorgegeven tussen rounds.

## Error Herkenning Patronen

| Server Log | Betekenis | Actie |
|---|---|---|
| `[onboarding] ⚠️  12 source docs missing` | seed-sources niet gedraaid | Navigate naar ReviewStep |
| `[onboarding] ✗ [filename]: [reason]` | LLM failure → template fallback | Doc bestaat alsnog, check content |
| `[onboarding] ⏭ [filename]: Nw already in DB` | Idempotent skip | Normaal bij re-run |
| `[crawler] Circuit breaker triggered` | 10 consecutive page fails | Crawl abort, use wat we hebben |
| `attempt 1 failed: 429` | Rate limit | 30s wait + retry 1× |
| `attempt 1 failed: abort` | Timeout (90s per specialist) | Template fallback |
| `Missing Authentication header` | Stale JWT | Clear cookies + login |
| `Setup already completed` | User exists in DB | Login i.p.v. create |

## Architecturale Beslissingen + WAAROM (V2)

### Waarom 12 vaste source docs?
**Contract**: scraper output = specialist input. Hardcoded mapping betekent specialisten weten EXACT welke docs ze mogen lezen, geen AI-beslissingen over "wat is relevant voor X".

### Waarom lege categorieën ook een doc krijgen?
Downstream code (seed-documents) kan ervan uitgaan dat alle 12 docs bestaan. Geen null-checks nodig. Specialist prompt werkt altijd met dezelfde aantal bronnen.

### Waarom specialist source allowlist (in code, niet in AI)?
Voorkomt AI drift: Max krijgt geen legal docs, Lisa geen pricing. De AI schrijft gefocuste analyse i.p.v. "alles wat ze kunnen bedenken".

### Waarom rounds i.p.v. full parallel?
Dependency chain: Sanne needs Alex's output. Sophie needs Sanne. Victor needs all 7. Sequentiele rounds met max 2 parallel = balans tussen snelheid (5 rounds × ~60s = ~5 min) en rate limit safety.

### Waarom template fallback bij LLM failure?
Flow moet NOOIT blokkeren. Document bestaat altijd — of LLM-gesynthetiseerd of template placeholder. Gebruiker kan handmatig aanvullen.

### Waarom hardcoded caps (60 pages, 10 blog posts, 180s)?
Één 1200-pagina website mag geen 3-uur onboarding worden. Voorspelbare duration = voorspelbare ervaring = geen negatieve reviews.

## De Scrape → Wiki Keten (V2)

```
User: URL + click "Start met je AI team"
    ↓
[FASE 3a: Crawler met hardcoded caps]
    Playwright scraper → max 60 pages, per-category caps
    categorizer.ts → 10 vaste categorieën
    ↓ SSE events (page-start, page-done, complete)
    ↓ save pages → CompanyIntelligence.scrapeData (JSON blob)
    ↓
[FASE 3b: ReviewStep mounts → seed-sources]
    POST /api/onboarding/seed-sources
    → mapPagesToSourceDocuments(pages)
    → 12 KnowledgeFile entries in /Kennisbank/Website/
    → placeholder voor lege categorieën
    ↓
User: klik "Bevestig en bouw mijn bedrijf"
    ↓
[FASE 5a: Workspace generatie]
    POST /api/onboarding/generate (SSE)
    → BrandConfig gevuld (companyName, colors, fonts)
    → afdelingen, CRM, agents
    ↓
[FASE 5b: Wiki synthesis — 5 rounds]
    POST /api/onboarding/seed-documents (SSE)
    → voor elk van 8 specialists:
        1. Check of wiki doc al bestaat ≥800w → skip
        2. Lees toegewezen source docs uit DB
        3. Bouw constrained prompt (template + bronnen + context)
        4. generateText() met 90s timeout
        5. Op failure: retry 1× of template fallback
        6. Save naar /Wiki/Company/ + /Onboarding/Analyse/
    → Round-by-round: 1 (Alex) → 2 (Lisa+Sanne) → 3 (Sophie+Tom) → 4 (Max+Mark) → 5 (Victor)
    ↓
[FASE 5c: Status verification]
    GET /api/onboarding/seed-documents/status
    → Als <8 docs ≥800w: re-trigger seed-documents (idempotent)
    → Anders: POST /api/onboarding/complete → User.onboardingCompleted=true
    ↓
User ziet: "Workspace klaar — 8500 woorden bedrijfskennis gegenereerd"
```

## Testen van specific edge cases

### Edge 1: Lege website (<3 pages)
```bash
# Use een 1-pagina site als test URL
# Verwachte behavior: crawl completes met 1 page, 11 van 12 source docs zijn placeholder
# Specialisten schrijven alsnog docs (mogelijk template fallback)
```

### Edge 2: Huge website (100+ blog posts)
```bash
# Test met bedrijf met groot blog archief
# Check: content-blog.md heeft MAX 10 entries
# Check: Total pages gescraped ≤ 60
# Check: Scrape klaar binnen 180s
```

### Edge 3: Broken LLM provider
```bash
# Verwijder ProviderConnection.apiKey tijdelijk
# Expected: alle 8 specialist docs worden als template fallback gegenereerd
# Check: `_generationStatus: 'template-fallback'` in metadata
# Check: server log toont "No LLM provider configured"
```

### Edge 4: Re-run onboarding
```bash
# Na complete run: trigger opnieuw /api/onboarding/seed-documents
# Expected: alle events zijn 'skipped' (geen LLM calls)
# Expected: server log toont "⏭ ... Nw already in DB"
```
