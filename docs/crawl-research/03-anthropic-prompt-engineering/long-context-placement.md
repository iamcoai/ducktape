# 03.6 — Long context placement

**Kort antwoord**: bij onze 20k-60k token prompts (12 source docs + context) moeten bronnen **bovenaan** de prompt staan en de instructies + output template **onderaan**. Dit volgt Anthropic's #1 advies voor long-context workloads en levert tot 30% kwaliteitsuplift. De huidige templates doen dit NIET: bronnen zitten in het user-message midden, instructies zitten in het system message vóór de bronnen.

---

## Wat Anthropic zegt

Uit `prompting-best-practices` sectie "Long context prompting":

> When working with large documents or data-rich inputs (20k+ tokens), structure your prompt carefully to get the best results:
>
> **Put longform data at the top**: Place your long documents and inputs near the top of your prompt, above your query, instructions, and examples. This can significantly improve performance across all models.
>
> Note: **Queries at the end can improve response quality by up to 30%** in tests, especially with complex, multi-document inputs.

En:

> **Structure document content and metadata with XML tags**: When using multiple documents, wrap each document in `<document>` tags with `<document_content>` and `<source>` (and other metadata) subtags for clarity.

---

## Hoe onze huidige prompt eruitziet

Uit `seed-documents/route.ts:464-506`:

**System message** (r464-482):
```
Je bent {name}, specialist...
Je schrijft ÉÉN document...

HARDE REGELS:
- Schrijf 1200 woorden...
- NOOIT verzinnen...

TEMPLATE (volg exact deze sectie-structuur):
{template}
```

**User message** (r484-506):
```
Genereer het "{title}" document voor "{companyName}".

## JOUW BRONNEN (je mag ALLEEN deze gebruiken)

### Bron: 01-bedrijf-profiel.md
{content}
...

## CONTEXT VAN ANDERE SPECIALISTS
...

## JOUW OUTPUT
Schrijf nu het complete document...
```

**Probleem**: het template (de output-schema) zit in het **system message**, terwijl de bronnen in het **user message** staan. De hele Anthropic API rendert dit als:

```
[system] role + rules + TEMPLATE → [user] bronnen + context + "schrijf nu"
```

Claude krijgt de instructies eerst (inclusief template), dan de data. Dat is precies **omgekeerd** van Anthropic's long-context advies.

---

## Hoe v3 moet structureren

De volgorde moet worden:

### System message (kort, persona + absolute rules)

```
Je bent Alex, een gespecialiseerde onboarding-analist met een CEO-perspectief.
Je taak in deze flow is ÉÉN document te schrijven per onboarding-sessie.

Absolute regels:
1. Respecteer de grounding_discipline: alleen feiten uit <source_documents> + expliciete markers voor ontbrekende data.
2. Volg het <output_template> exact: sectie-structuur, H2 headers, woordtargets per sectie.
3. Extract quotes naar <relevant_quotes> VÓÓR je het hoofddocument schrijft.
4. Eindig met een self-check tegen <success_criteria>.

Alle overige instructies + bronmateriaal volgt in het user message.
```

System blijft kort (200-400 tokens). Het is de "identity layer", niet de werk-specifieke instructie.

### User message (alles in juiste long-context volgorde)

```xml
<source_documents>
  <document id="01-bedrijf-profiel">
    <source>{company_name} homepage</source>
    <content>{01_CONTENT}</content>
  </document>
  <document id="02-bedrijf-over-ons">
    <source>About page</source>
    <content>{02_CONTENT}</content>
  </document>
  <!-- ... tot 3 bronnen voor Alex ... -->
</source_documents>

<context_from_previous_specialists>
  <!-- alleen voor specialists uit latere rondes -->
</context_from_previous_specialists>

<brand_assets>
  <!-- alleen voor Lisa -->
  <colors>...</colors>
  <fonts>...</fonts>
  <logo>...</logo>
</brand_assets>

<grounding_discipline>
Elke zin moet één van drie zijn:
(a) directe quote met "> "..." — uit [doc_id]"
(b) expliciet "Niet vermeld op de website" + aanvul-vragen
(c) framework-definitie voor termen die je gebruikt
</grounding_discipline>

<examples>
  <example>...</example>
  <example>...</example>
</examples>

<output_template>
# Bedrijfsprofiel: {company_name}

<relevant_quotes>
  <!-- 5-10 quotes uit source_documents, met doc_id attributie -->
</relevant_quotes>

## Executive Summary
<!-- 3-4 zinnen, ≥80 woorden, 1-2 quotes -->

## Kernactiviteit & Propositie
<!-- Pas April Dunford's positioning framework toe. Voor positioning statement: 
     (who is it for) + (what category) + (what value) + (for what reason). -->

...
</output_template>

<success_criteria>
Voor je afsluit, verifieer:
- [ ] Totaal ≥800 woorden (excl frontmatter + code blocks)
- [ ] Elke sectie ≥80 woorden
- [ ] Minimaal 5 quotes verdeeld over minimaal 2 bronnen
- [ ] Geen placeholder-markers ({{x}}, [TODO])
- [ ] Geen hallucinatoire cijfers of klant-namen
</success_criteria>

<task>
Schrijf het complete Bedrijfsprofiel voor "{company_name}" volgens <output_template>. Begin met <relevant_quotes>, dan sectie-voor-sectie de body.
</task>
```

