# 03.5 — Few-shot examples

**Kort antwoord**: few-shot examples zijn één van Anthropic's sterkste hefbomen voor consistentie in output-format, toon en structuur. Voor onze onboarding templates lonen **1-2 shot examples per specialist** (niet 3-5 zoals default guidance) omdat de input-bronnen per tenant verschillen. De examples moeten aan 3 eisen voldoen: **relevant, divers, XML-gestructureerd**.

---

## Wat Anthropic zegt

Uit `prompting-best-practices`:

> Examples are one of the most reliable ways to steer Claude's output format, tone, and structure. A few well-crafted examples (known as few-shot or multishot prompting) can dramatically improve accuracy and consistency.
>
> When adding examples, make them:
> - **Relevant:** Mirror your actual use case closely.
> - **Diverse:** Cover edge cases and vary enough that Claude doesn't pick up unintended patterns.
> - **Structured:** Wrap examples in `<example>` tags (multiple examples in `<examples>` tags) so Claude can distinguish them from instructions.
>
> Include 3–5 examples for best results.

---

## Waarom 1-2 (niet 3-5) voor onze use-case

Anthropic's 3-5 advies is voor **classificatie of structured extraction** tasks waar het output-patroon strikt is. Onze onboarding specialists produceren **800-1800 woord markdown documenten met template-secties** — een 3-5 shot prompt zou 4000-6000 woord aan voorbeelden toevoegen aan de input. Gevolg:

- **Token-budget explodeert**: de 12 source docs + 2000-chars specialist-context + 3-5 × 1500-woord examples = tot 80k+ tokens input. Ruim onder 200k context, maar wel kostbaar en cache-onvriendelijk.
- **Input dilution**: het bronmateriaal van de *huidige tenant* wordt verdund door voorbeelden van *andere* bedrijven. Claude kan in verwarring raken over welke details bij welk bedrijf horen.
- **Framework-contamination**: als één example een sterk framework toepast (Mark & Pearson archetype), kan Claude dat framework overnemen ook voor een tenant waar het niet past.

**Aanbeveling**: 1 krachtig example dat de structuur, toon, en grounding-discipline demonstreert. Optioneel een 2e voor een **edge case** (bijv. bedrijf met veel placeholder-bronnen).

---

## Voorbeeld 1: "ideal output" example voor Alex

```xml
<example>
<scenario>Bedrijf met rijke website: B2B service company, duidelijke about-pagina, team page.</scenario>

<source_documents_summary>
- 01-bedrijf-profiel: 450w, homepage + hero + services overview
- 02-bedrijf-over-ons: 1200w, mission/vision/founded-year
- 03-bedrijf-team: 800w, 8 teamleden met roles
</source_documents_summary>

<ideal_output>
# Bedrijfsprofiel: Acme Logistics BV

<relevant_quotes>
  <quote doc="01-bedrijf-profiel">"Wij verlagen transportkosten voor e-commerce bedrijven met 30% door onze AI routing engine."</quote>
  <quote doc="02-bedrijf-over-ons">"Opgericht in 2017 door Marc Jansen na zijn rol als Head of Logistics bij Bol.com."</quote>
  <quote doc="03-bedrijf-team">"Marc Jansen — Founder & CEO. 15 jaar logistiek bij Bol.com, Picnic, Wehkamp."</quote>
</relevant_quotes>

## Executive Summary

Acme Logistics is een B2B AI-logistiek platform dat e-commerce bedrijven helpt transportkosten met 30% te verlagen via route-optimalisatie. Opgericht in 2017 door Marc Jansen (15 jaar logistiek bij Bol.com, Picnic, Wehkamp), focust het bedrijf op mid-market webshops in de Benelux. Het propositievoordeel zit in de AI-engine die real-time data koppelt aan historische patronen. Positioneert zich als "de data-first alternatief voor handmatige route-planning."

## Kernactiviteit & Propositie

Primair: AI-powered route-optimalisatie als SaaS voor e-commerce. > "Wij verlagen transportkosten voor e-commerce bedrijven met 30% door onze AI routing engine." — uit [01-bedrijf-profiel].

Het eindresultaat voor de klant is meetbaar: kortere routes, minder CO2, hogere delivery success rate.

[... volledige sectie ...]

## Missie, Visie & Waarden

> "Onze missie: logistiek verplaatsen van kostenpost naar concurrentievoordeel voor elke webshop onder 100M." — uit [02-bedrijf-over-ons]

[...]
</ideal_output>
</example>
```

**Wat dit example demonstreert**:
1. De structuur van `<relevant_quotes>` vóór het body-document.
2. Direct citaten-pattern (`> "quote" — uit [doc_id]`).
3. Een CEO-briefing toon die feiten combineert met strategische interpretatie.
4. Geen industrie-clichés, geen verzonnen cijfers.

---

## Voorbeeld 2: "edge case" example (placeholder-bronnen)

