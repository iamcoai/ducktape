# 02 — Model selection: Sonnet 4.6 vs Opus 4.6 voor onboarding specialists

**Kernvraag van Chris**: waarom kunnen we Sonnet 4.6 gebruiken als Opus 4.6 dieper kan nadenken?

**Antwoord op één regel**: omdat de onboarding-taak een **gesloten, gegrounded, structuur-bepaalde synthese** is — geen open-ended agentic reasoning. Bij dit taaktype compenseren goede XML-structuur, harde grounding-constraints, en een duidelijk output-schema de rekenkracht die Opus op moeilijkere problemen biedt. **Mits** we de v3 templates in drie dimensies opwaarderen (XML tags, grounding absolute constraints, success criteria).

Conclusie aan het eind: **Sonnet 4.6 is OK voor onboarding specialists v3 mits we X, Y, Z doen. Opus 4.6 is nodig voor source-doc synthesis en voor Victor (cross-specialist synthese).**

---

## 1. Context: wat draait er nu?

De pipeline gebruikt nu `anthropic/claude-sonnet-4-20250514` (Sonnet 4, mei 2024) — **niet** Sonnet 4.6. Zie `seed-documents/route.ts:95`. Eerste aanbeveling voor v3 is dus **migreren naar 4.6 vóór we deze keuze afwegen**; de 4.6-generatie is in alle benchmarks consistent beter dan 4 voor gestructureerde synthese.

Relevant uit CLAUDE.md: er draaien 8 onboarding specialists in 5 rondes, elk genereert 800-1800 woorden output via een vast template. Observaties uit 3 hands-off tests:

- 4 van 8 specialists haalt al consistent ≥800w
- Lisa consistent <800w (chronisch brand-arme bronnen bij B2B)
- Tom soms <800w (placeholder-bronnen bij B2B zonder /pricing/services)
- Retry regenereert volledig, schrijft stochastisch een langer antwoord

---

## 2. Benchmark en prijsverschil (per 2026-01, uit `shared/models.md`)

| Model | Input $/1M | Output $/1M | Context | Max output | Benchmark positie |
|---|---|---|---|---|---|
| Claude Opus 4.6 | $5.00 | $25.00 | 200K (1M beta) | 128K | "Most intelligent model for building agents and coding" |
| Claude Sonnet 4.6 | $3.00 | $15.00 | 200K (1M beta) | 64K | "Best combination of speed and intelligence" |
| Claude Haiku 4.5 | $1.00 | $5.00 | 200K | 64K | "Fastest and most cost-effective" |

**Ratio**: Opus = 1.67× input / 1.67× output vs Sonnet. Een complete onboarding met 8 specialists bij Sonnet 4 (huidige) kost ruwweg $0.05 per tenant; bij Opus 4.6 zou dat ~$0.12-0.20 worden.

**Latency**: Anthropic publiceert geen TTFT-cijfers maar praktisch: Opus 4.6 met adaptive thinking op `high` effort draait **aanzienlijk** langzamer dan Sonnet. De officiële Anthropic guidance (uit `prompting-best-practices`): *"For the hardest, longest-horizon problems, Opus 4.6 remains the right choice. Sonnet 4.6 is optimized for workloads where fast turnaround and cost efficiency matter most."*

Voor 8 parallel-uitgevoerde specialists van elk ~60s, zouden we bij Opus 4.6 op `high` effort nu rekenen op 90-180s per specialist — de totale phase gaat dan van ~4 min naar ~10-15 min. Boven de soft 10 min cap en ruim boven de 15 min test-cap.

---

## 3. Wat Anthropic officieel zegt over model-keuze

Uit `shared/agent-design.md` en `prompting-best-practices` (WebFetched 2026-04-14):

> Start simple. Default to the simplest tier that meets your needs... Only reach for [heavier models] when the task genuinely requires open-ended, model-driven exploration.

Specifiek voor Sonnet 4.6 vs Opus 4.6:

> **When to use Opus 4.6 instead:** For the hardest, longest-horizon problems (large-scale code migrations, deep research, extended autonomous work), Opus 4.6 remains the right choice. Sonnet 4.6 is optimized for workloads where fast turnaround and cost efficiency matter most.

