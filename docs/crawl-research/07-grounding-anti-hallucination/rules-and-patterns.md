# 07 — Grounding & anti-hallucinatie: constraint engineering patterns

**Doel**: hoe dwing je Sonnet 4.6 om **uitsluitend** te citeren uit bijgeleverde source documents? Welke patronen blijken te werken? Welke patronen falen?

Dit document bouwt op doc 03.3 (prompt-engineering kant) en vertaalt die principes naar **concrete template-architectuur**.

---

## De 4 lagen van grounding constraint

Van zwak naar sterk:

### Laag 1 — Contentment (zachte suggestie)

```
Baseer je op de website-bronnen.
```

Vertrouwt op Claude's goede bedoeling. **Fails** zodra de taak intrinsiek vraagt om inference (archetype, persona, positionering).

### Laag 2 — Negative constraints ("NOOIT verzinnen")

```
NOOIT verzinnen: geen feiten, getallen, namen, cases, of producten die niet in de bronnen staan.
NOOIT algemene industrie-kennis gebruiken.
```

Dit is de huidige state (`seed-documents/route.ts:474-475`). Probleem: de modelinterpretatie is "don't hallucinate" wat in 95% werkt maar de resterende 5% rafelranden produceert (zeldzame klant-naam pops, een "typisch in de industrie..."-zin die slipt). En negative rules geven Claude geen *positief handvat* voor wat te doen als de bron ontbreekt.

### Laag 3 — Positive decision tree ("each sentence must be one of three types")

```xml
<grounding_discipline>
Elke inhoudelijke zin in je output moet één van deze drie types zijn:

1. **Gegrond in bronnen**: een directe quote of parafrase met bron-attributie.
   Format: > "exacte tekst" — uit [doc_id]
   
2. **Expliciet ontbreken-gemarkeerd**: als de bronnen deze informatie niet bevatten.
   Format: "Niet vermeld op de website — aanbevolen aanvulvragen: ..."
   
3. **Framework-definitie**: een expliciete definitie van een term of model die je gebruikt.
   Format: "Het concept 'X' verwijst volgens [author-framework] naar ..."

Andere zinnen (interpretatie, industrie-kennis, verzonnen feiten) zijn verboden.

Voorbeelden van correct:
> "Wij helpen MKB-bedrijven hun cashflow optimaliseren." — uit [01-bedrijf-profiel]
Niet vermeld op de website — aanbevolen aanvulvragen: Welke omzet-range bedient dit bedrijf?
Een 'value proposition' omvat volgens Dunford (2019) vier componenten: voor wie, welke categorie, welke waarde, waarom.

Voorbeelden van fout:
"Dit bedrijf heeft waarschijnlijk 10-50 medewerkers." (verzonnen, geen bron)
"In de SaaS-industrie is 30% churn normaal." (industrie-kennis, geen bron)
"Acme Logistics heeft 200 klanten." (geen citaat/attributie)
</grounding_discipline>
```

Dit is **significantly stronger** dan Laag 2 omdat:
- Claude heeft een *positief* decision-tree per zin. Bij elke gedachte "wat schrijf ik nu?" past hij een van de 3 types toe.
- De voorbeelden (correct/fout) maken de discipline concreet meetbaar.
- De "framework-definitie" optie geeft ruimte om expert vocabulary te gebruiken **mits geëxpliciteerd** — geen impliciete industrie-kennis, wel expliciete framework-toepassing.

### Laag 4 — Absolute constraint met structured output validation

```xml
<grounding_discipline>
<!-- laag 3 hierboven -->

<absolute_constraint>
Bij afsluiting genereer je een <source_ledger> blok met elk inhoudelijk feit uit je document en de bron-ID waar het vandaan komt:

<source_ledger>
- "Wij helpen MKB-bedrijven..." [doc:01-bedrijf-profiel]
- "Opgericht in 2017 door..." [doc:02-bedrijf-over-ons]
- "Brand primary color: #3BA7E0" [brand-assets]
- "Sales cycle: consultative (6-12 maanden)" [niet vermeld — interpretation van consultative pricing model]
</source_ledger>

Als een zin niet in de ledger kan worden gemarkeerd met een bron of expliciete "niet vermeld" markering, herschrijf of verwijder die zin.
</absolute_constraint>
</grounding_discipline>
```

Dit is post-hoc self-verification. Vereist meer tokens (output ~150 extra voor de ledger) maar geeft een **machine-checkable** grounding-trace. Bij v3 kan de seed-documents route de ledger parsen en alerts genereren als er uitspraken zijn zonder bron-attributie.

