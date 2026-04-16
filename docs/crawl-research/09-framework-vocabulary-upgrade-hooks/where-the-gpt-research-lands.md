# 09 — Framework vocabulary upgrade hooks (receiving contract voor GPT research)

**Context**: Chris laat een separate GPT deep-research run doen met de prompt in `docs/superpowers/specs/2026-04-14-gpt-deep-research-prompt.md`. De output van die research komt terug als één markdown document met 6 secties per specialist (A: frameworks survey, B: vocabulary uplift, C: section-by-section upgrade, D: framework library, E: global coverage, F: machine-hooks).

**Dit document definieert de structuur die die GPT output moet hebben om direct **pasteable** te zijn in onze v3 templates. Het is het receiving contract.

---

## 1. Wat het GPT-rapport levert per specialist

Verwacht per specialist een blok zoals:

### A. Expert frameworks survey (5-10 frameworks)

Tabel met kolommen: Naam | Author + work + year | One-line definition | How applied to website | Questions it forces.

Voorbeeld voor Alex:
| Name | Author | Definition | Website signals | Questions |
|---|---|---|---|---|
| Positioning (Obviously Awesome) | April Dunford, 2019 | Positioning situates a product in a category where its unique value is obvious to target buyers | Hero copy, category-language, "vs other X" comparison pages | Who is this for? What category? What value? Why us vs alternatives? |
| Start With Why | Simon Sinek, 2009 | Why → How → What decision-making hierarchy | Mission statement phrasing, about-page structure | What's the core belief? How does that translate to activities? |

### B. Vocabulary uplift (20-40 terms)

Glossary tabel met: Term | Definition | Template placement | Source.

Voorbeeld:
| Term | Definition | Where | Source |
|---|---|---|---|
| Jobs to be Done | The "job" a customer hires a product to do — functional, emotional, social dimensions | Kernactiviteit & Propositie sectie — replace "doelgroep problem" with JTBD framework | Christensen, Competing Against Luck (2016) |
| Category design | Defining the category you compete in before competing for share | Marktpositie & Positionering sectie | Ramadan, Play Bigger (2016) |

### C. Section-by-section upgrade (actual markdown)

Per huidige sectie:
```markdown
### Current: ## Kernactiviteit & Propositie
Huidige tekst: "Diepgaande beschrijving van wat het bedrijf doet volgens de website..."

**Diagnosis**: te vaag, geen framework-naming, geen expliciete structuur.

**Replacement**:
```
## Kernactiviteit & Propositie

Pas April Dunford's positioning framework toe. Identificeer voor dit bedrijf:
- **Wie is het voor?** (target market, concrete segmentation criteria)
- **Welke categorie?** (niet "software" maar "mid-market cashflow forecasting tool")
- **Welke unieke waarde?** (differentiator + proof)
- **Waarom wij vs alternatieven?** (competitieve positie)

Citeer uit <source_documents> waar mogelijk. Bij ontbrekende data: "Niet vermeld op de website" + aanvul-vragen.
```

**Why this is better**: introduceert concrete decompositie met framework-naam. Forces Claude uit "algemene beschrijving" naar gestructureerde positioning. Cites Dunford (2019) als autoriteit.
```

### D. Framework library (3-5 detecteerbare frameworks)

Per framework: detection signals + structured output format.

Voorbeeld:
```
Framework: Theory of Constraints (Goldratt, 1984)

Detection signals:
- Website mentions bottlenecks, throughput, workflow optimization
- Pricing structured around capacity units
- Case studies emphasize "before X/hour → after Y/hour"

If detected, structure Bottlenecks section as:
```
## Operationele Bottlenecks

Volgens Goldratt's Theory of Constraints...
Primaire bottleneck: [identified from source]
Secundaire bottlenecks: [...]
Aanbevolen DBR (Drum-Buffer-Rope) focus: [...]
```
```

### E. Global coverage (niet-US bronnen)

Lijstje: Kaizen (Imai, Japan), INSEAD-frameworks (Kim & Mauborgne Blue Ocean), etc.

### F. Machine-hooks

Sectie-voor-sectie aangegeven welke `<!-- machine-hook: xxx -->` comments toe te voegen voor downstream machines (SEO Machine, Sales Machine, Ops Machine, Growth Machine).

Voorbeeld:
```
## Value Proposition <!-- machine-hook: seo-entity-bible -->

Three-layer structure:
- 25-word version <!-- machine-hook: seo-schema-description -->
- Full version (75-100 words) <!-- machine-hook: seo-hero-copy -->
- Differentiator statement <!-- machine-hook: sales-pitch-core -->
```

---

## 2. Hoe dit landt in v3 templates

### 2.1 Section C (replacement markdown) is direct pasteable

