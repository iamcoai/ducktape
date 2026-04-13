---
name: solarif-onboarding-test
description: Test de volledige SOLARIF unified onboarding flow end-to-end. Gebruik bij "test onboarding", "onboarding testen", "QA onboarding", of na wijzigingen aan onboarding code. Voert een gestructureerde test uit met scoring, verifiëert alle 5 fases, alle 8 specialist documenten, wiki seeding, en rapporteert met een scorecard.
allowed-tools: Bash Read Grep Glob Agent
---

# SOLARIF Onboarding Test Suite

Volledige E2E test van de unified onboarding flow. Produceert een scorecard met pass/fail per onderdeel.

## Vereisten

- Dev server draait op localhost:3000 (`npx tsx server.ts` of `npm run dev`)
- gstack-browse binary beschikbaar: `B=".claude/skills/gstack-browse/dist/browse"`
- Anthropic API key in .env of als ProviderConnection in DB

## Referentie Documenten

- Voor de volledige flow architectuur, zie [references/flow-architecture.md](references/flow-architecture.md)
- Voor alle variabelen en state management, zie [references/variables-state.md](references/variables-state.md)
- Voor de specialist documenten specificatie, zie [references/specialist-documents.md](references/specialist-documents.md)
- Voor performance benchmarks en optimalisatie tips, zie [references/performance.md](references/performance.md)

## Test Protocol

### Stap 0 — Pre-flight Checks

```bash
# Server draait?
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/ 2>/dev/null

# gstack-browse beschikbaar?
B=".claude/skills/gstack-browse/dist/browse" && $B status

# DB bereikbaar?
cd app && node -e "const{PrismaClient}=require('@prisma/client');new PrismaClient().user.count().then(c=>console.log('Users:',c)).catch(e=>console.log('DB ERROR:',e.message))"
```

### Stap 1 — DB Voorbereiding

Keuze:
- **Clean test**: Wis alles behalve User + ProviderConnection
- **Fresh test**: Verwijder DB volledig, maak nieuw account

Bij clean test:
```bash
cd app && node -e "
const{PrismaClient}=require('@prisma/client');
const p=new PrismaClient();
(async()=>{
  await p.companyIntelligence.deleteMany();
  await p.knowledgeFile.deleteMany();
  await p.user.updateMany({data:{onboardingCompleted:false,onboardingStep:null}});
  console.log('DB clean');
})().finally(()=>p.\$disconnect());
"
```

### Stap 2 — Phase 1 Test (Account + Provider + URL)

**Test met gstack-browse:**

| Check | Verwacht | Methode |
|---|---|---|
| Account form rendert | `sf-card` met naam/email/wachtwoord velden | `$B goto localhost:3000/setup && $B snapshot -i` |
| Account aanmaken werkt | User in DB, auto-login | `$B fill` + `$B click` + DB query |
| Provider stap rendert | Provider grid met OAuth + API key opties | `$B snapshot -i` na account |
| Provider verbinden werkt | "verbonden" banner + vinkje | `$B click` provider + `$B fill` key |
| URL stap rendert | URL input + "Start handmatig" link | `$B snapshot -i` na provider |
| URL navigeert naar Phase 2 | Cinematic CEO keuze pagina | `$B fill` URL + `$B click` Verder |

**Score: __ / 6**

### Stap 3 — Phase 2 Test (CEO Keuze + Team Reveal)

| Check | Verwacht | Methode |
|---|---|---|
| CEO keuze cards renderen | Alex links, Linn rechts, video posters | `$B screenshot` |
| CEO keuze persists | `selectedCoFounder` in BrandConfig | `$B click` Alex + DB query |
| Team reveal auto-advances | 10 specialists verschijnen sequentieel | `$B screenshot` na 20s |
| "Start met je AI team" button | Enabled na alle 10 revealed | `$B snapshot -i` |
| Transitie naar Phase 3 | Scrape stap rendert | `$B click` button + `$B url` check |

