---
name: solarif-onboarding-test
description: Test de volledige SOLARIF unified onboarding flow end-to-end als pen tester + QA engineer + performance engineer. Gebruik bij "test onboarding", "testing", "QA onboarding". Kijkt fris vanuit alle standaarden — security, performance, UX, data integrity, error recovery. Produceert scorecard + bevindingen + focuspunten voor volgende test.
allowed-tools: Bash Read Grep Glob Agent
---

# SOLARIF Onboarding — Pen Test / QA / Performance Test Suite

## Mindset

Je bent DRIE rollen tegelijk:
1. **Pen Tester** — zoek naar wat BREEKT. Edge cases, race conditions, data leaks, stale state.
2. **QA Engineer** — verifieer dat elke stap DOET wat het moet doen. Niet "het rendert" maar "de data klopt in de DB".
3. **Performance Engineer** — meet ALLES. Timing per fase, token usage, woord counts, response times.

**GEEN aannames. GEEN vooraf bepaalde focuspunten.** Elke test kijkt fris. Lees de vorige test resultaten in `docs/tests/` en focus op wat DAAR slecht scoorde, maar check OOK alles wat goed scoorde — regressies zijn de gevaarlijkste bugs.

## Referentie Documenten

Lees VOOR de test:
- [Flow architectuur + alle routes](references/flow-architecture.md)
- [Variabelen, state, Prisma model](references/variables-state.md)
- [Specialist documenten specificatie](references/specialist-documents.md)
- [Performance benchmarks](references/performance.md)
- [Quick start + gotchas + error patronen](references/operations.md)

Lees de VORIGE test:
- `docs/tests/README.md` voor de laatste scorecard + focuspunten
- De meest recente test folder voor specifieke bevindingen

## Quick Start — Van Nul naar Testing

```bash
# 1. Ga naar de repo root (ALTIJD — gstack-browse werkt alleen vanuit hier)
cd /Users/christianbleeker/Desktop/solarif

# 2. Check server
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/

# 3. Als server niet draait:
cd app && npm run dev &
# OF voor Socket.IO (overlay/chat testen):
cd app && npx tsx server.ts &

# 4. gstack-browse klaarzetten
B=".claude/skills/gstack-browse/dist/browse" && $B status

# 5. DB cleanen (behoudt user + API key):
cd app && node -e "
const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
(async()=>{
  await p.companyIntelligence.deleteMany();
  await p.knowledgeFile.deleteMany();
  await p.user.updateMany({data:{onboardingCompleted:false,onboardingStep:null}});
  console.log('DB clean');
})().finally(()=>p.\$disconnect());
"

# 6. Browser state clearen:
$B js "localStorage.clear(); 'cleared'"
$B goto http://localhost:3000/setup
```

## Test Protocol

### Stap 0 — Pre-flight + Baseline

```bash
# Server + browse + DB
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/
$B status
cd app && node -e "const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();Promise.all([p.user.count(),p.providerConnection.count()]).then(([u,c])=>console.log('Users:',u,'Providers:',c)).finally(()=>p.\$disconnect())"

# Vorige test baseline laden (als die bestaat)
cat docs/tests/README.md 2>/dev/null | head -30
```

