---
name: cocreators-onboarding-test
description: Test de volledige COCREATORS deterministic onboarding pipeline end-to-end als pen tester + QA engineer + performance engineer. Gebruik bij "test onboarding", "testing", "QA onboarding". Architectuur V2.1 (2026-04-14): 12 vaste bron-documenten + 8 specialist analyses + scraper enrichment (social URLs, contact info, content-blocks, asset download, BrandConfig sync).
allowed-tools: Bash Read Grep Glob Agent
---

# COCREATORS Onboarding — Pen Test / QA / Performance Test Suite (V2.1)

## 🚨 DIT IS PRODUCTION TESTING

**Dit is geen demo, geen oefening, geen "laten we kijken of het werkt".**

Dit is de test die bepaalt of echte betalende klanten morgen een werkend product krijgen.
Elke shortcut, elke "ik fix het even" tijdens de test, elke aanname — is een bug die
later op een echte klant crashed.

**De regels zijn absoluut:**
- ❌ Geen hallucinaties ("ik denk dat het werkt")
- ❌ Geen zelf-bemoeien tijdens het proces
- ❌ Geen workarounds om iets "toch" werkend te krijgen
- ❌ Geen aannames over "dat is wel goed"
- ✅ Alleen observeren, documenteren, rapporteren
- ✅ Bugs VINDEN, niet verbergen
- ✅ Eerlijk zijn over wat kapot is
- ✅ FAIL is een legitiem resultaat — sterker nog, FAIL is WAARDEVOL

**Als je tijdens deze test denkt:**
- "Even snel deze bug fixen" → STOP. Documenteer. Ga door.
- "Misschien werkt het als ik opnieuw klik" → STOP. Dat is het eindresultaat.
- "Laat me de DB even checken/fixen" → STOP. Gebruiker kan dat ook niet.
- "Dit is een bekende bug, sla ik over" → STOP. Dat is exact wat we moeten vinden.

**Als je test vastloopt:** dat IS het resultaat. Rapport schrijven. Dan pas fixen. Dan nieuwe clean test.

---

## ⛔ HARDE TESTDISCIPLINE — NIET ONDERHANDELBAAR

Je test als **echte gebruiker**. Een echte gebruiker heeft:
- ❌ Geen DB access
- ❌ Geen file editor
- ❌ Geen server restart knop
- ❌ Geen `npm run dev` terminal
- ❌ Geen git access
- ❌ Geen API tokens voor directe endpoint calls

### Wat NOOIT mag tijdens een test:

1. **GEEN file edits.** Als je een bug ziet in de code, documenteer het. Fix het NIET.
   Waarom: HMR breekt SSE streams. Files editen tijdens een test = je test je eigen fix, niet de werkelijkheid.

2. **GEEN DB manipulaties tijdens de flow.** Geen `prisma.update()`, geen dedupe scripts, geen manuele CI section fills. De test draait op wat de UI doet.
   Waarom: Als de UI faalt om data op te slaan, is dat een BUG die gevonden moet worden. Niet een inconvenience die je bypass.

3. **GEEN direct API calls om rond de UI te gaan.** Geen curl POST naar seed-documents, geen fetch() om retries te triggeren. Alleen klikken in de browser.
   Waarom: De gebruiker kan dat ook niet. Als de UI vastloopt, is dat wat we moeten oplossen.

4. **GEEN server restart, GEEN DB reset tijdens de test.** De reset gebeurt EENMAAL aan het begin. Daarna: kijken wat er gebeurt.

5. **GEEN retry clicks om iets werkend te krijgen.** Als de UI zegt "Verder" en het werkt niet, documenteer dat. Probeer niet 5 keer om het "toch" werkend te krijgen.

### Wat je WEL doet bij problemen:

1. **Observeer** — screenshot, text content, network log, console errors
2. **Documenteer** — timestamp + wat je zag + wat je verwachtte
3. **Ga door OF stop** — als de flow letterlijk niet verder kan, stop de test met die status als eindresultaat. Dat IS het resultaat.
4. **Analyseer POST-TEST** — pas nadat de hele test gedaan is, ga je bugs fixen

### De enige uitzondering:

Pre-flight setup vóór de test start:
- DB reset + schema push
- localStorage.clear()
- Browser cookies clear als JWT stale is
- Server status check

Zodra je op "Account aanmaken" klikt: **HANDS OFF tot de flow compleet afgerond of vastgelopen is.**

### Timer regel (verplicht)

Bij de **eerste klik** ("Account aanmaken") → **start timer**:
```bash
TEST_START=$(date +%s)
echo "Test started at $(date '+%H:%M:%S')"
```

Bij **success** (first-action cards zichtbaar + `onboardingCompleted=true`) OF **fail** (flow loopt vast, niet verder) → **stop timer**:
```bash
TEST_END=$(date +%s)
ELAPSED=$((TEST_END - TEST_START))
echo "Test ended at $(date '+%H:%M:%S') — duur: $((ELAPSED / 60))m $((ELAPSED % 60))s"
```

**Regels voor de timer**:
- Start ALTIJD bij "Account aanmaken" klik (eerste user action), niet bij pre-flight
- Stop bij success (docs klaar + CTA zichtbaar) OF bij fail (gebruiker kan niet verder)
- Documenteer elapsed tijd in de scorecard als primaire metric
- Hard cap: als elapsed >15 min en flow loopt nog steeds → markeer als FAIL met reden "exceeded 15min cap"