De GPT output voor elke sectie C is **direct te kopiëren** in `specialist-templates-v2.ts`. Bijv. Alex's huidige template:

```ts
alex: `# Bedrijfsprofiel: {companyName}

## Executive Summary
3-4 zinnen die het bedrijf volledig samenvatten...

## Kernactiviteit & Propositie
Diepgaande beschrijving van wat het bedrijf doet...
`
```

Wordt na GPT input (met template-upgrade aanpassingen om XML + success criteria erbij te doen):

```ts
alex: `
# Bedrijfsprofiel: {companyName}

## Executive Summary
Vat het bedrijf samen in 3-4 zinnen langs drie assen:
1. **Kernpropositie** (what they sell)
2. **Doelgroep** (who it serves)
3. **Waarom zij** (unique differentiator)

Volg Simon Sinek's Why-How-What hiërarchie. Quote uit <source_documents> waar mogelijk.

## Kernactiviteit & Propositie
Pas April Dunford's positioning framework toe (Obviously Awesome, 2019):
- **Wie is het voor?** — concrete target buyer (niet generiek "bedrijven")
- **Welke categorie?** — precieze category-naming
- **Unieke waarde?** — differentiator met proof
- **Waarom wij?** — competitieve positie

Bij ontbrekende bron-data voor een van de vier: "Niet vermeld op de website — aanvul-vraag: [specifieke vraag]".

## Missie, Visie & Waarden
...
`
```

### 2.2 Section A (frameworks) landt in system-level prompt

De 5-10 frameworks per specialist worden gerefereerd in het prompt-deel dat *kan* meegeven welke frameworks tool-of-thought zijn voor deze specialist:

```xml
<available_frameworks>
Voor deze specialist zijn deze frameworks beschikbaar. Pas toe wanneer website-signals ze onthullen:

1. **Positioning (Dunford, 2019)** — 4-component framework: voor wie, welke categorie, welke waarde, waarom ons.
2. **Start With Why (Sinek, 2009)** — Why → How → What hiërarchie.
3. **Jobs to be Done (Christensen, 2016)** — functionele/emotionele/sociale "jobs" die klanten inhuren.
4. **Crossing the Chasm (Moore, 1991)** — tech adoption lifecycle stages: innovators, early adopters, early majority, late majority, laggards.
5. **Good to Great (Collins, 2001)** — Level 5 leadership, hedgehog concept, flywheel.

Gebruik deze frameworks expliciet bij naam als ze relevant zijn — "Volgens Dunford's positioning..." of "Dit past het Hedgehog-concept van Collins...".
</available_frameworks>
```

Dit blok gaat in de **cachable template-layer** (doc 04.1) — statisch per specialist, herbruikbaar across tenants.

### 2.3 Section B (vocabulary) landt in glossary of inline voorkeursterminologie

Voor v3: de vocabulary-tabel wordt **niet** letterlijk in de prompt gestopt (te veel tokens). Maar de voorkeursterminologie wordt indirect gecodeerd:

- De section C upgrades gebruiken de vocabulary-termen
- Een compacte "voorkeurstermen" lijst kan als appendix
- Framework-names in `<available_frameworks>` matchen de vocabulary

### 2.4 Section D (framework library detection signals) landt in `<framework_detection_guide>`

```xml
<framework_detection_guide>
Gebruik deze signal-to-framework mapping bij het analyseren van <source_documents>:

- Mentie van "bottlenecks", "throughput", "flow" → Theory of Constraints (Goldratt)
- "Als een service verslijt..." type copy → Service Design / Jobs to be Done
- Case studies met before/after metrics → Mogelijk Six Sigma / Kaizen framework
- Price anchored to "value delivered" ipv uren → Value-based pricing (Keller)

Als je een framework detecteert, pas het expliciet toe met attributie.
</framework_detection_guide>
```

### 2.5 Section E (global coverage) verifieert niet-US-centrisme

Na de GPT run, check: voor elke specialist zijn er ≥2 niet-US/UK bronnen in de frameworks survey? Zo niet, flag voor follow-up research.

### 2.6 Section F (machine-hooks) landt als HTML-comments in output template

De `<!-- machine-hook: xxx -->` comments blijven in de output markdown (Claude wordt geïnstrueerd ze te preserveren). Downstream code kan ze parsen voor machine-consumption.

**Merk op**: dit is niet iets dat in V2.1 of v3-templates live wordt — het is een voorbereiding op V2.2+ Machine products (SEO Machine, Sales Machine etc). Voor nu: hooks zijn "dormant" metadata, niet actief gebruikt. Maar de structuur is vast.

---

## 3. Directe pasteable-checklist voor GPT output

