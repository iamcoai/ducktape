# 10 — Template rewrite v3: synthesis en per-specialist checklist

**Doel**: consolidatie van subfolders 01-09 in één actionable checklist per specialist. Dit is de **brief voor de volgende sessie** die v3 templates daadwerkelijk schrijft.

Dit document is expliciet géén template-zelf. Het is de spec.

---

## 1. Cross-specialist baseline (geldt voor alle 8)

Elke v3 template moet de volgende structuur hebben:

### 1.1 System message (cachable, ~400-500 tokens)

```xml
<role>
Je bent {displayName}, specialist {title} van het COCREATORS onboarding-team.
Je taak: schrijf ÉÉN wiki-document op basis van website-bronnen en context van eerder 
onderzochte specialisten.
</role>

<absolute_rules>
1. Respecteer <grounding_discipline>: alleen feiten uit <source_documents> + expliciete 
   markers voor ontbrekende data.
2. Volg <output_template> exact: sectie-structuur, H2 headers, woordtargets.
3. Extract quotes naar <relevant_quotes> VÓÓR je het hoofddocument schrijft.
4. Eindig met een self-check tegen <success_criteria>.
5. Begin direct met "# {title}: {company_name}", geen preamble.
</absolute_rules>
```

Reference: doc 03.1, 03.6 (structuur), 03.4 (preamble), 07 (grounding_discipline).

### 1.2 Template/rules message (cachable, ~2500-3500 tokens)

Bevat:
- `<grounding_discipline>` (doc 07, Laag 3)
- `<empty_source_handling>` met concrete aanvul-vraag-voorbeelden (doc 06, 07)
- `<available_frameworks>` per specialist (doc 09)
- `<framework_detection_guide>` per specialist (doc 09)
- `<output_template>` met H2-structuur + HTML-comments per sectie
- `<success_criteria>` met checkbar items (doc 08)
- 1-2 `<example>` blokken (doc 03.5)

### 1.3 User message (dynamic, per tenant)

```xml
<source_documents>
  <document id="{doc_id}">
    <source>{human-readable title}</source>
    <content>{raw content, max 30k chars}</content>
  </document>
  ...
</source_documents>

<context_from_previous_specialists>
  <analysis specialist="{id}" title="{title}">
    {content, max 2000 chars}
    [content afgekapt na 2000 chars]
  </analysis>
  ...
</context_from_previous_specialists>

<!-- Lisa only -->
<brand_assets>
  {JSON}
</brand_assets>

<task>
Schrijf het complete {title} document voor "{company_name}" volgens <output_template>.
Begin met <relevant_quotes>, dan sectie-voor-sectie de body.
</task>
```

Reference: doc 03.6 (long-context placement), 04.1 (cache boundaries), 07 (grounding).

### 1.4 AI SDK call configuratie

```ts
streamText({
  model: getModelForSpecialist(specialistId),  // Sonnet 4.6, behalve Victor: Opus 4.6
  messages: [
    { role: 'system', content: [{ type: 'text', text: characterLayer }],
      providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' } } } },
    { role: 'system', content: [{ type: 'text', text: templateLayer }],
      providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' } } } },
    { role: 'user', content: [{ type: 'text', text: dynamicLayer }] },
  ],
  maxOutputTokens: specialistId === 'victor' ? 12000 : 8000,
  temperature: 0.3,
  providerOptions: {
    anthropic: {
      thinking: { type: 'adaptive' },
    },
  },
  abortSignal: controller.signal,
});
```

Reference: doc 02 (model selection), 04.1 (caching), 04.2 (streamText), 04.3 (token budget).

### 1.5 Post-hoc quality gates (server-side, in route)

Na `await result.text`:

1. `meaningfulWordCount(text)` ≥ 800
2. Elke H2-sectie `≥ 60w`
3. Alle template H2-secties aanwezig
4. `quoteCount ≥ 5`, `uniqueSources ≥ 2`
5. Geen placeholder markers
6. Geen hallucination-flag-regex matches

Status: `success` / `partial` / `failed`.

Reference: doc 08.

---

## 2. Per-specialist checklist

Voor elke specialist hieronder, de v3-specs.

### 2.1 Alex — Bedrijfsprofiel

**Bronnen**: `01-bedrijf-profiel`, `02-bedrijf-over-ons`, `03-bedrijf-team` (unchanged)