---

## Welke laag voor welke specialist?

Voor onboarding, **Laag 3 is de juiste default**. Laag 4 is overkill (extra tokens, complexiteit) voor een non-critical document. Laag 2 alleen is te zwak gezien de observaties uit doc 05.

Per specialist:

| Specialist | Laag | Rationale |
|---|---|---|
| Alex | 3 | Bedrijfsprofiel is centraal, andere specialists bouwen erop |
| Lisa | 3 + brand-assets XML | Brand claims zijn subjectief-risky, framework-naming (Mark&Pearson) is ecscape-valve |
| Sanne | 3 | ICP claims moeten eigendom zijn van de bronnen, niet industrie-kennis |
| Sophie | 3 | FAQ + testimonials = rijke grounded content, laag 3 volstaat |
| Tom | 3 + empty-source fallback | Placeholder-zwaar → framework-naming helpt (JTBD, Lean Canvas) |
| Max | 3 | Pricing is concreet; consultative-sales edge case vereist duidelijke markering |
| Mark | 3 + framework-naming | Operations is theoretisch (TOC, Lean) → expliciete framework-def's |
| Victor | 3 + conflict-markers | Cross-specialist synthese → markeer conflicts zichtbaar |

Voor Victor specifiek:

```xml
<victor_grounding_extension>
Je grondt niet op <source_documents> (die zijn leeg voor jou) maar op <previous_specialist_analyses>. 
Regels:
- Elke claim attribueer je aan een specialist: "Volgens Alex in <analysis id='alex'>..."
- Bij **conflicten** tussen specialists, markeer expliciet:
  > ⚠️ Conflict tussen Alex en Sanne: Alex duidt het bedrijf als 'mid-market' aan 
    (bron: <analysis id="alex">), Sanne als 'enterprise' (bron: <analysis id="sanne">). 
    Aanbeveling: valideer met gebruiker welke positionering klopt.
- Bij **synthese-inzichten** (dingen die geen individuele specialist benoemde maar cross-analyses zichtbaar worden): markeer als synthesis:
  > 🔗 Synthese-inzicht: Uit combinatie van Tom (product maturity) + Sophie (customer churn patterns) 
    volgt een product-market fit risico dat geen enkele specialist expliciet benoemde.
</victor_grounding_extension>
```

---

## Wat NIET werkt — anti-patronen

### ❌ "Je moet de volgende informatie ophalen uit de website"

Deze frasering suggereert dat Claude online browsing doet. Hij heeft daar geen tools voor in onze use-case. Dit kan model-verwarring veroorzaken (Claude zoekt naar een tool-call die niet bestaat, output wordt incoherent).

**Beter**: "De volgende bronnen zijn uit de website geëxtraheerd en beschikbaar in `<source_documents>`. Gebruik uitsluitend deze bronnen."

### ❌ Constraint-lijst langer dan 10 items

```
- NOOIT verzinnen
- NOOIT hallucineren  
- NOOIT algemene kennis
- NOOIT aannames
- NOOIT speculeren
...
```

Claude's attention wordt verdeeld; sommige rules worden genegeerd. 3-5 strong rules > 15 vage verboden.

### ❌ "Be careful" / "CRITICAL" / "IMPORTANT"-stapeling

Uit Anthropic's guidance voor Opus 4.6: *"Dial back the aggressive language. Where you might have said 'CRITICAL: You MUST use this tool when...', you can use more normal prompting."*

Stapelen van CAPS+exclamations → overtriggert defensieve mechanismen op 4.6 → slechtere output.

### ❌ Prefill met `<quotes>` openingstag

Op Opus 4.6 error. Op Sonnet 4.6 deprecated. Gebruik `<output_template>` met `<relevant_quotes>` als eerste sectie om hetzelfde effect te krijgen zonder prefill.

### ❌ "As an AI model, you should..." framing

Ondermijnt de role/persona van de specialist. Claude valt terug op default-assistant-mode in plaats van Alex/Lisa/etc.

### ❌ Grounding instructie in user message bottom

```
<source_documents>...</source_documents>
<task>schrijf het document</task>
<grounding_rules>...</grounding_rules>  <!-- TE LAAT -->
```

Grounding rules moeten **vóór** de task prompt komen, zodat Claude ze heeft verwerkt wanneer hij aan de write-actie begint.

---