**Volgorde van belang**:

1. `<source_documents>` eerst — Claude heeft 20k+ tokens aan data bovenaan.
2. `<context_from_previous_specialists>` direct erna (het is ook data, niet instructie).
3. `<brand_assets>` als die van toepassing is.
4. `<grounding_discipline>` en `<examples>` vóór het template.
5. `<output_template>` en `<success_criteria>` vlak vóór de task.
6. `<task>` als laatste — de "query" die Claude activeert om te beginnen.

Dit geeft Claude eerst alle context, dan de regels, dan de structuur, dan de trigger.

---

## Quotes-first als long-context versterker

Dit komt ook uit Anthropic's long-context-tips, en sluit aan bij doc 03.2:

> **Ground responses in quotes**: For long document tasks, ask Claude to quote relevant parts of the documents first before carrying out its task. This helps Claude cut through the noise of the rest of the document's contents.

Dus binnen de `<output_template>` maken we `<relevant_quotes>` **verplicht de eerste output**. Dat is effectief een "soft extract-before-write" die Claude dwingt om door de bronnen te scannen vóór hij de body genereert.

---

## Context-grootte inschatting per specialist

Met de huidige `MAX_PAGES_PER_DOC = 10` en `MAX_PAGE_CONTENT_CHARS = 3000`:

| Specialist | Max source docs | Max context chars | Tokens (≈ /4) |
|---|---|---|---|
| Alex | 3 docs × 10 pages × 3000 = 90k chars | + previous specialist context 0 = 90k | ~22k tokens |
| Lisa | 2 docs × 30k + brand-assets 2k + alex 2k = 64k | ~16k tokens |
| Sanne | 3 docs × 30k + alex 2k = 92k | ~23k tokens |
| Sophie | 3 docs × 30k + 2 prev × 2k = 94k | ~24k tokens |
| Tom | 3 docs × 30k + alex 2k = 92k | ~23k tokens |
| Max | 3 docs × 30k + 2 prev × 2k = 94k | ~24k tokens |
| Mark | 3 docs × 30k + 2 prev × 2k = 94k | ~24k tokens |
| Victor | 0 source docs + 7 prev × 2k = 14k chars | ~3.5k tokens |

Allemaal ruim onder het 200k context window. **Maar**:

- Als een source doc daadwerkelijk 30k chars bevat (zeldzaam maar mogelijk bij rijke about-pagina's), is positie in de prompt des te belangrijker.
- Alex, Sanne, Sophie, Tom, Max, Mark zitten boven de 20k-drempel waarop Anthropic's 30% uplift-claim van toepassing is. Long-context placement pays off.

---

## Wat NIET in de prompt moet komen

Ook binnen long-context principes:

- **Niet alle 12 source docs** als een specialist alleen 3 nodig heeft. De hardcoded allowlist (`specialist-source-map.ts`) is hier goed.
- **Niet de volledige previous specialist outputs**. Het `.slice(0, 2000)` in `buildConstrainedPrompt` (r461) is aanvaardbaar maar aangeven: "[content afgekapt op 2000 chars]" zodat Claude weet dat er meer was.
- **Niet redundant doc-metadata** (bijv. de source doc title in zowel het `<source>` attribuut als in de body). One source of truth.

---

## Aanbevolen caps voor v3

- **Per source doc content**: 3000 chars/page × 10 pages = 30k chars max per source doc. Voor grondige doc (bijv. homepage met alle content): tot 3 pages = 9k chars.
- **Previous specialist slice**: 2000 chars per specialist is OK voor context, maar Victor zou profiteren van 3000-4000 chars per specialist (hij heeft synthese nodig).
- **Total user message**: target < 30k tokens voor goede cache-hit rates. Actueel bij Alex/Victor is dit geen probleem.

---

## Checklist voor v3

- [ ] System message: alleen role + absolute rules (≤400 tokens)
- [ ] User message: `<source_documents>` eerst, dan context, dan `<grounding_discipline>`, dan `<examples>`, dan `<output_template>`, dan `<success_criteria>`, dan `<task>`
- [ ] `<relevant_quotes>` als eerste output sectie (quotes-first)
- [ ] Bron-IDs consistent gebruikt in quotes + in source doc attributes
- [ ] Previous specialist truncatie expliciet gemarkeerd ("[content afgekapt]")

---

## Referenties

- Anthropic `prompting-best-practices` — "Long context prompting" sectie (30% uplift claim)
- Anthropic multi-document XML example (patient symptoms + records + appointment history)
- `seed-documents/route.ts:464-506` — huidige inverted structure (instructies vóór data)
- `source-document-mapper.ts:104-105` — huidige caps (3000 chars/page, 10 pages/doc)