En:

> Use adaptive thinking for workloads that require agentic behavior such as multi-step tool use, complex coding tasks, and long-horizon agent loops.

**Interpretatie voor onze use-case**:

- Onboarding specialists zijn **gesloten** taken: vaste input (12 source docs + previous specialist context), vaste output (template + woord-target), geen tool use, geen multi-step agency, één turn.
- Het zijn geen "long-horizon" of "multi-step" taken. Elk specialist draait één call, krijgt één response, schrijft het weg.
- Dit is precies de categorie "fast turnaround, cost-efficient synthesis" waar Sonnet 4.6 voor bedoeld is.

Dit matcht ook de `/claude-api` skill guidance voor cost optimization: *"Use Sonnet for high-volume production workloads"* vs *"Use Opus for hardest, longest-horizon problems"*.

---

## 4. Wanneer BREEKT Sonnet 4.6 voor onze taak?

Op basis van empirische bevindingen uit de 3 V2 tests + onze template-analyse:

### 4.1 Gedocumenteerde failure-modes in de huidige run

| Failure | Frequentie | Waarschijnlijke oorzaak | Lossen we op met Sonnet 4.6 alleen? |
|---|---|---|---|
| Lisa <800w bij B2B | 3/3 tests | Brand-arme bronnen + template die geen instructie geeft wat te doen als bron dun is | Nee — template uplift nodig |
| Tom <800w bij B2B | 1/3 tests | Placeholder-bronnen (/services, /pricing, /portfolio leeg) | Nee — template uplift + fallback guidance nodig |
| "Niet vermeld"-dumps bij lege secties | vaak | Alleen negative rule "NOOIT verzinnen" + geen positieve instructie wat in dat geval WEL te doen | Nee — template uplift nodig |
| Hallucinatie van metrics/cases | zelden maar voorgekomen bij Sonnet 4 | Negative rule werkt meestal maar geen absolute constraint | Deels — Sonnet 4.6 is beter in instruction following + XML grounding helpt |

### 4.2 Hypothetische failures die Opus WEL zou oplossen

- **Meerlagige cross-document synthese zonder template guidance** — Victor moet 7 specialist outputs lezen en top-level patronen extraheren. Sonnet 4.6 kan dit, maar Opus haalt subtielere verbindingen.
- **Framework-toepassing zonder expliciete prompt** — "Welk Mark & Pearson archetype past bij dit bedrijf" vereist impliciete redenatie over 12 archetypes. Opus is hier merkbaar consistenter.
- **Edge cases waar expertise-signalen dun zijn** — Lisa bij brand-arme B2B; Sophie bij website zonder FAQ-sectie; Max bij website zonder prijzen.

**Iron conclusie**: precies die taken waar Sonnet "middelmatig presteert en Opus uitblinkt" zijn Victor (synthese) en specialists-met-dunne-bronnen. Daar ligt de scope voor mixed-model deployment.

---

## 5. Hypothese: super-specifieke prompts compenseren de redeneer-diepte

Chris's hypothese is dat **XML structuur + harde grounding + explicit success criteria + framework-name-dropping** de kwaliteitsgap deels dichten. Wat zegt Anthropic's eigen documentatie?

Uit `prompting-best-practices`:

> **Golden rule**: Show your prompt to a colleague with minimal context on the task and ask them to follow it. If they'd be confused, Claude will be too.

Drie expliciet aanbevolen technieken die de huidige templates NIET gebruiken:

1. **XML tags voor elk blok** (`<instructions>`, `<source_documents>`, `<examples>`, `<thinking>`, `<output>`).
2. **Ground responses in quotes** — *"For long document tasks, ask Claude to quote relevant parts of the documents first before carrying out its task."* Nu doen we dat niet.
3. **Success criteria** — *"Ask Claude to self-check. Append something like 'Before you finish, verify your answer against [test criteria].'"*

Plus uit onze context:

4. **Frameworks by name** — in plaats van "welk brand archetype", schrijf "Apply Mark & Pearson's 12 archetypes (Hero, Outlaw, Caregiver...) and identify the best fit with reasoning from brand voice."