## Wat WEL werkt — best practices (geconsolideerd)

1. **XML source wrapping** — `<source_documents><document id="xxx">...</document></source_documents>`. Doc 03.1.
2. **Quotes-first pattern** — `<relevant_quotes>` als eerste sectie van output. Doc 03.2.
3. **Positive decision-tree per zin** (Laag 3). Dit document.
4. **Empty-source concrete fallback** — 2-3 aanvul-vragen per sectie, niet generieke "moet handmatig worden aangevuld". Doc 05, doc 06.
5. **Framework-naming** — als model moet redeneren voorbij raw content, geef het framework-naam + definitie zodat redenatie gegrond is. Doc 09.
6. **Success criteria met self-check** — "voor je afsluit, verifieer: X, Y, Z". Doc 08.
7. **Source-ID attributie in quote format** — `> "quote" — uit [doc_id]`. Onmisbaar voor post-hoc verificatie.

---

## Concreet template patroon voor v3

```xml
<!-- IN SYSTEM MESSAGE (cachable) -->

<role>Je bent {name}, specialist {title}...</role>

<absolute_rules>
1. Respecteer <grounding_discipline>.
2. Volg <output_template> exact.
3. Eindig met <success_criteria> self-check.
</absolute_rules>

<grounding_discipline>
<!-- Laag 3 content, met correct/fout voorbeelden -->
</grounding_discipline>

<output_template>
# {title}: {company_name}

<relevant_quotes>
  <!-- Extract 5-10 quotes uit <source_documents> hier, met attributie -->
</relevant_quotes>

## Executive Summary
<!-- ≥80 woorden, ≥1 quote of expliciet "Niet vermeld" -->

## {next section}
<!-- etc -->
</output_template>

<success_criteria>
- Totaal ≥800 meaningful words (excl. frontmatter, code blocks, bullet markers)
- Elke H2-sectie ≥80 woorden
- Minimaal 5 quotes verdeeld over minimaal 2 bron-docs
- Geen placeholder-markers
- Geen verzonnen metrics of klant-namen
Als één fails, herschrijf betreffende sectie VOORDAT je afgeeft.
</success_criteria>
```

```xml
<!-- IN USER MESSAGE (non-cachable per tenant) -->

<source_documents>
  <document id="01-bedrijf-profiel">...</document>
  <document id="02-bedrijf-over-ons">...</document>
</source_documents>

<context_from_previous_specialists>
  <analysis specialist="alex">...</analysis>
</context_from_previous_specialists>

<task>
Schrijf het complete {title} document voor "{company_name}" volgens <output_template>. Begin met <relevant_quotes>, dan sectie-voor-sectie de body.
</task>
```

---

## Verifieerbaarheid van de aanpak

Na elke specialist run kan de route (seed-documents) post-hoc checks doen:

1. **Quote count per bron**: regex-parse output voor `> "..."` patterns + `— uit [doc_id]` attribuut. Count per source-doc.
2. **"Niet vermeld" sectioneel**: welke secties bevatten deze marker. Als >40% van secties, flag.
3. **Source-ID references**: elke `[doc_id]` in output moet matchen met een `<document id="...">` in de input.
4. **Hallucinatie flags**: regex voor verdachte patterns (percentage-zonder-quote, jaartal-zonder-quote, bedrijfsnaam-buiten-quotes).

Bij V3 kunnen deze checks als extra `generationStatus`-veld terug naar UI: `{status: 'success', grounding: {quotes: 8, missingSections: 0, hallucinationFlags: 0}}`.

---

## Checklist voor v3 grounding

- [ ] `<grounding_discipline>` met Laag 3 decision-tree en correct/fout examples
- [ ] `<empty_source_handling>` met concrete aanvul-vragen per sectie
- [ ] `<relevant_quotes>` as eerste output-sectie (quotes-first)
- [ ] Source-ID attributie format consistent: `> "quote" — uit [doc_id]`
- [ ] `<success_criteria>` met per-sectie minimum + self-check
- [ ] Victor-specifieke conflict/synthese markers
- [ ] Post-hoc grounding check in route (optional, voor v3.1)

---

## Referenties

- Anthropic `prompting-best-practices` — positive-vs-negative framing
- Anthropic `<investigate_before_answering>` canonical pattern
- Anthropic long-context-tips — quote-first pattern
- Doc 03.3 — prompt engineering kant van grounding
- `seed-documents/route.ts:474-475` — huidige zwakke rules