Als Chris het GPT rapport binnenkrijgt, kan een volgende sessie (aparte sessie van dit research-document) de v3 templates bouwen. Per specialist:

- [ ] Neem Section C replacement markdown als basis van de nieuwe template-string in `specialist-templates-v2.ts` (rename to `specialist-templates-v3.ts`)
- [ ] Voeg `<available_frameworks>` blok toe op basis van Section A
- [ ] Integreer Section D detection signals in `<framework_detection_guide>` per specialist
- [ ] Behoud machine-hook comments uit Section F in de output template
- [ ] Verifieer Section E global coverage — als <2 non-US sources, doe follow-up research

---

## 4. Wat dit document NIET garandeert

- Dat GPT exact deze structuur levert. Chris moet checken: als GPT afwijkt van het structured output mandaat in de GPT-prompt (zie `2026-04-14-gpt-deep-research-prompt.md`), dan moet het research opnieuw of handmatig naar dit format worden gebracht.
- Dat de frameworks correct worden toegepast door Sonnet 4.6. Dit vereist v3 prompt-testing (aparte sessie).
- Dat 20-40 vocabulary uplifts alle significant beter zijn dan huidige generieke termen. Er zit trade-off in te veel jargon (B1 Nederlands target vs academic taal).

---

## 5. Risico's + mitigatie

### Risico 1: GPT geeft vage "consider using Jobs to be Done"

Als GPT genereert zoals Anthropic waarschuwt tegen (vage "consider adding"), dan is de output niet pasteable.

**Mitigatie**: de GPT prompt in `2026-04-14-gpt-deep-research-prompt.md` eist **exact rewrite** per sectie, geen "consider adding". Re-run als output vaag blijkt.

### Risico 2: GPT kiest US-only sources

Anthropic's guidance is global coverage. GPT kan defaulten naar US-classics (Porter, Kotler, Christensen).

**Mitigatie**: de GPT prompt vraagt expliciet Section E ("Global coverage notes"). Review na rapport-ontvangst.

### Risico 3: 9e specialist voorstel

GPT-prompt zegt: "No new specialists... If you think a 9th is required, flag it in the executive summary — but do not write templates for it."

**Mitigatie**: negeer enig voorstel voor 9e specialist. v3 blijft 8 specialists.

### Risico 4: B1 Nederlands niveau verloren door jargon

Frameworks zoals "Theory of Constraints", "Jobs to be Done" zijn Engels / jargon. B1-Nederlands target kan conflicteren met framework-naming.

**Mitigatie**: in prompt: "Framework-namen mogen in het Engels als erkend, met Nederlandse parafrase erbij: 'Theory of Constraints (Nederlands: theorie van beperkingen)'. Uitleg blijft B1 Nederlands."

---

## 6. Integratie-timing

```
[Chris fires GPT deep research prompt]
      ↓
[GPT rapport, 15-25k woorden verwacht]
      ↓
[New session: "bouw v3 templates op basis van GPT rapport"]
      ↓
  - Start: lees dit document (09) als receiving contract
  - Vul: schrijf specialist-templates-v3.ts per specialist
  - Valideer: quick test op 1 tenant
      ↓
[Integration test session]
  - gstack-browse test met cocreators.com hands-off
  - Compare: 8/8 ≥800w, framework-naming visible, quote-count stijgt?
      ↓
[Ship als versie]
```

---

## 7. Checklist voor v3 integratie

- [ ] GPT rapport ontvangen en gelezen
- [ ] Per specialist: Section C → template string (in `specialist-templates-v3.ts`)
- [ ] Per specialist: Section A → `<available_frameworks>` blok
- [ ] Per specialist: Section D → `<framework_detection_guide>` blok
- [ ] Cross-specialist: consistency check (zelfde framework niet tegenstrijdig gebruikt door verschillende specialists)
- [ ] Section E global coverage verifieerd (≥2 non-US per specialist)
- [ ] Section F machine-hooks bewaard in template-string als HTML comments
- [ ] XML wrappings + success criteria + grounding discipline (uit doc 03, 07, 08) toegevoegd bovenop GPT output
- [ ] Token count check: total prompt (system + template + examples + sources) < 30k tokens
- [ ] Eén enkele test-run op cocreators.com + één op SaaS-bedrijf; vergelijk quality gates

---

## 8. Referenties

- `docs/superpowers/specs/2026-04-14-gpt-deep-research-prompt.md` — de GPT research brief (mandaat output structuur)
- Doc 03 — prompt engineering patterns waarop templates v3 moet rusten
- Doc 07 — grounding discipline die in elke v3 template moet zitten
- Doc 08 — quality gates die v3 output moet halen
- Doc 10 — synthese-checklist (deliverable van deze research library)