**Frameworks** (uit doc 09, awaiting GPT):
- April Dunford — Positioning (Obviously Awesome, 2019)
- Simon Sinek — Start With Why (2009)
- Jim Collins — Good to Great (2001)
- Clayton Christensen — Jobs to be Done (2016)
- Peter Drucker — Management fundamentals

**Sections in output template**:
- `<relevant_quotes>`
- `## Executive Summary` (≥80w, Sinek Why-How-What)
- `## Kernactiviteit & Propositie` (Dunford 4-component)
- `## Missie, Visie & Waarden` (grounded quotes only)
- `## Team & Organisatie` (names + functions, no invented bios)
- `## Marktpositie & Positionering` (explicit category design, competitors)
- `## Sterke Punten (uit website)` (claims met bron-attributie)
- `## Aandachtspunten & Gaten` (concrete vragen, niet "moet aangevuld")
- `## Aanbevelingen voor het AI team` (actionable)

**Edge cases to handle**:
- Edge 20: team page zonder bios → format "Naam — Functie"
- Edge 3: 1-pager → handle gracefully, focus op hero + services mention

**Model**: Sonnet 4.6, effort medium.

### 2.2 Lisa — Brand Identity & Communicatie

**Bronnen**: `01-bedrijf-profiel`, `02-bedrijf-over-ons` PLUS `07-klant-faq` + `10-content-blog` (**NIEUW**, doc 05 § 3)

Rationale: Lisa's chronische <800w komt omdat homepage+about weinig voice samples bevatten. FAQ + blog hebben de echte brand voice in running text.

**`specialist-source-map.ts` update nodig**:
```ts
{
  specialistId: 'lisa',
  ...
  sourceDocIds: [
    '01-bedrijf-profiel',
    '02-bedrijf-over-ons',
    '07-klant-faq',      // NEW
    '10-content-blog',   // NEW
  ],
  useAssetMetadata: true,
  ...
}
```

**Frameworks** (uit doc 09):
- Mark & Pearson — 12 Archetypes (Hero and the Outlaw, 2001)
- Marty Neumeier — Brand Gap (2003)
- Jennifer Aaker — Brand Personality Dimensions
- David Aaker — Brand Equity
- Al Ries & Jack Trout — Positioning (1981)
- Byron Sharp — How Brands Grow (2010)

**Sections**:
- `<relevant_quotes>` (incl. van FAQ + blog voor voice)
- `## Brand Essence`
- `## Tone of Voice` (3 geciteerde samples vereist)
- `## Merk Archetype` (Mark & Pearson explicit, motivate from voice samples)
- `## Kernboodschap`
- `## Visuele Identiteit` (scrapeAssets JSON gebruikt)
- `## Communicatie Do's & Don'ts`
- `## Tagline & Slogans` (empty handling: "Niet vermeld, check: e-mail signatures / LinkedIn bio / pitch deck")
- `## Doelgroep-aanspreking` ("u" vs "je" met voorbeelden)
- `## Aanbevelingen voor het AI team`

**Edge cases**:
- Edge 2: B2B zonder testimonials → use FAQ + blog als voice samples
- Edge 5: site met weinig tekst → fallback op scrapeAssets JSON heavier

**Model**: Sonnet 4.6, effort medium.

### 2.3 Sanne — Doelgroep, Marketing & Groei

**Bronnen**: `01-bedrijf-profiel`, `04-aanbod-diensten`, `09-klant-reviews` (unchanged)

**Frameworks**:
- Adele Revella — Buyer Personas (2015)
- Bob Moesta — Demand-Side Sales (2020) / Jobs to be Done
- Sean Ellis — PMF framework
- Brian Balfour — Growth Loops (Reforge)
- Andrew Chen — The Cold Start Problem (2021)

