# Operations — Quick Start, Gotchas, Error Patronen

## Bekende Gotchas (geleerd door pijn)

### 1. DB reset vereist server restart
Na `rm prisma/dev.db && npx prisma db push` houdt het Next.js proces de oude Prisma client in memory. De `POST /api/auth/setup` route retourneert "Setup already completed" terwijl de DB leeg is. **Fix**: kill het server proces en herstart.

### 2. gstack-browse MOET vanuit repo root
`B=".claude/skills/gstack-browse/dist/browse"` werkt alleen als je `cd` bent naar `/Users/christianbleeker/Desktop/solarif`. Vanuit een andere directory: `Exit code 127: no such file or directory`.

### 3. npm run dev vs npx tsx server.ts
- `npm run dev` = Next.js dev server ZONDER Socket.IO
- `npx tsx server.ts` = custom server MET Socket.IO
- De Co-CEO overlay, specialist switching, en team chat werken ALLEEN met `npx tsx server.ts`
- Voor pure onboarding UI testing (Phase 1-4) is `npm run dev` voldoende
- Voor Phase 5 wiki synthese en overlay integratie heb je `npx tsx server.ts` nodig

### 4. HMR breekt SSE streams
Next.js Hot Module Replacement triggert wanneer bestanden wijzigen op schijf. Tijdens de 7-13 min wiki synthese kan dit de SSE stream breken → page reload → nieuwe seed-documents request. **Guard**: idempotent seeding (docs ≥800w worden geskipt). **Detectie**: server log toont `⏭ skipped` entries bij re-run.

### 5. localStorage solarif-setup key
De zustand store persisteert in `localStorage.getItem('solarif-setup')`. Bij een schone test MOET je `localStorage.clear()` doen, anders hervat de flow bij de laatste stap i.p.v. het begin. De store bevat de scrapeData (~200KB voor Driftawave) — bij grote websites kan localStorage vol raken (5MB limit).

### 6. Scrape API is polling, NIET SSE
De crawl API gebruikt:
- `POST /api/admin/crawl` → retourneert `{ crawlId }` immediately
- `GET /api/admin/crawl?id=xxx&after=N` → retourneert `{ events, done, total }`
De StepScrape pollt elke 600ms. De oude code probeerde het als SSE stream te lezen — dat was de bug die "Website wordt bekeken..." zonder progressie veroorzaakte.

### 7. Specialist step key={charId} vereist
Zonder `key` prop op `<SpecialistStep>` recycleert React de component instance bij character wisseling. De interne state (fieldValues, acceptedFields) blijft van de vorige specialist. **Symptoom**: Lisa toont Alex's velden. **Fix**: `key={charId}` forceert een remount.

### 8. getNextSpecialist zustand timing
Na `s.completeSpecialist(charId)` is de store state niet direct beschikbaar voor `s.getNextSpecialist()` in dezelfde synchrone keten. **Fix**: bereken de volgende specialist inline met een `doneSet` i.p.v. de store getter.

### 9. employeeCount type mismatch
`BrandConfig.employeeCount` is `Int?` in Prisma. De onboarding stuurt "1-5" als string → Prisma crash. **Fix**: `parseEmployeeCount()` helper die het eerste getal uit de string haalt.

### 10. StepFirstAction router.push werkt niet
De `/setup` route zit buiten het app layout met sidebar. `router.push('/chat')` navigeert client-side maar het layout wisselt niet. **Fix**: `window.location.href` voor hard navigate.

## Error Herkenning Patronen

| Server Log | Betekenis | Actie |
|---|---|---|
| `[onboarding] ✗ LLM failed` | Rate limit of API key probleem | Check ProviderConnection + API key geldigheid |
| `[onboarding] ⏭ skipped` | Document al ≥800w in DB | Normaal bij re-run — idempotent guard werkt |
| `Missing Authentication` | Stale JWT na DB reset | Browser cookies clearen, opnieuw inloggen |
| `employeeCount: Invalid value` | String waar Int verwacht | parseEmployeeCount() helper mist of broken |
| `Execution context was destroyed` | Page reload tijdens JS evaluate | HMR of timeout — browse commando opnieuw |
| `Setup already completed` | User bestaat al in DB | Login i.p.v. create, of DB resetten + server restart |
| `WebSocket connection failed` | HMR websocket dropt | Normaal in dev mode — geen actie nodig |
| Lege chat bubbles | stale userId in JWT | DB reset → cookies clearen → opnieuw inloggen |
| `overlay:switch-specialist` geen response | Socket.IO niet verbonden | Check of server met `npx tsx server.ts` draait |