Test account: `admin@driftawave.com` / `admin123`
API key: Anthropic (in ProviderConnection of .env)
Test website: `https://driftawave.com` (38 pagina's, geen blog, team retreats bedrijf)

### Stap 1 — Phase 1: Account + Provider + URL

| # | Check | Pass/Fail | Methode |
|---|---|---|---|
| 1.1 | Account form rendert (sf-card, 3 velden) | | `$B snapshot -i` |
| 1.2 | Account aanmaken/login werkt | | Fill + click + DB query |
| 1.3 | Provider grid rendert (OAuth + API key) | | `$B snapshot -i` |
| 1.4 | Provider verbinden → "verbonden" banner | | Click + fill + verify |
| 1.5 | URL input rendert + "Start handmatig" link | | `$B snapshot -i` |
| 1.6 | URL → Phase 2 transitie | | Fill + click + check h1 |
| 1.7 | **SECURITY**: Wachtwoord niet in localStorage | | `$B js "localStorage"` check |
| 1.8 | **SECURITY**: API key niet in client state | | Network tab / store check |

### Stap 2 — Phase 2: CEO Keuze + Team Reveal

| # | Check | Pass/Fail | Methode |
|---|---|---|---|
| 2.1 | CEO cards renderen (Alex + Linn) | | `$B screenshot` |
| 2.2 | CEO keuze persists in BrandConfig | | DB query `selectedCoFounder` |
| 2.3 | Team reveal auto-advances | | Wait 20s + check count |
| 2.4 | "Start met je AI team" enabled na reveal | | `$B snapshot -i` |
| 2.5 | Transitie naar Phase 3 | | Click + check page |
| 2.6 | **UX**: Video poster loads (geen broken image) | | `$B screenshot` visueel |

### Stap 3 — Phase 3a: Scrape

| # | Check | Pass/Fail | Methode |
|---|---|---|---|
| 3.1 | Activity log met timestamps | | `$B text` |
| 3.2 | Per-pagina `[idx/total] ✓ Titel → Categorie` | | `$B text` parse |
| 3.3 | Geen duplicate fase entries | | Count "Content analyseren" |
| 3.4 | 3-segment progress bar | | `$B text` labels |
| 3.5 | scrapeData → CompanyIntelligence.scrapeData | | DB query pages count |
| 3.6 | "Verder met je team" button | | `$B snapshot -i` |
| 3.7 | **PERF**: Scrape time meten | | `date` before/after |
| 3.8 | **DATA**: Juiste categorieën (About, FAQ, Blog, Contact, Legal) | | Parse log |
| 3.9 | **EDGE**: Wat als website onbereikbaar? | | Test met fake URL |

### Stap 4 — Phase 3b: Specialist Flow

Per specialist (Alex→Lisa→Sanne→Sophie→Max→Tom→Mark→Victor):

| # | Check | Pass/Fail | Methode |
|---|---|---|---|
| 4.1 | Juiste character (avatar + naam + titel) | | `$B js` h2 text |
| 4.2 | Juiste velden (count matcht specialist-prompts.ts) | | `$B snapshot -i` count |
| 4.3 | FieldCard edit (invullen → opslaan → zichtbaar) | | Click + fill + verify |
| 4.4 | FieldCard accept ("Geaccepteerd" label) | | Click accept + verify |
| 4.5 | Completeness percentage stijgt | | `$B text` percentage |
| 4.6 | "Verder → [volgende naam]" correct | | `$B snapshot -i` button |
| 4.7 | Transition: vorige → volgende wisselt (key remount) | | Click + check h2 |
| 4.8 | Overslaan werkt | | Click + verify next |
| 4.9 | PATCH API opslaat in DB | | DB query section |
| 4.10 | **DATA**: _document template gerenderd | | DB query _document |

### Stap 5 — Phase 4: Validatie Dashboard

| # | Check | Pass/Fail | Methode |
|---|---|---|---|
| 5.1 | 8 sectie cards (avatar + naam + percentage) | | `$B text` |
| 5.2 | Completeness matcht DB | | DB query vs UI |
| 5.3 | Impact warnings voor lege secties | | `$B text` grep |
| 5.4 | "Alsnog doen" bij overgeslagen | | `$B snapshot -i` |
| 5.5 | Overall percentage = gewogen gemiddelde | | Berekening |
| 5.6 | "Verder → Workspace" navigeert | | Click + verify |

### Stap 6 — Phase 5a: Team Selectie

| # | Check | Pass/Fail | Methode |
|---|---|---|---|
| 6.1 | Agent cards met toggles | | `$B screenshot` |
| 6.2 | Toggle werkt | | Click + verify |
| 6.3 | Default selectie correct | | Check logic |
| 6.4 | "Workspace bouwen" navigeert | | Click + verify |

### Stap 7 — Phase 5b: Workspace Generatie

| # | Check | Pass/Fail | Methode |
|---|---|---|---|
| 7.1 | 7 workspace stappen zichtbaar | | `$B text` |
| 7.2 | Progress 0% → 50% | | Poll |
| 7.3 | Stappen worden groen | | `$B text` |
| 7.4 | **SERVER LOG**: `[onboarding]` entries | | Server console |

### Stap 8 — Phase 5c: Wiki Document Synthese

| # | Check | Pass/Fail | Methode |
|---|---|---|---|
| 8.1 | "Company Wiki opbouwen" + "8 documenten" | | `$B text` |
| 8.2 | Per-document progress (naam + "Schrijven...") | | `$B text` poll |
| 8.3 | Documenten verschijnen 1-voor-1 met woord count | | Poll 30s intervals |
| 8.4 | Alle 8 documenten klaar (8/8) | | `$B text` + DB |
| 8.5 | Elk document ≥800 woorden (LLM mode) | | DB query wordCount |
| 8.6 | 8 docs in /Wiki/Company/ (category=wiki) | | DB query |
| 8.7 | 8 docs in /Onboarding/Analyse/ | | DB query |
| 8.8 | Totaal ≥7000 woorden | | Sum |
| 8.9 | "Workspace klaar!" + totaal woorden | | `$B text` |
| 8.10 | **IDEMPOTENT**: Re-run skipt bestaande docs | | Trigger opnieuw + check log |
| 8.11 | **PERF**: Synthese timing (target: <10 min) | | Measure |
| 8.12 | **SERVER LOG**: Per-doc timing + skip/generate | | Server console |

### Stap 9 — Phase 5d: Eerste Actie

| # | Check | Pass/Fail | Methode |
|---|---|---|---|
| 9.1 | 4 actie cards (Chat, Projecten, Kennisbank, CRM) | | `$B text` |
| 9.2 | Navigatie werkt (hard navigate, niet router.push) | | Click + `$B url` |
| 9.3 | Wiki zichtbaar in /knowledge → Wiki → Company | | Navigate + verify |
| 9.4 | User.onboardingCompleted = true | | DB query |
| 9.5 | **SERVER LOG**: `[onboarding] ── Onboarding complete ──` | | Server console |

### Stap 10 — Document Kwaliteit (per document)

| # | Check | Methode |
|---|---|---|
| 10.1 | Citeert letterlijk website tekst (quotes) | Read content |
| 10.2 | Specifieke bedrijfsdata (productnamen, team, prijzen) | Read content |
| 10.3 | Volgt specialist-specifieke structuur | Headers vergelijken |
| 10.4 | ≥800 woorden | DB query |
| 10.5 | Geen placeholders (`{{`, `[nog invullen]`) | Grep content |
| 10.6 | Actionable aanbevelingen (niet alleen beschrijvend) | Read content |
| 10.7 | Bouwt voort op vorige specialists | Cross-referentie check |
| 10.8 | Eerlijk over grenzen ("niet te bepalen") | Read content |

### Stap 11 — Server Logging Audit

| # | Check | Methode |
|---|---|---|
| 11.1 | `[onboarding] POST intelligence` entries | Server console |
| 11.2 | `[onboarding] PATCH [section]` per specialist | Server console |
| 11.3 | `[onboarding] ── Wiki seed started ──` | Server console |
| 11.4 | Per-document `✓` of `⏭` entries met timing | Server console |
| 11.5 | `[onboarding] ── Wiki seed complete ──` met totalen | Server console |
| 11.6 | `[onboarding] ── Onboarding complete ──` | Server console |
| 11.7 | Geen sensitive data in logs (API keys, passwords) | Grep logs |

### Stap 12 — Error Recovery

| # | Check | Methode |
|---|---|---|
| 12.1 | Page refresh mid-specialist → hervat correct | Refresh + check step |
| 12.2 | Page refresh mid-wiki-synthese → idempotent | Refresh + check skip |
| 12.3 | Browser close + reopen → hervat bij juiste stap | Close + reopen |
| 12.4 | **EDGE**: Wat als LLM provider down? | Remove API key + test |
| 12.5 | **EDGE**: Wat als DB connectie wegvalt? | Check error handling |

### Stap 13 — BrandConfig Sync Verificatie

**KRITIEK — als deze sync faalt verliezen alle 16 AI characters hun bedrijfscontext.**

| # | Check | Methode |
|---|---|---|
| 13.1 | BrandConfig.companyName gevuld | DB query |
| 13.2 | BrandConfig.branch gevuld | DB query |
| 13.3 | BrandConfig.toneOfVoice gevuld | DB query |
| 13.4 | BrandConfig.selectedCoFounder correct | DB query |
| 13.5 | BrandConfig.targetAudience gevuld | DB query |
| 13.6 | BrandConfig.valueProposition gevuld | DB query |
| 13.7 | AI character prompt bevat bedrijfsnaam | assembleSystemPrompt check |

## Scorecard Template

```
═══════════════════════════════════════════════════════════
SOLARIF ONBOARDING TEST SCORECARD
═══════════════════════════════════════════════════════════
Test Usecase:    [bedrijfsnaam + URL]
Test Datum:      [YYYY-MM-DD HH:MM]
Server Mode:     [npm run dev / npx tsx server.ts]
LLM Provider:    [anthropic / openai / etc.]
Tester:          [Bob / Claude / handmatig]
Vorige Test:     [link naar vorige scorecard]
═══════════════════════════════════════════════════════════

SCORES:
  Phase 1 — Account + Provider + URL        __ / 8
  Phase 2 — CEO Keuze + Team Reveal         __ / 6
  Phase 3a — Scrape Activity Log            __ / 9
  Phase 3b — Specialist Flow (8×10)         __ / 80
  Phase 4 — Validatie Dashboard             __ / 6
  Phase 5a — Team Selectie                  __ / 4
  Phase 5b — Workspace Generatie            __ / 4
  Phase 5c — Wiki Document Synthese         __ / 12
  Phase 5d — Eerste Actie                   __ / 5
  Document Kwaliteit (8×8)                  __ / 64
  Server Logging                            __ / 7
  Error Recovery                            __ / 5
  BrandConfig Sync                          __ / 7

───────────────────────────────────────────────────────────
TOTAAL                                      __ / 217

VERDICT: [ PASS ≥185 | CONCERNS ≥150 | FAIL <150 ]
═══════════════════════════════════════════════════════════

TIMING:
  Scrape:                 __ s   (baseline: ~30s)
  Specialist flow:        __ s   (baseline: varies)
  Workspace generatie:    __ s   (baseline: ~30s)
  Wiki synthese:          __ min (baseline: ~7 min parallel)
  TOTAAL:                 __ min (baseline: ~15 min)

VERGELIJKING MET VORIGE TEST:
  Woord count: __ (vorige: __)
  Wiki tijd:   __ (vorige: __)
  Score:       __ (vorige: __)

ISSUES:
  CRITICAL: (blokkeert gebruiker)
  1. ...
  HIGH: (degradeert ervaring)
  1. ...
  MEDIUM: (cosmetisch/performance)
  1. ...
  LOW: (nice to have)
  1. ...

FOCUSPUNTEN VOLGENDE TEST:
  1. ...
  2. ...
  3. ...
═══════════════════════════════════════════════════════════
```

## Na de Test

1. Sla de scorecard op als `docs/tests/[datum]-[bedrijf]/scorecard.md`
2. Sla bevindingen op als `docs/tests/[datum]-[bedrijf]/bevindingen.md`
3. Update `docs/tests/README.md` met de nieuwe test entry + focuspunten
4. Update memory als er nieuwe bugs of patronen zijn gevonden
5. Bij CRITICAL issues: fix direct, hertest het specifieke onderdeel