**Sections**:
- `<relevant_quotes>`
- `## Ideale Klant (ICP)` (ICP-framework met "Fit/Intent" twee-assen)
- `## Klantsegmenten` (B2B/B2C, industries, personas)
- `## Primaire Doelgroep` (decision maker vs influencer)
- `## Secundaire Doelgroep`
- `## Klant-uitspraken & Bewijs` (only literal testimonials from source)
- `## Groeimotor` (Balfour's growth loops framework)
- `## Actieve Kanalen`
- `## Funnel Maturity`
- `## North Star Metric (voorstel)` (Ellis framework)
- `## Aanbevelingen voor het AI team`

**Model**: Sonnet 4.6, effort medium.

### 2.4 Sophie — Klanten & Customer Success

**Bronnen**: `07-klant-faq`, `09-klant-reviews`, `08-klant-contact` (unchanged)

**Frameworks**:
- Lincoln Murphy — Sixteen Ventures customer success frameworks
- Nick Mehta — Customer Success (Gainsight, 2016)
- Fred Reichheld — NPS (2003)
- Gainsight — Health Score methodology

**Sections**:
- `<relevant_quotes>`
- `## Top FAQ` (literal Q&A from source)
- `## Klanttypen & Persona's`
- `## Veelvoorkomende Bezwaren`
- `## Klantreis Analyse`
- `## Succes-verhalen Patronen`
- `## Churn-signalen` (alleen als evidence in reviews)
- `## Customer Success Blueprint`
- `## Upsell-kansen`
- `## Ondersteuning (service level)`
- `## Aanbevelingen voor het AI team`

**Model**: Sonnet 4.6, effort medium.

### 2.5 Max — Sales Playbook

**Bronnen**: `04-aanbod-diensten`, `05-aanbod-prijzen`, `08-klant-contact` (unchanged)

**Frameworks**:
- Neil Rackham — SPIN Selling (1988)
- Matt Dixon — The Challenger Sale (2011) / The JOLT Effect (2022)
- MEDDIC / MEDDPICC
- Chris Voss — Never Split the Difference (2016)

**Sections**:
- `<relevant_quotes>`
- `## Propositie & Value Pitch` (3-zin pitch)
- `## Prijsmodel` (literal uit 05-aanbod-prijzen)
- `## Gemiddelde Dealgrootte (schatting)` (range)
- `## Sales Cycle` (transactional vs consultative)
- `## Pipeline Stages (voorstel)` (5-8 stages)
- `## Ideale Lead Criteria` (MEDDIC)
- `## Pricing Objecties`
- `## Upsell & Cross-sell`
- `## Sales Assets op de Website` (check voor demos/calculators)
- `## SPIN-vragen per Stage`
- `## Aanbevelingen voor het AI team`

**Edge cases**:
- Edge 17: "Contact us for quote" → expliciete consultative-sales markering, schat dealsize uit cases

**Model**: Sonnet 4.6, effort medium.

### 2.6 Tom — Aanbod & Product Analyse

**Bronnen**: `04-aanbod-diensten`, `06-aanbod-cases`, `05-aanbod-prijzen` + **fallback context injection** indien ≥2 placeholder (doc 05 § 4)

Implementation: in `buildConstrainedPrompt`, check of ≥50% van Tom's bronnen isEmpty → include `01-bedrijf-profiel` content als secondary context.

**Frameworks**:
- Marty Cagan — Inspired (2018) / SVPG
- Teresa Torres — Continuous Discovery Habits (2021)
- Noriaki Kano — Kano Model
- Eric Ries — Lean Startup (2011)
- RICE prioritisation

**Sections**:
- `<relevant_quotes>`
- `## Kernaanbod`
- `## Product Structuur` (categorieën/modules/pakketten)
- `## Complexiteit` (simpel vs consultancy)
- `## Aanvullende Diensten`
- `## Use Cases & Toepassingen`
- `## Differentiators`
- `## Prijs-Waarde Verhouding` (value-based pricing)
- `## Productlevenscyclus` (early/growth/mature)
- `## Support & Onderhoud`
- `## Aanbevelingen voor het AI team`

**Edge cases**:
- Edge 2: placeholder-zware bronnen → invoke fallback context
- Edge 18: 50+ services cap → "deze 15 zijn representatief"

**Model**: Sonnet 4.6, effort medium.

### 2.7 Mark — Operations & Delivery

**Bronnen**: `02-bedrijf-over-ons`, `06-aanbod-cases`, `10-content-blog` (unchanged)

**Frameworks**:
- Eliyahu Goldratt — Theory of Constraints / The Goal (1984)
- Toyota Production System — Kaizen (Imai, 1986)
- Frederic Laloux — Reinventing Organizations (2014)
- Ikujiro Nonaka — SECI knowledge creation (1995)
- Gary Hamel — Humanocracy

**Sections**:
- `<relevant_quotes>`
- `## Bedrijfsstructuur`
- `## Delivery Model`
- `## Klantreis (operationeel)`
- `## Workflows & Processen` (check voor Scrum, PRINCE2, Kaizen mentions)
- `## Tools & Tech Stack`
- `## Kwaliteitsborging`
- `## Capaciteit & Schaalbaarheid`
- `## Bottlenecks (voorspelbaar)` (Theory of Constraints)
- `## Automatiseringskansen`
- `## Aanbevelingen voor het AI team`

**Model**: Sonnet 4.6, effort medium.

### 2.8 Victor — Groei, KPI's & Bottlenecks

**Bronnen**: **géén** source documents (synthetiseert alle andere specialists)

**Previous specialist access**: alle 7 voor Victor. Truncation: 3000 chars per specialist (ipv 2000 voor anderen, omdat Victor inhoudelijk meer nodig heeft).

**Frameworks**:
- John Doerr — OKRs / Measure What Matters (2018)
- Sean Ellis — North Star framework
- Dave McClure — AARRR / Pirate Metrics
- Andy Grove — High Output Management (1983)
- Ray Dalio — Principles (2017), decision rules

**Sections** (all anchored in previous specialists):
- `<relevant_specialist_quotes>` (ipv raw quotes — references naar specialist outputs)
- `## Business Snapshot` (3 alineas from all 7)
- `## Groei Kansen` (Sanne + Max combo)
- `## Operationele Bottlenecks` (Mark + Theory of Constraints)
- `## Product-Markt Fit Assessment` (Tom + Sophie)
- `## Brand-Product Alignment` (Lisa + Alex)
- `## Kritieke KPI's (voorstel)` (OKR framework, 5-7 KPIs)
- `## North Star Metric (definitief)` (Ellis)
- `## 30-60-90 Dag Actieplan`
- `## Red Flags` (incl. cross-specialist conflicts)
- `## Conclusie`

**Special Victor XML**:
```xml
<victor_synthesis_rules>
- Citaten zijn naar specialists, niet naar websitebronnen: "Volgens Alex (<analysis id='alex'>): ..."
- Conflicten expliciet markeren: "> ⚠️ Conflict tussen Alex en Sanne over positioning..."
- Synthese-inzichten markeren: "> 🔗 Synthese: uit combinatie van Tom + Sophie volgt..."
- Geen nieuwe feiten introduceren — alleen patronen + conflicten + synthese van wat eerder werd geschreven.
</victor_synthesis_rules>
```

**Model**: **Opus 4.6** (uit doc 02), effort high, maxOutputTokens 12000.

---

## 3. Code wijzigingen buiten templates

Niet puur template-content; code-side updates:

### 3.1 `app/src/lib/onboarding/specialist-source-map.ts`

- Lisa's `sourceDocIds` uitgebreid naar 4 (incl. FAQ + blog)
- Tom's config: voeg `fallbackContextOnPlaceholder: true` flag toe (voor inject-secondary bij ≥50% placeholder)
- Victor: `contextSpecialistTruncation: 3000` (ipv shared 2000)

### 3.2 `app/src/app/api/onboarding/seed-documents/route.ts`

- Migrate `generateText` → `streamText`
- Messages array met 2 cache breakpoints + user message
- Per-specialist model resolution: Sonnet 4.6 default, Opus 4.6 voor Victor
- Provider options: adaptive thinking + effort
- Post-hoc quality gates: `evaluateQuality()` aanroep na stream
- SSE events: `chunk`, `cache-hit`, `quality-result`
- Template fallback rewrite: "structured handover-back-to-user" ipv letterlijke template copy
- KnowledgeFile metadata flag `isTemplateFallback: true` voor idempotency

### 3.3 `app/src/lib/onboarding/quality-gates.ts` (nieuwe module)

```ts
export function countMeaningfulWords(text: string): number { ... }
export function extractSections(text: string): Section[] { ... }
export function extractTemplateSections(template: string): string[] { ... }
export function evaluateQuality(result, config, template, sourceDocsText): QualityResult { ... }
export function determineStatus(q: QualityResult): 'success' | 'partial' | 'failed' { ... }
```

### 3.4 `app/src/lib/onboarding/specialist-templates-v3.ts` (nieuwe file)

Nieuwe templates per specialist, gebouwd op basis van GPT research (na ontvangst). Vervangt `-v2.ts`.

### 3.5 `app/src/lib/provider-routing.ts`

- `getModelForSpecialist(specialistId)` helper: Sonnet 4.6 default, Opus 4.6 voor Victor
- Migrate model-id van `claude-sonnet-4-20250514` → `claude-sonnet-4-6`

---

## 4. Acceptance criteria voor v3

Voor v3 als "af" te kunnen noemen, moet een test op een echt B2B bedrijf (bijv. cocreators.com hands-off) deze metrics halen:

| Metric | V2 huidig | V3 target |
|---|---|---|
| Totale tijd | 8:34 | ≤10 min |
| Source docs | 12/12 | 12/12 |
| Wiki docs ≥800w (meaningful) | 7/8 | **8/8** |
| Total wiki woorden | 7540 | ≥8000 |
| Gemiddelde quote count per doc | ~3 | **≥5** |
| Unique source refs per doc (avg) | ~1.5 | **≥2** |
| Hallucination flags | onbekend | 0 |
| Template placeholder markers | 0 | 0 |
| Cache-hit rate (retry scenario) | 0% | **≥30%** |
| BrandConfig sync 4 velden correct | 0/4 | **4/4** |
| UI-DB desync visible | ja | **nee** (via stream-chunks + DB polling) |
| LLM mode transparency (retry visible) | nee | **ja** (retry-start SSE event) |
| Cost per onboarding | ~$0.05 (Sonnet 4) | ≤$0.40 (Sonnet 4.6 + Opus Victor) |

---

## 5. Dependency-ordening voor implementation

Beveel deze volgorde aan de volgende sessie:

1. **Migrate model-id Sonnet 4 → Sonnet 4.6**: in één commit, one-liner. Test on existing templates for regressie. Verwachting: lichtelijk betere output, geen breaking changes.
2. **Implement quality-gates module**: onafhankelijk van templates, kan parallel.
3. **Migrate generateText → streamText** in seed-documents route. Nieuwe SSE events. UI wiring.
4. **Implement v3 templates voor 1 specialist** (suggest: Alex als eerste, rijkste bronnen). Test end-to-end.
5. **Roll out v3 templates to all 8**: na validatie op 1.
6. **Add caching breakpoints**: secondary optimalisatie, niet blocker voor launch.
7. **Add Victor Opus routing**: tegelijk of vlak na v3 templates.
8. **Hands-off test**: volledig scorecard meting (148 punten protocol).

---

## 6. Out of scope voor v3 (verwijs door naar V2.2+)

- Asset-discovery scraper uitbreiding (V2.1 plan)
- Source-doc synthesis laag met Opus (V2.1 plan aanpak A/B/C)
- Machine products (SEO Machine, Sales Machine) — machine-hooks blijven dormant
- Meertalige detect + prompt-switch
- Responsive UI polish
- Empty-scrape fail-early screen

---

## 7. Open vragen voor Chris (pre-implementation)

1. **Sonnet 4.6 effort default**: medium of high? Medium is Anthropic's aanbevolen default voor 4.6; high geeft betere kwaliteit maar langzamer. Test beide?
2. **Victor Opus 4.6 acceptabel**: kosten gaan van ~$0.05 naar ~$0.40 per onboarding. Is dit OK voor het product? (Answer affects cost model.)
3. **Lisa bronnen uitbreiding**: voegt FAQ + blog toe. Kan een edge case geven waarbij Lisa over content schrijft die eigenlijk bij Sanne/Sophie hoort. Acceptable trade-off?
4. **Fallback output rewrite**: structured handover-back-to-user ipv template copy. Agree met deze richting?
5. **GPT deep research**: wanneer doe je die run? Dit research library is klaar, maar v3 templates wachten op GPT output.
6. **Mentale hoedanigheid migratie**: huidige code gebruikt `claude-sonnet-4-20250514`. Direct migreren naar 4.6 voordat template v3 rewrite? Of tegelijk?

---

## 8. Referenties

- Doc 01 — runtime flow
- Doc 02 — model selection
- Doc 03.1-03.6 — Anthropic prompt engineering patterns
- Doc 04.1-04.3 — Vercel AI SDK patterns
- Doc 05 — empirische findings
- Doc 06 — edge cases
- Doc 07 — grounding & anti-hallucinatie
- Doc 08 — quality gates
- Doc 09 — GPT research receiving contract
- `app/src/lib/onboarding/specialist-templates-v2.ts` — huidige templates (baseline)
- `app/src/lib/onboarding/specialist-source-map.ts` — config om te updaten
- `app/src/app/api/onboarding/seed-documents/route.ts` — code die v3 moet rewriten