## Architecturale Beslissingen + WAAROM

### Waarom één overlay i.p.v. aparte pagina per specialist?
De Co-CEO overlay (`components/co-ceo/`) was al gebouwd met Socket.IO real-time chat, function calling (16 functies), en workspace awareness. Door de specialist analyse via hetzelfde overlay te doen, hergebruiken we de complete infrastructure: auth (JWT via Socket.IO middleware), LLM streaming, function calls, en character switching. Een aparte pagina per specialist zou ALLES opnieuw moeten bouwen.

### Waarom zustand + localStorage i.p.v. backend-only state?
Crash recovery. Als de browser crasht of de gebruiker sluit, hervat de flow exact waar hij was. De backend (CompanyIntelligence) is de source of truth voor DATA, maar de flow POSITIE (welke stap, welke specialists klaar) leeft in de client. Backend sync bij elke fase-overgang als backup.

### Waarom sequentieel specialist-voor-specialist?
Elke specialist BOUWT VOORT op de vorige. Lisa refereert aan Alex's bedrijfsprofiel. Sanne gebruikt Lisa's tone of voice. Max gebruikt Sanne's ICP. Victor sluit af met het grote plaatje. Parallel zou dit breken — de context zou incompleet zijn.

### Waarom scrapeData dubbel opslaan (store + backend)?
De store heeft het nodig voor de specialist stappen (overlay context injection). De backend heeft het nodig voor de wiki document synthese (LLM calls). De store is vluchtig (page reload = weg als localStorage vol is), de backend is persistent.

### Waarom idempotent seeding?
HMR, browser refresh, timeout — elke onderbreking triggert een re-run. Zonder idempotent check = dubbele LLM kosten (~$0.50 per volledige run). Met check: bestaande docs ≥800w worden instant geskipt. De UI toont ze direct als "done" via het `skipped` SSE event.

### Waarom parallel batches van 2 (niet 4 of 8)?
Rate limiting. Anthropic API heeft ~60 RPM voor Sonnet. 8 parallelle calls = 8 requests in <1s = mogelijk rate limited. 2 tegelijk is een veilige balans: ~2x sneller dan sequentieel, geen rate limit risico.

## BrandConfig Sync Keten (GEVAARLIJK)

```
CompanyIntelligence
    ↓ generate-workspace route
BrandConfig velden worden gevuld:
    companyName      ← ci.identity.companyName
    branch           ← ci.identity.branche
    subBranch        ← ci.identity.subBranche
    region           ← ci.identity.location
    targetAudience   ← ci.customers.idealCustomer
    toneOfVoice      ← ci.brand.toneOfVoice (array → string)
    coreValues       ← ci.identity.coreValues (JSON)
    services         ← ci.product.additionalServices (JSON)
    usps             ← ci.identity.usp (JSON)
    valueProposition ← ci.identity.usp
    businessProfile  ← JSON.stringify(ci) (volledige backup)
    websiteUrl       ← ci.websiteUrl
    ↓ Soul System
assembleSystemPrompt(characterId, userId) leest BrandConfig
    ↓ injecteert CompanyContext in ELKE character prompt
    ↓
Alle 16 AI characters weten over het bedrijf
```

**ALS DEZE SYNC FAALT**: alle characters verliezen bedrijfscontext. Ze weten niet hoe het bedrijf heet, wat de branche is, of wat de tone of voice is. De chat antwoorden worden generiek.

**Hoe te testen**: na workspace generatie, query `BrandConfig` en verifieer dat ALLE bovenstaande velden gevuld zijn. Check dan `assembleSystemPrompt('alex', userId)` en zoek naar de bedrijfsnaam in de output.