**Waarom deze timer?**
- De echte test-metric is "hoeveel minuten kost dit de gebruiker"
- Cap van 15 min zit al in de architectuur — dit verifieert het in praktijk
- Per-fase timing doet er niet toe voor de gebruiker; totaal wel

### UX perspectief — test als echte gebruiker via gstack-browse

Je bent niet alleen QA. Je bent ook een eerste-keer gebruiker die net heeft aangemeld.
Bij ELKE scherm vraag je jezelf af:

#### 1. Is het overzichtelijk?
- Kun je in 3 seconden zien wat je moet doen?
- Zit de primaire actie op de juiste plek (rechts, duidelijk, niet verstopt)?
- Is er visuele hiërarchie (titel > uitleg > CTA)?
- Niet te veel keuzes tegelijk?

#### 2. Klopt de tekst?
- Nederlands B1 niveau (geen jargon)?
- Typefouten?
- Consistent gebruik van "je" vs "u"?
- Geen developer-speak ("error", "failed", "500") zichtbaar voor gebruiker?
- Knop labels match de actie die ze doen?

#### 3. Is het GEEN black box?
- Weet de gebruiker wat er nu gebeurt (niet alleen "laden...")?
- Zie je WAT wordt gedaan (bijv. "Homepage analyseren" i.p.v. alleen spinner)?
- Bij async processen: voortgangsindicator met INHOUD, niet alleen %?
- Duur zichtbaar/geschat bij wachtacties >30s?

#### 4. Zijn er fallbacks bij errors?
- Bij netwerk fail: retry knop of duidelijke instructie?
- Bij leeg resultaat: wat te doen ("ga terug", "probeer andere URL")?
- Bij timeout: UI toont timeout + optie om door te gaan?
- Bij ontbrekende data: "aanvullen later" link/uitleg?
- Is er ALTIJD een pad naar het eindresultaat, ook bij gedeeltelijke mislukking?

#### 5. Krijg je confidence?
- Vertrouw je dat je data veilig is na elke stap?
- Zie je dat je voortgang bewaard blijft (resume mogelijk)?
- Wordt helder gecommuniceerd wat AI doet vs jijzelf moet doen?
- Zie je aan het einde WAT er opgebouwd is (niet alleen "klaar!")?

#### 6. Visuele details (check per scherm via screenshot + snapshot)
- `$B screenshot` per scherm
- Check: character avatars correct en in goede kleur?
- Check: progress indicators accuraat?
- Check: knoppen zijn enabled/disabled in juiste state?
- Check: geen console errors zichtbaar (`$B console --errors`)?
- Check: geen broken images, missing assets?
- Check: responsive gedrag via `$B viewport 390x812` (mobiel)?

### Bij ELKE fase log je UX bevindingen

Voor elke fase in de test → noteer in de bevindingen:
```
Phase X — [naam]
UX:
  + [wat werkt goed]
  - [wat verwart / ontbreekt / klopt niet]
  ? [wat zou ik als gebruiker vragen]
```

Dit staat naast de technische score. Een technisch PASS kan UX FAIL zijn.

### Waarom deze regels?

Als je tijdens een test fixes doet, test je niet meer de user experience. Je test je eigen workarounds.

Voorbeeld uit test 2026-04-14 (Driftawave V2):
- Tijdens wiki synthesis editte ik 3 files (typo + startedRef + status endpoint)
- HMR brak de SSE stream
- UI toonde "Workspace klaar!" met 1/8 docs
- Ik "fixte" het met direct API calls en DB dedupe
- Resultaat: ik ontdekte WEL dat de SSE break een bug was, maar ik dek het ook zelf toe
- Een echte gebruiker had dit probleem NIET kunnen oplossen

Beter had ik de test laten kapotgaan, het rapport geschreven, en daarna gefixt. Dan was de fix getest in een nieuwe clean run.

## Mindset

Je bent DRIE rollen tegelijk:
1. **Pen Tester** — zoek naar wat BREEKT. Edge cases, race conditions, cap overflow, stale state.
2. **QA Engineer** — verifieer dat elke stap DOET wat het moet doen. Niet "het rendert" maar "de 12 source docs + 8 wiki docs staan correct in de DB".
3. **Performance Engineer** — meet ALLES. Timing per fase, per round, per specialist. Word counts, cap hits, retry attempts.

**Wat je NIET bent:**
- ❌ Een developer die bugs on-the-fly fixed
- ❌ Een admin met DB/server toegang
- ❌ Een helpdesk medewerker die workarounds vindt

**GEEN aannames. GEEN vooraf bepaalde focuspunten.** Elke test kijkt fris.

## Architectuur (V2 — 2026-04-14)

Deterministische pipeline, geen AI in flow control:

```
FASE 1  Account + Provider + URL           [user-paced]
FASE 2  CEO keuze + Team reveal            [~25s]
FASE 3a Scrape (Playwright + caps)         [≤180s hard cap]
FASE 3b Review (read-only, no forms)       [gebruiker klikt bevestigen]
   ├── seed-sources auto-trigger → 12 vaste source docs
FASE 4  Team selectie                      [~10s]
FASE 5a Workspace generatie                [~30s]
FASE 5b Wiki synthesis (5 rounds, 8 docs)  [≤600s hard cap]
FASE 5c First action                       [instant]
```