**Score: __ / 5**

### Stap 4 — Phase 3 Test (Scrape + Specialists)

#### 4a — Scrape

| Check | Verwacht | Methode |
|---|---|---|
| Activity log verschijnt | Monospace log met timestamps | `$B screenshot` |
| Per-pagina progressie | `[idx/total] ✓ Titel → Categorie` entries | `$B text` na 10s |
| Geen duplicate fase entries | "Content analyseren..." max 1x | `$B text` na completion |
| Progress bar segmenten | Ontdekken \| Laden \| Analyseren | `$B screenshot` |
| scrapeData naar backend | CompanyIntelligence.scrapeData > 0 pages | DB query na completion |
| "Verder met je team" button | Verschijnt na completion | `$B snapshot -i` |

**Score: __ / 6**

#### 4b — Specialist Flow

Test voor ELKE specialist (Alex→Lisa→Sanne→Sophie→Max→Tom→Mark→Victor):

| Check | Verwacht | Methode |
|---|---|---|
| Juiste character rendert | Avatar + naam + titel + subtitle | `$B screenshot` + `$B text` |
| Juiste velden per specialist | Conform specialist-prompts.ts definitie | `$B snapshot -i` veld count |
| FieldCard edit werkt | Invullen → Opslaan → waarde zichtbaar | `$B click` + `$B fill` |
| FieldCard accept werkt | "Geaccepteerd" label verschijnt | `$B click` accept |
| Completeness stijgt | Percentage update na accept | `$B text` percentage |
| "Verder → [volgende]" label | Toont volgende specialist naam | `$B snapshot -i` button |
| Specialist transition | Vorige → volgende wisselt correct | `$B click` Verder + `$B screenshot` |
| Overslaan werkt | Skipt naar volgende specialist | `$B click` Overslaan |
| PATCH API opslaat | CompanyIntelligence sectie in DB | DB query |
| _document gegenereerd | Specialist template gerenderd in sectie data | DB query `_document` |

**Score per specialist: __ / 10**
**Score totaal (8 specialists × 10): __ / 80**

### Stap 5 — Phase 4 Test (Validatie Dashboard)

| Check | Verwacht | Methode |
|---|---|---|
| 8 sectie cards renderen | Elk met avatar + naam + percentage | `$B screenshot` + `$B text` |
| Completeness ringen correct | Score matcht DB CompanyIntelligence | DB query + `$B text` |
| Impact warnings tonen | Gele warnings voor lege secties | `$B text` |
| "Alsnog doen" bij geskipte | Button aanwezig voor overgeslagen secties | `$B snapshot -i` |
| Overall percentage correct | Gewogen gemiddelde van 8 secties | `$B text` + berekening |
| "Verder → Workspace" button | Navigeert naar Phase 5 | `$B click` |

**Score: __ / 6**

### Stap 6 — Phase 5 Test (Workspace + Wiki)

#### 6a — Team Selectie

| Check | Verwacht | Methode |
|---|---|---|
| Agent cards renderen | 9+ agents met toggle | `$B screenshot` |
| Toggle werkt | Aan/uit per agent | `$B click` toggle |
| Default selectie correct | Completed specialists = default aan | `$B text` count |
| "Workspace bouwen" button | Navigeert naar generatie | `$B click` |

**Score: __ / 4**

#### 6b — Workspace Generatie

| Check | Verwacht | Methode |
|---|---|---|
| 7 workspace stappen tonen | Branding → Agents alle visible | `$B text` |
| Progress bar loopt | 0% → 50% tijdens workspace | `$B text` percentage |
| Stappen worden groen | Vinkjes verschijnen per stap | `$B screenshot` na 15s |

**Score: __ / 3**

#### 6c — Wiki Document Synthese