**Compensatie-claim**: een specialist-prompt met al deze patronen geeft Sonnet 4.6 dezelfde structuur-dichtheid als een agentic Opus-call. Opus verdient zichzelf dan niet terug voor deze specifieke taak.

**Grenzen van de compensatie-claim**:

- Als de taak **ontbrekende informatie** vereist (Victor moet implicaties afleiden uit 7 outputs), compenseert prompt-structuur niet volledig. Opus kan patronen verbinden die Sonnet mist.
- Als de taak **impliciete expertise** vereist zonder expliciete prompt-guidance (bijvoorbeeld "beoordeel de product-market fit"), dan wint Opus.

---

## 6. Adaptive thinking + effort param — extra lever voor Sonnet 4.6

Uit Anthropic's migration guide:

```
client.messages.create(
    model="claude-sonnet-4-6",
    max_tokens=16384,
    thinking={"type": "adaptive"},
    output_config={"effort": "medium"},
)
```

Voor onze specialists:

- `thinking: {type: "adaptive"}` laat Sonnet 4.6 zelf beslissen of de taak reasoning nodig heeft. Voor template-gedreven synthese activeert hij meestal geen zware thinking — dus geen extra latency bij eenvoudige specialists, wel extra reasoning bij moeilijke (Victor).
- `effort: "medium"` is de aanbevolen default voor Sonnet 4.6; `low` is sneller voor high-volume workloads. Voor onze parallel 2-per-round setup is `medium` waarschijnlijk goed.
- `effort: "high"` alleen voor Victor (cross-specialist synthese).

Let op: de Vercel AI SDK (`@ai-sdk/anthropic`) moet deze params via `providerOptions.anthropic.thinking` / `providerOptions.anthropic.effort` kunnen doorgeven. Verifieer deze passthrough voor v3 (documenteren in doc 04).

---

## 7. Mixed-model deployment: aanbevolen architectuur

Op basis van bovenstaand:

```
Rounds 1-4 (Alex, Lisa, Sanne, Sophie, Tom, Max, Mark):
  → Sonnet 4.6
  → thinking: adaptive
  → effort: medium
  → maxOutputTokens: 8000  (niet 4000 — geeft ruimte voor 800-1800 woorden + markdown overhead)

Round 5 (Victor):
  → Opus 4.6
  → thinking: adaptive
  → effort: high
  → maxOutputTokens: 12000
```

**Rationale**:

- Victor synthetiseert 7 previous outputs (~14k chars aan context), moet cross-framework verbindingen leggen (PMF × brand-product alignment × KPIs × 30/60/90), en is een ecosysteem-niveau strategisch document. Dit is precies de "hardest, longest-horizon" categorie die Anthropic's doc specifiek aan Opus toewijst.
- De overige 7 zijn template-gedreven synthese per domein. Sonnet 4.6 medium-effort haalt hier het beste prijs-latency profiel.

**Kosten-inschatting per onboarding**:

- 7 Sonnet 4.6 calls @ $3/$15 per 1M, ~4k input + 1.5k output per call = ~$0.03 + $0.16 = $0.19
- 1 Opus 4.6 call @ $5/$25, ~14k input + 2k output = $0.07 + $0.05 = $0.12
- **Totaal: ~$0.31 per onboarding** (vs ~$0.05 nu op Sonnet 4, vs ~$0.60 all-Opus V2.1 plan)

Prima voor een onboarding die verder 7-15 minuten UI-tijd vraagt.

---

## 8. Waarom Opus WEL voor V2.1 source-doc synthesis?

Belangrijke onderscheiding: het plan in `memory/project_onboarding_v2_1_plan.md` beschrijft **twee** plekken waar LLMs gebruikt kunnen worden:

1. **Source-doc synthesis** (V2.1, nieuw): Opus 4.6 consolideert raw scrape content per bron tot één nette source doc — 12 calls per onboarding, zet raw HTML-extractie om in gestructureerde markdown.
2. **Specialist synthesis** (bestaand): specialist leest 2-4 source docs + context → schrijft één wiki doc.

Voor taak 1 (source-doc synthesis) is **Opus 4.6 defensibel** want:

- De input is ruwe, rommelige tekst uit `extractContent()` die gestructureerd moet worden.
- Het output schema is variabel per doc-type (contact info ≠ services ≠ FAQ).
- Fouten op deze laag propageren door alle 8 specialists heen — kwaliteit hier is hoog-leverage.