**De 12 vaste source documents** in `/Kennisbank/Website/`:
```
01-bedrijf-profiel.md     ← Company (homepage)
02-bedrijf-over-ons.md    ← About (excl. /team)
03-bedrijf-team.md        ← About met /team in URL
04-aanbod-diensten.md     ← Services
05-aanbod-prijzen.md      ← Pricing
06-aanbod-cases.md        ← Portfolio
07-klant-faq.md           ← FAQ
08-klant-contact.md       ← Contact
09-klant-reviews.md       ← Portfolio met testimonial/review/case
10-content-blog.md        ← Blog (10 meest recente)
11-legal-documenten.md    ← Legal
12-overig-pagina.md       ← Other
```

**De 8 specialist analyses** in `/Wiki/Company/` (+ mirror in `/Onboarding/Analyse/`):
```
bedrijfsprofiel.md    (Alex)    round 1 → bronnen: 01, 02, 03
brand-identity.md     (Lisa)    round 2 → bronnen: 01, 02 + assets
doelgroep-groei.md    (Sanne)   round 2 → bronnen: 01, 04, 09
klantinzicht.md       (Sophie)  round 3 → bronnen: 07, 09, 08
product-analyse.md    (Tom)     round 3 → bronnen: 04, 06, 05
sales-playbook.md     (Max)     round 4 → bronnen: 04, 05, 08
operations-handboek.md (Mark)   round 4 → bronnen: 02, 06, 10
groei-dashboard.md    (Victor)  round 5 → synthese uit 7 vorige
```

## Referentie Documenten

- [Flow architectuur + alle routes](references/flow-architecture.md)
- [Variabelen, state, Prisma model](references/variables-state.md)
- [Specialist documenten specificatie](references/specialist-documents.md)
- [Performance benchmarks](references/performance.md)
- [Quick start + gotchas + error patronen](references/operations.md)

Lees de VORIGE test: `docs/tests/README.md` voor de laatste scorecard.

## Quick Start — Van Nul naar Testing

**Pre-flight alleen (VOOR je start):**

```bash
# 1. Repo root (ALTIJD — gstack-browse werkt alleen vanuit hier)
cd /Users/christianbleeker/Desktop/cocreators

# 2. Check server
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/

# 3. Als server niet draait — doe dit VOOR de test:
cd app && npm run dev &    # voor pure onboarding UI
# OF:
cd app && npx tsx server.ts &   # voor Socket.IO features

# NA deze pre-flight: GEEN server restart meer, ook niet bij problemen.

# 4. gstack-browse klaarzetten
B=".claude/skills/gstack-browse/dist/browse" && $B status

# 5. DB cleanen (behoudt user + provider key):
cd app && node -e "
const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
(async()=>{
  // Delete all onboarding-generated content
  await p.knowledgeFile.deleteMany({where:{OR:[
    {category:'wiki'},
    {category:'website-source'},
    {path:{startsWith:'/Onboarding/'}},
    {path:{startsWith:'/Wiki/'}},
    {path:{startsWith:'/Kennisbank/Website/'}},
  ]}});
  await p.companyIntelligence.deleteMany();
  await p.brandConfig.updateMany({data:{
    branch:null,subBranch:null,region:null,targetAudience:null,
    toneOfVoice:null,coreValues:null,services:null,usps:null,
    valueProposition:null,businessProfile:null,websiteUrl:null,
  }});
  await p.user.updateMany({data:{onboardingCompleted:false,onboardingStep:null}});
  console.log('DB clean');
})().finally(()=>p.\$disconnect());
"

# 6. Browser state clearen:
$B js "localStorage.clear(); 'cleared'"
$B goto http://localhost:3000/setup
```