| Check | Verwacht | Methode |
|---|---|---|
| "Company Wiki opbouwen" header | Met "8 documenten" subtekst | `$B text` |
| Per-document progress zichtbaar | Specialist naam + "Schrijven..." | `$B screenshot` |
| Documenten verschijnen 1-voor-1 | Woord count per document | `$B text` na elke completion |
| Alle 8 documenten klaar | 8/8 met woord counts | `$B text` + DB query |
| Documenten ≥800 woorden (LLM) | Per document check | DB query word counts |
| Documenten in /Wiki/Company/ | 8 KnowledgeFile rows met category=wiki | DB query |
| Documenten in /Onboarding/Analyse/ | 8 KnowledgeFile rows | DB query |
| Totaal woorden ≥7000 | Sum van alle documenten | DB query |
| "Workspace klaar!" + totaal | Eindscherm met woord count | `$B text` |

**Score: __ / 9**

#### 6d — Eerste Actie

| Check | Verwacht | Methode |
|---|---|---|
| 4 actie cards renderen | Chat, Projecten, Kennisbank, CRM | `$B text` |
| Navigatie werkt | Klik → hard navigate naar juiste pagina | `$B click` + `$B url` |
| Wiki zichtbaar in kennisbank | /Wiki/Company/ met 8 bestanden | Navigate + `$B text` |
| User.onboardingCompleted | true in DB | DB query |

**Score: __ / 4**

### Stap 7 — Document Kwaliteit Check

Voor elk van de 8 wiki documenten:

| Check | Methode |
|---|---|
| Citeert letterlijk website tekst | Lees document, zoek quotes |
| Bevat specifieke bedrijfsdata | Productnamen, team members, prijzen |
| Volgt de juiste structuur | Headers matchen deep-document-prompts.ts |
| ≥800 woorden (LLM mode) | DB query wordCount |
| Geen placeholder/template tekst | Zoek naar `{{` of `[nog invullen]` |
| Actionable aanbevelingen | Concrete acties, niet alleen beschrijvingen |

**Score per document: __ / 6**
**Score totaal (8 × 6): __ / 48**

## Scorecard

```
═══════════════════════════════════════════════════════════
SOLARIF ONBOARDING TEST SCORECARD
═══════════════════════════════════════════════════════════
Test Usecase:    [bedrijfsnaam + URL]
Test Datum:      [YYYY-MM-DD HH:MM]
Server:          [npm run dev / npx tsx server.ts]
LLM Provider:    [anthropic / openai / etc.]
═══════════════════════════════════════════════════════════

Phase 1 — Account + Provider + URL      __ / 6
Phase 2 — CEO Keuze + Team Reveal       __ / 5
Phase 3a — Scrape Activity Log          __ / 6
Phase 3b — Specialist Flow (8×10)       __ / 80
Phase 4 — Validatie Dashboard           __ / 6
Phase 5a — Team Selectie                __ / 4
Phase 5b — Workspace Generatie          __ / 3
Phase 5c — Wiki Document Synthese       __ / 9
Phase 5d — Eerste Actie                 __ / 4
Document Kwaliteit (8×6)                __ / 48

───────────────────────────────────────────────────────────
TOTAAL                                  __ / 171

VERDICT:  [ PASS ≥150 | PASS WITH CONCERNS ≥120 | FAIL <120 ]
═══════════════════════════════════════════════════════════

TIMING:
- Scrape:                    __ seconden
- Specialist analyses:       __ seconden
- Workspace generatie:       __ seconden
- Wiki document synthese:    __ minuten
- TOTAAL:                    __ minuten

ISSUES GEVONDEN:
1. ...
2. ...

PERFORMANCE AANBEVELINGEN:
1. ...
2. ...
═══════════════════════════════════════════════════════════
```

## Na de Test

1. Commit de scorecard als `docs/qa/onboarding-test-[datum].md`
2. Update memory als er nieuwe bugs of patronen zijn gevonden
3. Bij FAIL: maak issues voor elk gefaald onderdeel