```xml
<example>
<scenario>Bedrijf met dunne website: 1-pager + /contact + geen /about, /services of /pricing.</scenario>

<source_documents_summary>
- 01-bedrijf-profiel: 200w, alleen hero + 1-line propositie
- 02-bedrijf-over-ons: placeholder "Deze informatie is niet gevonden..."
- 03-bedrijf-team: placeholder
</source_documents_summary>

<ideal_output>
# Bedrijfsprofiel: Kleinstart BV

<relevant_quotes>
  <quote doc="01-bedrijf-profiel">"Kleinstart helpt ZZP'ers hun administratie automatiseren."</quote>
</relevant_quotes>

## Executive Summary

Kleinstart is een SaaS voor ZZP-administratie. De website geeft één kernclaim ("Kleinstart helpt ZZP'ers hun administratie automatiseren") maar verstrekt geen details over functies, prijzen, team of missie.

**Niet vermeld op de website** — aanbevolen vragen voor handmatige aanvulling:
- Welke specifieke administratie-taken automatiseert het platform (factureren, BTW-aangifte, urenregistratie)?
- Wat is het prijsmodel? Maandelijks, per factuur, gratis proefperiode?
- Hoe groot is het team en wie zijn de oprichters?

## Kernactiviteit & Propositie

> "Kleinstart helpt ZZP'ers hun administratie automatiseren." — uit [01-bedrijf-profiel]

De website verstrekt deze ene claim zonder onderbouwing van het "hoe". Voor een compleet profiel zijn handmatig aan te vullen:
- Welke administratie-pijnpunten worden specifiek weggenomen?
- Integratie met bestaande tools (Moneybird, e-Boekhouden, banken)?
- Case studies van klanten?

## Missie, Visie & Waarden

Niet vermeld op de website — aanbevolen vragen:
- Heeft het bedrijf een missie-statement in de e-mailhandtekeningen of marketing materiaal?
- Is er een founder-story (LinkedIn, medium, investment deck)?
- Welke waarden komen terug in hoe het bedrijf communiceert?

[... etc ...]
</ideal_output>
</example>
```

**Wat deze edge case demonstreert**:
1. Hoe dunne bronnen → bruikbare output worden (handover-back-to-user materiaal).
2. Geen verzonnen features/prijzen/teamgrootte.
3. Concrete aanbevelings-vragen per sectie, niet generieke "moet handmatig worden aangevuld".

---

## Plaats van examples in de prompt

Volgens Anthropic's long-context guidance:

> **Put longform data at the top**: Place your long documents and inputs near the top of your prompt, above your query, instructions, and examples.

Voor ons geval is de volgorde:

```xml
<role>...</role>
<task>...</task>

<source_documents>{source_docs}</source_documents>

<context_from_previous_specialists>{context}</context_from_previous_specialists>

<grounding_discipline>...</grounding_discipline>

<examples>
  <example>...</example>
  <example>...</example>
</examples>

<output_template>...</output_template>

<success_criteria>...</success_criteria>
```

Logica: `<source_documents>` bovenaan (Anthropic's advies voor long-context), examples LAAG in de prompt net vóór `<output_template>` — dat geeft ze primacy in Claude's aandacht voor de output-stap.

---

## Per-specialist example-strategie

| Specialist | 1 ideal example | 1 edge case example | Total woorden in examples |
|---|---|---|---|
| Alex | ja (rich bronnen) | ja (1-pager) | ~800 |
| Lisa | ja (strong brand site) | ja (B2B brand-army) | ~800 |
| Sanne | ja (B2B with testimonials) | ja (no testimonials) | ~800 |
| Sophie | ja (strong FAQ) | ja (no FAQ) | ~800 |
| Tom | ja (clear services) | ja (placeholder services/pricing) | ~800 |
| Max | ja (clear pricing) | ja (custom-quote model) | ~800 |
| Mark | ja (process-heavy site) | ja (minimal ops info) | ~800 |
| Victor | ja (7 specialists met goede content) | ja (3 placeholder-heavy specialists) | ~1200 |

**Totale token-kost per specialist**: ~1000-1500 extra input tokens voor examples. Bij 8 specialists en Sonnet 4.6 @ $3/1M = ~$0.02 extra per onboarding. Verwaarloosbaar.

---

## Anti-patronen voor examples

- **Overfit op één branche** — als alle 8 examples over SaaS gaan, zal Claude SaaS-vocabulary projecteren op service-bedrijven. Mix examples uit verschillende branches.
- **Verzinnen i.p.v. real anoniem** — als we Acme Logistics als voorbeeld gebruiken, anonimiseer het maar maak het plausibel. Niet "Bedrijf XYZ met Product A".
- **Niet matchen output format** — als de example met tabellen werkt maar het template zegt "geen tabellen", is Claude in conflict. Houd examples strict binnen de output template.
- **Thinking blocks in examples** — voor adaptive thinking OK, maar voor onze non-thinking specialists niet nodig. Als we thinking prompts toevoegen: consistent overal of nergens.

---

## Checklist voor v3

- [ ] Per specialist 1 "ideal rich" + 1 "edge case" example
- [ ] Elke example in `<example>` tag met `<scenario>`, `<source_documents_summary>`, `<ideal_output>` sub-tags
- [ ] Examples gemixt uit verschillende branches (B2B SaaS, service agency, product company, agency)
- [ ] Placement: laag in de prompt, net vóór `<output_template>`
- [ ] Geen verzonnen metrics/claims in examples (anonieme maar plausibele)

---

## Referenties

- Anthropic `prompting-best-practices` — "Use examples effectively" section
- Anthropic `prompting-best-practices` — "Long context prompting" voor placement
- Onze eigen `memory/project_onboarding_v2_1_plan.md` — observaties over dunne B2B sites (bron voor edge case design)