Test account: `admin@driftawave.com` / `admin123`
API key: Anthropic (in ProviderConnection of .env)
Test website: `https://driftawave.com` (38 pagina's)

## Test Protocol

### Stap 1 — Phase 1: Account + Provider + URL (8 punten)

| # | Check | Methode |
|---|---|---|
| 1.1 | Account form rendert | `$B snapshot -i` → 3 velden + Account aanmaken |
| 1.2 | Account aanmaken werkt (of login bestaand) | Fill + click + DB query |
| 1.3 | Provider grid rendert met OAuth + API key opties | `$B snapshot -i` |
| 1.4 | Provider verbinden werkt (of al verbonden) | Fill API key of skip |
| 1.5 | URL input rendert met "Start handmatig" link | `$B snapshot -i` |
| 1.6 | URL → Phase 2 transitie | Fill + click + check volgende stap |
| 1.7 | **SECURITY**: Wachtwoord niet in localStorage | `$B js "localStorage"` check |
| 1.8 | **SECURITY**: API key niet in client state | Check store serialization |

### Stap 2 — Phase 2: CEO Keuze + Team Reveal (6 punten)

| # | Check | Methode |
|---|---|---|
| 2.1 | Alex + Linn cards renderen | `$B snapshot` |
| 2.2 | CEO keuze persists in BrandConfig.selectedCoFounder | DB query |
| 2.3 | Team reveal auto-advances (of skip werkt) | Check `Start met je AI team` enabled |
| 2.4 | "Start met je AI team" enabled na reveal | `$B snapshot -i` |
| 2.5 | Transitie naar Phase 3 scrape | Check h1 / text |
| 2.6 | **UX**: Avatars renderen zonder broken images | Screenshot + visual check |

### Stap 3 — Phase 3a: Scrape met HARDCODED CAPS (12 punten)

| # | Check | Methode |
|---|---|---|
| 3.1 | Activity log met timestamps | `$B text` |
| 3.2 | Per-pagina `[idx/total] ✓ Titel → Categorie` | Parse log |
| 3.3 | Geen dubbele "Website ontdekken" entry (startedRef guard) | Count entries |
| 3.4 | 3-segment progress bar zichtbaar | UI check |
| 3.5 | scrapeData → CompanyIntelligence.scrapeData | DB query pages count |
| 3.6 | "Verder met je team" button | `$B snapshot -i` |
| 3.7 | **PERF**: Scrape <180s (hard cap) | Meet duur |
| 3.8 | **CAP**: Max 60 pagina's totaal gescraped | DB count |
| 3.9 | **CAP**: Blog max 10 pagina's (bij grote website) | Filter DB on category |
| 3.10 | **CAP**: Circuit breaker triggert bij 10 consecutive fails | Test met 404-rijke URL |
| 3.11 | **EDGE**: Website onbereikbaar → graceful fallback | Test met fake URL |
| 3.12 | **EDGE**: Thin website (<3 pages) → edge mode | Test met minimalistische site |

### Stap 4 — Phase 3b: Review + Seed Sources (10 punten)

| # | Check | Methode |
|---|---|---|
| 4.1 | ReviewStep rendert (geen 8 specialist formulieren meer) | `$B text` → geen "Bedrijfsnaam*" etc. |
| 4.2 | seed-sources auto-triggert op mount | Server log `[onboarding] Seed sources started` |
| 4.3 | 12 vaste source docs aangemaakt in DB | `SELECT * FROM KnowledgeFile WHERE path LIKE '/Kennisbank/Website/%'` |
| 4.4 | Elke doc heeft correcte filename (01-12 prefix) | DB filter |
| 4.5 | Lege categorieën = placeholder content (niet ontbreken) | DB content check |
| 4.6 | Summary stats tonen (pagina's, docs, woorden, assets) | `$B text` |
| 4.7 | "Bevestig en bouw mijn bedrijf" button zichtbaar | `$B snapshot -i` |
| 4.8 | Brand assets preview (logo + kleuren + fonts) | `$B text` check |
| 4.9 | Klik → Phase 4 team-select | Check volgende stap |
| 4.10 | **IDEMPOTENT**: Re-run laat unchanged docs zien (geen dubbel werk) | Re-trigger API |

### Stap 4b — V2.1 Enrichment (12 punten)

**Context**: V2.1 voegt per-page browser-script enrichment toe aan de Playwright crawl. Verwacht wordt dat social URLs, contact-info (email/phone/adres/KvK/BTW), content-blocks (FAQ/pricing/testimonials) en gedownloade assets (logo/hero/OG) worden geaggregeerd. Server log bij succes: `[crawler] enrichment aggregated: social=N, emails=N, phones=N, addresses=N, kvk=0|1, btw=0|1, faq=N, pricing=N, testimonials=N, assetsDownloaded=N`.

| # | Check | Methode |
|---|---|---|
| 4.11 | **Crawler log**: `[crawler] enrichment aggregated:` verschijnt na crawl | grep server log |
| 4.12 | **Social URLs** aangetroffen (≥1 platform als website links heeft) | Server log social=N + `scrapeAssets.branding.socialLinks` JSON |
| 4.13 | **Emails** aangetroffen (≥1 als website mailto: heeft) | Server log emails=N + check in 08-klant-contact.md content |
| 4.14 | **Phones** aangetroffen (≥1 als website tel: heeft) | Server log phones=N |
| 4.15 | **Adres** aangetroffen (≥1 als website schema.org LocalBusiness of NL adres heeft) | Server log addresses=N |
| 4.16 | **KvK/BTW** aangetroffen (optional — NL bedrijfssite) | Server log + regex check |
| 4.17 | **Content-blocks**: FAQ / pricing / testimonials gevonden als website die heeft | Server log counters |
| 4.18 | **Asset download**: `[crawler] downloaded N homepage assets` log | grep server log |
| 4.19 | **Asset persistence**: `[onboarding] ✓ N new binary asset(s) persisted` | grep + DB `/Onboarding/Website Assets/` count |
| 4.20 | **08-klant-contact.md** bevat "Gestructureerde contactgegevens" sectie (als contact info gevonden) | DB content LIKE check |
| 4.21 | **08-klant-contact.md** bevat "Social media" sectie (als social gevonden) | DB content LIKE check |
| 4.22 | **Script error resiliency**: crawler abort NOOIT op script-fail | Check voor `[crawler] asset-discovery failed` warnings zonder crash |

### Stap 5 — Phase 4: Team Selectie (4 punten)

| # | Check | Methode |
|---|---|---|
| 5.1 | Agent cards met toggles renderen | `$B screenshot` |
| 5.2 | Geanalyseerde agents zijn default geselecteerd | Count selected |
| 5.3 | Toggle werkt | Click + verify |
| 5.4 | "Workspace bouwen" → Phase 5 | Click + verify |

### Stap 6 — Phase 5a: Workspace Generatie (5 punten)

| # | Check | Methode |
|---|---|---|
| 6.1 | 7 workspace stappen zichtbaar | `$B text` |
| 6.2 | Progress 0% → 50% | Poll |
| 6.3 | Stappen worden groen (branding, afdelingen, etc.) | `$B text` |
| 6.4 | BrandConfig velden gevuld (companyName, colors, fonts) | DB query |
| 6.5 | **SERVER LOG**: `[onboarding] generate` entries | Server console |

### Stap 6b — BrandConfig Sync V2.1 (7 punten)

**Context**: Test 2026-04-14 (cocreators-hands-off) identificeerde BrandConfig sync als launch blocker — `companyName` stale, `websiteUrl`/`toneOfVoice` null, `branch` = "overig". V2.1 fix: `seed-sources` route schrijft BrandConfig velden uit scraper output via `syncBrandConfig()`. Server log bij succes: `[onboarding] ✓ BrandConfig updated (…fields…)`.

| # | Check | Methode |
|---|---|---|
| 6b.1 | `BrandConfig.companyName` matcht websitedata (niet stale "Driftawave") | `SELECT companyName FROM BrandConfig` |
| 6b.2 | `BrandConfig.websiteUrl` gevuld | DB query, mag NIET null zijn |
| 6b.3 | `BrandConfig.toneOfVoice` gevuld (uit headings + meta description) | DB query |
| 6b.4 | `BrandConfig.logo` gevuld met `/Onboarding/Website Assets/logo.*` pad OF externe URL | DB query |
| 6b.5 | `BrandConfig.primaryColor` en `secondaryColor` uit website-kleuren | DB query, mag niet default blauw/donker blijven als website andere kleuren heeft |
| 6b.6 | `BrandConfig.businessProfile` gevuld uit OG description | DB query |
| 6b.7 | Server log `[onboarding] ✓ BrandConfig updated (...)` aanwezig | grep logs |

### Stap 7 — Phase 5b: Wiki Synthesis (5 ROUNDS, 15 punten)

| # | Check | Methode |
|---|---|---|
| 7.1 | Event `start` met totalSpecialists=8, rounds=5 | SSE event |
| 7.2 | Round 1 (Alex alleen) draait eerst | `round-start` event |
| 7.3 | Round 2 (Lisa + Sanne parallel) | Check parallel generation |
| 7.4 | Round 3 (Sophie + Tom parallel) | Check events |
| 7.5 | Round 4 (Max + Mark parallel) | Check events |
| 7.6 | Round 5 (Victor alleen) | Check events |
| 7.7 | Alle 8 documenten klaar | DB query `/Wiki/Company/` count |
| 7.8 | Elk document ≥800 woorden | DB wordCount check |
| 7.9 | Mirror docs in `/Onboarding/Analyse/` (8x) | DB query |
| 7.10 | **PERF**: Totaal <600s (hard cap) | Meet duur |
| 7.11 | **IDEMPOTENT**: Docs ≥800w worden geskipt | Re-trigger + check skip event |
| 7.12 | **FALLBACK**: Bij LLM failure → template fallback (doc bestaat alsnog) | Test met broken API key |
| 7.13 | **RECOVERY**: SSE break → status endpoint + auto-retry | Simuleer HMR break |
| 7.14 | **CONSTRAINED**: Specialist gebruikt alleen toegewezen bronnen | Read docs, check citations |
| 7.15 | **NO HALLUCINATION**: Docs bevatten "Niet vermeld op website" voor lege secties | Content check |

### Stap 8 — Phase 5c: Eerste Actie (5 punten)

| # | Check | Methode |
|---|---|---|
| 8.1 | 4 actie cards (Chat, Projecten, Kennisbank, CRM) | `$B text` |
| 8.2 | Navigatie werkt (hard navigate naar /knowledge etc.) | Click + `$B url` |
| 8.3 | Wiki zichtbaar in /knowledge → Wiki → Company | Navigate + verify |
| 8.4 | Source docs zichtbaar in /knowledge → Kennisbank → Website | Navigate + verify |
| 8.5 | User.onboardingCompleted = true | DB query |

### Stap 9 — Document Kwaliteit per specialist (8 × 8 = 64 punten)

Voor elk van de 8 wiki documenten:

| # | Check |
|---|---|
| D.1 | Citeert letterlijk website tekst met blockquote + bron-filename |
| D.2 | Noemt alleen concrete data uit toegewezen bronnen (geen verzinsels) |
| D.3 | Volgt de template exact (alle secties aanwezig) |
| D.4 | ≥800 woorden |
| D.5 | Geen `{{placeholder}}` of `[TODO]` markers |
| D.6 | "Niet vermeld op de website" voor ontbrekende data |
| D.7 | Bouwt voort op vorige specialists (context gebruikt) |
| D.8 | Actionable aanbevelingen in "Aanbevelingen voor het AI team" sectie |

### Stap 10 — Server Logging Audit (7 punten)

**VERPLICHT vóór test**: dev server draait met output naar `/tmp/cocreators-logs/server.log`.

```bash
# Pre-flight (als nog niet actief):
pkill -f "next-server" 2>/dev/null; pkill -f "next dev" 2>/dev/null; sleep 2
mkdir -p /tmp/cocreators-logs
cd app && nohup npm run dev > /tmp/cocreators-logs/server.log 2>&1 &
sleep 10 && curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/  # verwacht 307

# Capture test-start marker om later sinds-test-start regels te isoleren:
date '+%Y-%m-%d %H:%M:%S' > /tmp/cocreators-logs/test-start-marker

# Tijdens test: tail -f /tmp/cocreators-logs/server.log | grep -E "[onboarding]|[crawler]|error|warn"

# NA test: lees server log als extra data-input:
#   - isoleer regels sinds test-start
#   - grep op kernpatronen
#   - neem bevindingen op in scorecard sectie "Server log analyse"
```

| # | Check | Grep patroon | Verwachte output |
|---|---|---|---|
| 10.1 | `[onboarding] ── Seed sources started ──` | `grep "Seed sources started"` | 1 regel |
| 10.2 | Source docs per stuk | `grep "\[onboarding\] ✓ 0"` | 12 ✓ of ↻ regels |
| 10.3 | `[onboarding] ── Wiki synthesis started ──` | `grep "Wiki synthesis started"` | 1 regel (eventueel 2 bij retry) |
| 10.4 | `[onboarding] specialists — N already done` | `grep "specialists —"` | toont split done/insufficient/generate |
| 10.5 | Per specialist: `✓ file (Name): Nw in Xs [status]` of `⏭ file: insufficient data` | `grep -E "✓\|⏭\|✗"` | 8 regels totaal |
| 10.6 | `[onboarding] ── Wiki synthesis complete ──` met stats | `grep "Wiki synthesis complete"` | 1 regel per run |
| 10.7 | Geen sensitive data (API keys, passwords) | `grep -iE "sk-\|bearer\|password"` | 0 matches |

### Manual Tracking Mode (per 2026-04-14 einde sessie)

**Wanneer**: als Chris expliciet zegt "ik ga zelf testen" of "manueel testen" of "ik klik, jij tracked". Dit vervangt gstack-browse met Chris-aan-het-stuur + Bob-kijkt-mee-via-server-log.

**Setup**:

```bash
# 1. Fresh server (geen stale HMR state)
pkill -f "next-server|tsx server.ts"
sleep 3
cd app && nohup npx tsx server.ts > /tmp/cocreators-logs/server.log 2>&1 &

# 2. Wacht tot ready
sleep 15 && curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/setup  # 200

# 3. DB clean voor fresh onboarding
cd app && node -e "
const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
(async()=>{
  await p.knowledgeFile.deleteMany({where:{OR:[
    {category:'wiki'},{category:'website-source'},
    {path:{startsWith:'/Onboarding/'}},{path:{startsWith:'/Wiki/'}},{path:{startsWith:'/Kennisbank/Website/'}},
  ]}});
  await p.companyIntelligence.deleteMany();
  await p.brandConfig.updateMany({data:{
    branch:null,subBranch:null,region:null,targetAudience:null,
    toneOfVoice:null,coreValues:null,services:null,usps:null,
    valueProposition:null,businessProfile:null,websiteUrl:null,
    companyName:'TEST',
  }});
  await p.user.updateMany({data:{onboardingCompleted:false,onboardingStep:null,skippedOnboardingSteps:null}});
  console.log('RESET done');
})().finally(()=>p.\$disconnect());
"

# 4. Test-start marker voor log-isolation
date '+%Y-%m-%d %H:%M:%S' > /tmp/cocreators-logs/test-start-marker
```

**Wat Bob tracked tijdens de test** (parallel streams):

```bash
# Terminal A — full tail (alle requests)
tail -f /tmp/cocreators-logs/server.log

# Terminal B — alleen onboarding/crawler events
tail -f /tmp/cocreators-logs/server.log | grep -E "\[onboarding\]|\[crawler\]|\[turn-executor\]|\[socket\]|POST /api/onboarding|chat:stop|interrupted"

# Terminal C — errors only
tail -f /tmp/cocreators-logs/server.log | grep -iE "error|aborted|failed|timeout|429|5\d\d"
```

**Per klik/actie van Chris**:
1. Bob ziet HTTP POST/GET in log (bijv. `POST /api/onboarding/intelligence 201`)
2. Bob rapporteert aan Chris wat de server deed
3. Bob checkt DB state na elke significante actie:
   ```bash
   node -e "const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();(async()=>{
     const w = await p.knowledgeFile.count({where:{category:'wiki'}});
     const s = await p.knowledgeFile.count({where:{path:{startsWith:'/Kennisbank/Website/'},type:'FILE'}});
     const b = await p.brandConfig.findFirst();
     console.log('Wiki:',w,'Source:',s,'Brand:',b?.companyName,b?.websiteUrl);
   })().finally(()=>p.\$disconnect());"
   ```

**Voor LLM-calls specifiek**:
- Elke `generateText` / `streamText` call in de pipeline logt als `[onboarding] ✓ filename (Name): Nw in Xs [status]`
- Tokens per call: **moet nog gebouwd worden** in `turn-executor.ts` — voeg `console.log('[turn-executor] tokens:', usage)` toe post-stream
- Streaming chunks: zichtbaar als per-chunk `chat:response` events in Socket.IO debug (requires flag)

**Anti-patterns die Bob moet vermijden tijdens manual mode**:
- ❌ Code wijzigen tijdens de test (HMR pusht naar Chris's browser, kan verwarring geven)
- ❌ Server restarten mid-test (kapt background synthesis)
- ❌ DB manipuleren mid-test (hands-off regel)
- ❌ Ad-hoc "cosmetic" fixes zonder root cause (maakt echte bugs onvindbaar)
- ❌ "Het werkt vast" zonder log-bewijs

**Wat Bob WEL doet**:
- Rapporteer elke 30s wat server log toont
- Correleer UI-state (wat Chris ziet) met server log (wat backend doet)
- Bij inconsistentie: "Chris ziet X, server log toont Y — mismatch, root cause onderzoek"
- Bij LLM-call: "Alex call gestart [timestamp] — wacht op response"
- Bij LLM-complete: "Alex Nw in Xs, success/partial/failed"
- Bij error: "ERROR [timestamp]: [exact error] — stop, analyseer root cause"
- Post-test: volledige scorecard + log-analyse zoals Stap 10b

**Wanneer overstappen van hands-off gstack-browse naar manual mode**:
- Als gstack-browse element refs stale worden bij snelle flows
- Als Chris zelf wil klikken om UX te ervaren
- Als fix verify is nodig na wijziging
- Als "het voelt te snel" of "te traag" — Chris is de enige subjective-tijd-judge

---

### Stap 10b — Server Log Diepte-analyse (extra data-input, verplicht)

**Na elke hands-off test run**: de server log bevat de ground truth over wat er in de backend gebeurde. Deze moet als extra bron worden gebruikt om de scorecard te onderbouwen. UI-observaties kunnen misleidend zijn (zoals "Victor schrijft..." terwijl backend al fallback saved).

Verplichte analyse per test:

```bash
LOG=/tmp/cocreators-logs/server.log
START=$(cat /tmp/cocreators-logs/test-start-marker)

# 1. Isoleer alleen regels sinds test start (werkt zolang awk timestamp herkent)
sed -n "/$START/,$ p" $LOG > /tmp/cocreators-logs/this-test.log || cp $LOG /tmp/cocreators-logs/this-test.log

# 2. Kerngegevens per kritieke subsysteem
echo "=== CRAWLER ==="
grep "\[crawler\]" /tmp/cocreators-logs/this-test.log | tail -30

echo "=== ONBOARDING ==="
grep "\[onboarding\]" /tmp/cocreators-logs/this-test.log | tail -40

echo "=== SOUL + EVENT BUS ==="
grep -E "\[soul\]|\[event-bus\]|\[event-listeners\]" /tmp/cocreators-logs/this-test.log | head -5

echo "=== ERRORS + WARNS ==="
grep -iE "error|warn|failed|aborted" /tmp/cocreators-logs/this-test.log | grep -v "webpack\|deprecat" | tail -20

echo "=== HTTP 4xx/5xx ==="
grep -E " (4[0-9][0-9]|5[0-9][0-9]) in " /tmp/cocreators-logs/this-test.log | tail -10

echo "=== RATE LIMIT / TIMEOUT ==="
grep -iE "429|rate.?limit|timeout|abort" /tmp/cocreators-logs/this-test.log | tail -10
```

**Gebruik deze output in scorecard als aparte sectie "Server log analyse"**. Documenteer:

- Crawler: discovery → scrape → analysis → structuring → enrichment counts
- Onboarding: seed-sources + wiki synthesis rondes + per-specialist status
- Errors: welke specialist aborted, welk retry pad werd gevolgd, waar fallback werd gebruikt
- Performance: hoeveel seconden per fase (vergelijkbaar met UI timing)
- Inconsistenties tussen UI-staat en server-log: UI "Schrijven..." vs log "aborted — fallback saved" is een UI bug (retry event niet gerenderd)

Verplicht: elke test-scorecard heeft een sectie **"Server log bevindingen"** met minimaal 5 concrete observaties die uit de server log komen en NIET uit de UI waarneembaar zijn.

### Stap 11 — Error Recovery Matrix (12 punten — EDGE CASES)

| # | Scenario | Verwachte actie |
|---|---|---|
| 11.1 | Website 1200+ pagina's | Hardcoded cap: max 60, blog max 10, per-category caps |
| 11.2 | Circuit breaker: 10 consecutive 404s | Abort crawl, use wat we hebben |
| 11.3 | Crawl >180s timeout | Stop bij timeout, use collected data |
| 11.4 | Page reload mid-scrape | startedRef guard voorkomt dubbele start |
| 11.5 | LLM 429 rate limit | 30s wait + retry 1× |
| 11.6 | LLM timeout (>90s) | AbortController, template fallback |
| 11.7 | LLM failure 2× | Template fallback, doc alsnog opgeslagen |
| 11.8 | seed-sources met geen scrapeData | 400 error, geen crash |
| 11.9 | Browser close mid-flow | Idempotent resume bij volgende login |
| 11.10 | HMR break tijdens wiki synthesis | status endpoint + auto-retry |
| 11.11 | Geen LLM provider | Template mode banner |
| 11.12 | Duplicate run van seed-sources | Unchanged docs, geen dubbele writes |

## Scorecard Template

```
═══════════════════════════════════════════════════════════
COCREATORS ONBOARDING TEST SCORECARD (V2 — Deterministic)
═══════════════════════════════════════════════════════════
Test Usecase:    [bedrijfsnaam + URL]
Test Datum:      [YYYY-MM-DD HH:MM]
Server Mode:     [npm run dev / npx tsx server.ts]
LLM Provider:    [anthropic / openai / template-fallback]
═══════════════════════════════════════════════════════════

⏱ TIMING (PRIMAIRE METRIC — hands-off user-simulation):
  Start:            [HH:MM:SS]   (eerste "Account aanmaken" klik)
  Eind:             [HH:MM:SS]   (success OR vastgelopen)
  ELAPSED:          __m __s      (cap: 15m)
  Uitkomst:         [SUCCESS / FAIL — reden]
═══════════════════════════════════════════════════════════

SCORES:
  Phase 1 — Account + Provider + URL        __ / 8
  Phase 2 — CEO Keuze + Team Reveal         __ / 6
  Phase 3a — Scrape met caps                __ / 12
  Phase 3b — Review + Seed Sources          __ / 10
  Phase 3c — V2.1 Enrichment (social/contact/blocks/assets) __ / 12
  Phase 4 — Team Selectie                    __ / 4
  Phase 5a — Workspace Generatie            __ / 5
  Phase 5a-B — BrandConfig Sync V2.1         __ / 7
  Phase 5b — Wiki Synthesis (5 rounds)      __ / 15
  Phase 5c — Eerste Actie                    __ / 5
  Document Kwaliteit (8 × 8)                __ / 64
  Server Logging                             __ / 7
  Error Recovery Matrix                      __ / 12

───────────────────────────────────────────────────────────
TOTAAL                                      __ / 167

VERDICT: [ PASS ≥140 | CONCERNS ≥115 | FAIL <115 ]
═══════════════════════════════════════════════════════════

OBSERVED TIMING (uit logs):
  Scrape:                 __ s   (cap: 180s)
  Source docs generatie:  __ s   (normal: <5s)
  Workspace generatie:    __ s   (normal: ~30s)
  Wiki synthesis (5 rounds): __ s   (cap: 600s)
  Retry (indien):         __ s
  TOTAAL:                 __ min (moet matchen met ELAPSED hierboven)

DB VERIFICATIE:
  Source docs (/Kennisbank/Website/):        __ / 12
  Wiki docs (/Wiki/Company/):                __ / 8
  Analyse docs (/Onboarding/Analyse/):       __ / 8
  Website Assets (/Onboarding/Website Assets/):  __ (logo + hero + og)
  Empty source docs (placeholder):           __ / 12
  Totaal woorden (wiki):                      __ words
  BrandConfig gevuld:                         __ / 7 velden

  V2.1 Enrichment (uit server log + DB):
    socialLinks gevonden:        __ (linkedin/instagram/fb/x/yt/tiktok/pinterest/github)
    emails:                      __
    phones:                      __
    addresses:                   __
    KvK / BTW:                   __ / __
    FAQ blocks:                  __
    pricing cards:               __
    testimonials:                __
    binary assets gedownload:    __
    08-klant-contact enriched:   ✅ / ❌
    01-bedrijf-profiel enriched: ✅ / ❌

UX PERSPECTIEF (als eerste-keer gebruiker):
  Overzichtelijk?           ✅ / ⚠️ / ❌
  Tekst klopt (B1, geen typos, geen dev-speak)?  ✅ / ⚠️ / ❌
  Geen black box (zie WAT AI doet)?   ✅ / ⚠️ / ❌
  Fallbacks bij errors?     ✅ / ⚠️ / ❌
  Confidence wekt op?       ✅ / ⚠️ / ❌
  Visuele details correct?  ✅ / ⚠️ / ❌
  Mobiel responsive?        ✅ / ⚠️ / ❌

  UX notities per fase:
    Phase 1: [bevindingen]
    Phase 2: [bevindingen]
    Phase 3a: [bevindingen]
    Phase 3b: [bevindingen]
    Phase 4: [bevindingen]
    Phase 5: [bevindingen]

CRITICAL ISSUES (blokkeer gebruiker):
  1. ...
HIGH (degradeert ervaring):
  1. ...
MEDIUM (polish):
  1. ...

FOCUSPUNTEN VOLGENDE TEST:
  1. ...
═══════════════════════════════════════════════════════════
```

## Na de Test

1. Sla scorecard op als `docs/tests/[datum]-[bedrijf]/scorecard.md`
2. Sla bevindingen op als `docs/tests/[datum]-[bedrijf]/bevindingen.md`
3. Update `docs/tests/README.md` met nieuwe test entry + focuspunten
4. **DAN PAS** bugs fixen (niet tijdens de test)
5. Na fixes: nieuwe clean test run om de fix te verifiëren

**NOOIT tijdens de test**:
- Files editen
- DB manipuleren
- Direct API calls om rond UI te werken
- Server restart
- Manuele retries om het "toch" werkend te krijgen

## Bekende Architecturele Garanties (niet testen — is ontworpen)

- Wiki synthesis gebruikt ALLEEN scraped bronnen (geen externe kennis)
- Elke specialist heeft een HARDCODED bron-allowlist (specialist-source-map.ts)
- Rounds lopen sequentieel (1→5), binnen round max 2 parallel
- Bij LLM failure: template fallback, nooit een missend document
- Elke fase heeft een hard timeout cap (crawl 180s, wiki 600s)
- Idempotent: re-run skipt docs die al bestaan (≥800w)
- Geen AI beslist ooit over flow control — alleen over doc content