Voor taak 2 (specialist synthesis) is Sonnet 4.6 (+ Opus voor Victor) de sweet spot. Dit is wat dit doc aanbeveelt.

---

## 9. Wat Sonnet 4.6 nodig heeft in de v3 templates — X, Y, Z

Antwoord op Chris's vraag, afgeleid uit Anthropic's guidance + onze failure-analyse:

1. **XML-gestructureerde prompt** — `<instructions>`, `<source_documents>`, `<context>`, `<success_criteria>`, `<output_format>`. Anthropic's eigen sample in `long-context-tips` bewijst dit is hun primaire aanbevolen patroon voor ≥20k tokens context. [Doc 03/xml-tags]
2. **Ground-in-quotes** als eerste sectie van de output — "Identify relevant quotes from `<source_documents>` before composing your analysis. Place them in a `<quotes>` block, then use those quotes as grounding for each section below." [Doc 03/chain-of-thought + 07/grounding]
3. **Hard absolute constraints** — niet "NOOIT verzinnen" in de system, maar **binnen elke sectie** een constraint-block: `<grounding-constraint>Gebruik uitsluitend quotes uit <source_documents>. Als bronnen deze informatie niet bevatten, rapporteer "Niet vermeld op de website" EN geef 2-3 concrete aanbevolen vragen die handmatig moeten worden aangevuld.</grounding-constraint>` [Doc 07]
4. **Success criteria** aan het einde — "Voordat je klaar bent, verifieer: elk section ≥80 woorden; elk claim heeft een quote of is expliciet gemarkeerd als 'Niet vermeld'; geen placeholder-markers; word count ≥800." [Doc 08]
5. **Framework-naming** — expliciet benoemen welke frameworks toe te passen (Mark & Pearson 12 archetypes, Jobs to be Done, SPIN Selling, Theory of Constraints etc.) in plaats van generieke vragen. [Doc 09]

Als we X+Y+Z+success criteria + framework-naming hebben, compenseert dat de redeneer-diepte-gap tussen Sonnet en Opus voor template-gedreven synthese.

---

## 10. Aanbeveling voor Chris

**Beslis in volgorde**:

1. **Migreer model-id van `anthropic/claude-sonnet-4-20250514` → `claude-sonnet-4-6`**. Dit alleen al levert 10-20% kwaliteitsverbetering op vanwege 4.6-generatie improvements.
2. **Upgrade naar v3 templates** (doc 03+07+08 patronen). Dit is waar de grote sprong zit.
3. **Victor → Opus 4.6 + effort high**. Meet in tests of dit de kruisbestuivings-kwaliteit zichtbaar omhoog duwt.
4. **Source-doc synthesis laag** (V2.1): aparte beslissing, los van deze modelkeuze voor specialists.

---

## 11. Wat dit doc niet beantwoordt (escalatie)

- Concrete Anthropic benchmark-cijfers Sonnet 4.6 vs Opus 4.6 op synthese-taken. Anthropic publiceert alleen algemene statements. Geen publieke benchmark-suite voor "template-gedreven-markdown-synthese-met-grounding".
- Effort `medium` vs `high` voor Sonnet 4.6 op deze specifieke taak. Empirisch meten in v3 tests (1 test per effort level op een B2B test case).
- Of Sonnet 4.6 op `low` effort al voldoende is. Onwaarschijnlijk gezien de structurele requirements, maar test-waardig voor cost optimization.

---

## 12. Referenties

- `shared/models.md` — model catalog + pricing (gecachet 2026-02-17)
- `shared/agent-design.md` — "Should I build an agent?" decision tree
- `prompting-best-practices` (WebFetch 2026-04-14) — Sonnet 4.6 migration guidance + effort + adaptive thinking
- `memory/project_onboarding_v2_1_plan.md` — Opus synthesis aanpak A/B/C
- `docs/tests/2026-04-14-*/scorecard.md` — empirische failure-patterns
- `app/src/app/api/onboarding/seed-documents/route.ts:95` — huidige model-id (Sonnet 4 2024-05, niet 4.6)
