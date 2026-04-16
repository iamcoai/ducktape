# BRIEFING AAN BOB — Deep Research: Specialist Template Upgrade voor Sonnet 4.6

**Van**: Chris + Bob (vorige sessie)
**Aan**: Bob (nieuwe sessie — jij)
**Datum aangemaakt**: 2026-04-14
**Status**: VERPLICHT volledig doorlopen voor je begint

---

## 0. Wat is dit document

Dit is een opdracht van Chris aan jou (Bob, in een nieuwe sessie). Een vorige-sessie-Bob heeft vandaag:

1. De V2.1 onboarding scraper afgemaakt (social/contact/content-blocks/asset-download/BrandConfig sync wired in crawler)
2. Een decision memo geschreven over scraper-keuze (Playwright houden, geen Scrapy)
3. De SEO Machine Spec v1 van Chris's eerste echte user (Driftawave, Gina Schinkel) reverse-engineered
4. Een GPT deep-research prompt geschreven om de 8 specialist templates op te waarderen met expert frameworks van global industry leaders

**Maar** toen ontdekte Chris dat die GPT-prompt een fundamentele gap heeft: er staat nergens voor welke AI SDK / runtime / model de output geoptimaliseerd moet zijn. De prompt produceert generieke markdown. We draaien op **Anthropic Claude Sonnet 4.6 via Vercel AI SDK**, en dat vereist specifieke prompt-engineering patronen.

Daarom wil Chris dat jij — in deze nieuwe sessie — **eerst een volledige research library bouwt** in `docs/crawl-research/` voordat we de templates aanpakken. Die library dient als onderbouwing: waarom specifieke patronen, welke edge cases, welke runtime-constraints, welke quality gates.

Pas als de research library klaar is, gaan we de templates herschrijven (dat is een aparte sessie).

---

## 1. Verplichte leeslijst VOORDAT je iets doet

Lees onderstaande in deze volgorde. Gebruik de Read tool, niet de Agent tool — jij moet alles zelf in je context hebben.

### Project state
1. `CLAUDE.md` (hele bestand, top-to-bottom) — identiteit, regels, Definition of Done, huidige product state
2. `docs/superpowers/specs/2026-04-14-scraper-decision-memo.md` — waarom Playwright blijft, geen Scrapy
3. `docs/superpowers/specs/2026-04-14-seo-machine-reverse-engineering.md` — de 18-sectie analyse van Gina's doc tegenover onze pipeline
4. `docs/superpowers/specs/2026-04-14-gpt-deep-research-prompt.md` — de GPT-prompt die we GEEN generieke markdown laten produceren

### Huidige code (onboarding pipeline)
5. `app/src/lib/crawl/crawler.ts` — Playwright crawler, 12-cat categorizer, V2.1 enrichment hooks
6. `app/src/lib/crawl/types.ts` — CrawledPage, BrandingData, CrawlEvent
7. `app/src/lib/scrape/asset-discovery.ts` — browser-injectable scripts (asset/social/contact/content-blocks)
8. `app/src/lib/scrape/enhanced-scraper.ts` — download + KnowledgeFile persistence
9. `app/src/lib/onboarding/source-document-mapper.ts` — deterministic 12-source-docs mapper
10. `app/src/lib/onboarding/specialist-source-map.ts` — specialist allowlist + rounds + dependencies
11. `app/src/lib/onboarding/specialist-templates-v2.ts` — alle 8 huidige templates (309 regels)
12. `app/src/app/api/onboarding/seed-sources/route.ts` — 12 source docs genereren + BrandConfig sync
13. `app/src/app/api/onboarding/seed-documents/route.ts` — 8 specialists draaien in 5 rondes

### Test-data (wat gebeurt er in de praktijk)
14. `docs/tests/README.md` — overzicht van alle tests
15. `docs/tests/2026-04-14-cocreators-hands-off/scorecard.md` — laatste hands-off test (131/148 PASS, 6 launch blockers)
16. `docs/tests/2026-04-14-driftawave-v2/` — eerdere V2 test (Driftawave)
17. `docs/tests/2026-04-14-cocreators-v2/` — V2 test op cocreators.com
18. `memory/project_onboarding_v2_1_plan.md` — laatste plan-status met 6 blockers

### Soul System (hoe specialists worden aangeroepen)
19. `app/src/lib/soul/assemble.ts` — system prompt assemblage (soul + task template)
20. `app/src/lib/soul/turn-executor.ts` — hoe de Anthropic call werkelijk wordt afgevuurd
21. `/soul/characters/alex.md` (+ linn, sanne, lisa, max, sophie, tom, mark, victor)

**Verifieer elk bestand. Als iets niet bestaat of verwijderd is, noteer dat en ga door.**

---

## 2. Verplichte skills + externe documentatie

### Skills die je MOET invoken
- **`/claude-api`** — skill voor Anthropic SDK / Claude API best practices. Deze bevat actuele guidance over prompt caching, XML tags, chain-of-thought, prefill, model selection. **Verplicht gebruiken** voor sectie 3 en 4 van je research.
- **`context7`** (via MCP tool `mcp__plugin_context7_context7__resolve-library-id` + `query-docs`) — haal live Vercel AI SDK documentatie op. Zoek op: `ai`, `@ai-sdk/anthropic`, `streamText`, `generateText`, `CoreMessage`, `system prompt`.

### Externe bronnen die je via WebFetch moet ophalen
- Anthropic officiële prompt engineering docs: `https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/overview`
- Anthropic model-selection guide (Sonnet vs Opus): `https://docs.anthropic.com/en/docs/about-claude/models` en `https://www.anthropic.com/engineering` (zoek naar agentic design)
- Anthropic "Constructive use of chain-of-thought": `https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/chain-of-thought`
- Vercel AI SDK docs: `https://sdk.vercel.ai/docs/` (specifiek: Anthropic provider + system prompts + streaming)
- Anthropic "Long context tips": `https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/long-context-tips`

Vul aan met relevante bronnen die je tegenkomt. Documenteer elke bron die je gebruikt (URL + datum opgehaald) in de relevante subfolder.

---

## 3. Deliverable — folder structuur

Maak `docs/crawl-research/` aan. Daarbinnen onderstaande subfolders met bevindingen. Elke subfolder krijgt minimaal één `.md` bestand met een helder rapport (evidence-based, geen aannames).

```
docs/crawl-research/
├── README.md                                ← master index, leeft bovenaan
├── _BRIEFING-TO-BOB.md                      ← dit document zelf
│
├── 01-runtime-architecture/
│   └── how-the-pipeline-works.md            ← end-to-end flow: signup → crawl → seed-sources → seed-documents → wiki. Inclusief diagram. Inclusief welke message (system/user) wat krijgt bij Claude-call.
│
├── 02-model-selection/
│   └── sonnet-4-6-vs-opus-4-6.md            ← waarom we Sonnet 4.6 kunnen gebruiken ondanks dat Opus 4.6 dieper nadenkt. Conclusie: super-specifieke instructies compenseren de redeneer-diepte. Documenteer met bronnen uit Anthropic docs + /claude-api skill.
│
├── 03-anthropic-prompt-engineering/
│   ├── xml-tags.md                          ← hoe XML tags Claude's aandacht sturen
│   ├── chain-of-thought.md                  ← wanneer <thinking> blokken, wanneer niet
│   ├── grounding-and-hallucination.md       ← expliciete grounding rules, "als niet in bron → zeg X"
│   ├── prefill-patterns.md                  ← Claude response prefilling voor strikte output formats
│   ├── few-shot-examples.md                 ← wanneer 1 voorbeeld toevoegen nut heeft
│   └── long-context-placement.md            ← waar in de prompt taak-instructies horen bij 50k+ tokens context
│
├── 04-vercel-ai-sdk-patterns/
│   ├── system-message-conventions.md        ← hoe CoreMessage.role='system' wordt doorgegeven aan Anthropic
│   ├── streamtext-vs-generatetext.md        ← welke voor onboarding specialists (spoiler: we gebruiken streamText voor realtime UI)
│   └── token-budget-and-caching.md          ← prompt caching voor soul templates (statisch per character), hoe dat werkt in @ai-sdk/anthropic
│
├── 05-specialist-behavior-findings/
│   └── what-we-observe-in-runs.md           ← empirische bevindingen uit test-runs: 
│                                               - Lisa komt chronisch <800w uit (3× op rij)
│                                               - Specialists "stoppen" maar schrijven bij retry alsnog meer
│                                               - UI-DB desync (UI 5/8 terwijl DB 8/8)
│                                               - Retry-2-min black box
│                                               - Stale BrandConfig.companyName
│                                               - Template fallback bij LLM failure
│                                               - Parallel execution binnen rondes
│
├── 06-edge-cases-from-tests/
│   └── required-agent-behaviors.md          ← uit alle scorecards: wat specialists VERPLICHT moeten kunnen:
│                                               - niet-crashen bij placeholder source doc
│                                               - niet-crashen bij B2B site zonder testimonials
│                                               - min 800w garanderen met inhoud, niet vulwoorden
│                                               - respecteren source-allowlist (geen queries buiten toegewezen docs)
│                                               - fallback naar template bij provider error
│                                               - idempotent bij re-run (geen dubbele writes)
│                                               - "Niet vermeld op de website" bij ontbrekende data (geen hallucinatie)
│                                               - word count gemeten NA stripping van frontmatter/code blocks
│
├── 07-grounding-anti-hallucination/
│   └── rules-and-patterns.md                ← concrete patronen: <grounding> blocks, source_doc XML-IDs, "alleen citeren uit X", absoluut vs soft constraint. Inclusief wat nu al werkt in onze templates en wat niet.
│
├── 08-output-quality-gates/
│   └── when-is-a-doc-really-done.md         ← waar stopt de LLM voortijdig? Welke signalen betekenen "deze uitvoer is niet af"?
│                                               - <800w = retry
│                                               - Specifieke placeholder-markers ({{x}}, [TODO])
│                                               - Maar ook: "korte maar complete" vs "lange maar lege" outputs
│                                               - Observatie: bij retry schrijft specialist soms alsnog door = initial output was niet "klaar" maar "afgebroken". Onderzoek waarom.
│
├── 09-framework-vocabulary-upgrade-hooks/
│   └── where-the-gpt-research-lands.md      ← hoe de GPT deep-research output (komt later) in deze templates landt. Structurele hooks definiëren zodat GPT output direct pasteable is.
│
└── 10-template-rewrite-v3-requirements/
    └── synthesis-and-checklist.md           ← synthese van 01-09: wat moet er in de v3 templates zitten (als checklist, niet als templates zelf — die komen pas nadat GPT research terugkomt).
```

---

## 4. Research-opdrachten per subfolder

### 01 — Runtime architecture
Documenteer end-to-end:
- UI: welke component triggert wat
- API routes: `/api/admin/crawl` → `/api/onboarding/intelligence` → `/api/onboarding/seed-sources` → `/api/onboarding/seed-documents` → `/api/onboarding/generate`
- Soul System: hoe `assembleSystemPrompt()` de 6 lagen opbouwt (character soul + user context + company context + team awareness + handoff syntax + task template)
- De exacte Anthropic API call: wat zit er in `system`, wat in `messages`, welke parameters (max_tokens, temperature, top_p, stop_sequences)
- Hoe word count wordt gemeten + hoe retry triggert
- Hoe word count feedback terugkomt naar UI
- Waar template fallback in zit

Gebruik Grep + Read, trace alle calls. Geen aannames. Geef file:line references.

### 02 — Model selection
Kernvraag van Chris: **"Waarom kunnen we Sonnet 4.6 gebruiken als Opus 4.6 dieper kan nadenken?"**

Antwoord moet onderbouwd zijn met:
- Officiële Anthropic benchmarks (model cards, release notes)
- Cost-per-token verschil (Sonnet 4.6 vs Opus 4.6)
- Latency verschil
- De hypothese dat super-specifieke instructies (XML-structured, grounded, prefilled, chain-of-thought waar nodig) de behoefte aan Opus-diepte deels compenseren
- Wanneer dat WEL zou breken (welke taken echt Opus vereisen)

Gebruik `/claude-api` skill voor de autoritatieve referentie. Vul aan met Anthropic docs via WebFetch.

Conclusie moet afsluiten met: **"Sonnet 4.6 is OK voor onboarding specialists MITS we X, Y, Z doen in de templates. Opus 4.6 is nodig voor [specifieke taken in de Machines-laag]."**

### 03 — Anthropic prompt engineering (6 subdocumenten)
Voor elk sub-topic: wat zegt Anthropic officieel, wat zegt /claude-api skill, wat zegt de community, concrete voorbeelden. Elk document <800w, direct toepasbaar.

Specifiek voor `grounding-and-hallucination.md`: beschrijf het gat dat onze huidige templates hebben — "Niet vermeld op de website" is een zwakke instructie want Claude kan alsnog interpreteren. Zoek sterkere patronen (absolute XML constraints, structured output validatoren, negative examples).

### 04 — Vercel AI SDK patterns
Focus op hoe onze `@ai-sdk/anthropic@3` provider Anthropic features doorgeeft. Specifiek:
- Hoe werkt prompt caching via AI SDK? Kunnen we soul templates (statisch per character) cachen?
- `streamText` vs `generateText` voor onboarding: nu gebruiken we `generateText` (zie seed-documents route). Moet dit `streamText` worden voor UI feedback per specialist?
- Hoe passen we `stop_sequences`, `max_tokens`, `temperature` in via AI SDK options?
- Hoe werkt `system` message in AI SDK vs direct Anthropic API?
- Token-telling: werkt `usage` veld consistent?

Gebruik **context7** MCP tool om live Vercel AI SDK docs op te halen. Elke claim onderbouwen met link naar de docs.

### 05 — Specialist behavior findings
Dit is empirisch. Lees alle test scorecards + test bevindingen. Maak tabel van observaties:

| Observatie | Test-bron | Hypothese oorzaak | Wat moeten templates oplossen? |
|---|---|---|---|
| Lisa <800w (3× tests) | driftawave-v2, cocreators-v2, cocreators-hands-off | B2B bronnen zijn brand-arm; template vraagt niet diep genoeg | Template moet Lisa DWINGEN meer expert-vocabulary toe te passen ook bij dunne bron |
| Specialists "klaar" maar retry schrijft door | Chris observatie | Waarschijnlijk: max_tokens limit + geen expliciete "stop wanneer volledig" criteria | Templates moeten expliciete afrondings-marker hebben + success_criteria |
| UI-DB desync 5/8 vs 8/8 | cocreators-hands-off scorecard | SSE event race condition + client-polling niet DB-backed | Buiten template scope; note als blocker |
| Retry 2min black box | cocreators-hands-off | UI toont geen retry-status | Buiten template scope |
| Stale companyName | cocreators-hands-off | BrandConfig sync fix (V2.1 net gedeployed) | Check of V2.1 dit fixed |
| Template fallback trigger | driftawave-v2 | LLM provider 403 → template fallback saved | Fallback moet beter dan JSON snapshot zijn |

Belangrijk onderzoek: de "specialists net bezig waren, jij dacht klaar, erna alsnog meer" observatie. Trace in de code: wat bepaalt wanneer een specialist als "klaar" wordt gemarkeerd? Is dat de eerste `generateText` response? Of de retry? Leg precies uit wanneer word count wordt gemeten en waar het mis gaat.

### 06 — Edge cases from tests
Uit alle scorecards + uit gedachteexperiment: maak exhaustive lijst van edge cases. Elke edge case moet beantwoord worden met:
- Hoe het nu misgaat (of zou misgaan)
- Welke template-instructie het voorkomt
- Wat de agent moet doen bij die edge case

Minimum edge cases (aanvullen):
- Source doc is placeholder ("Deze informatie is niet gevonden")
- B2B bron zonder testimonials (Lisa's chronische situatie)
- Homepage-only website (<3 pages)
- Meertalige site (EN + NL content door elkaar)
- Site met alleen beelden, weinig tekst
- Site met ingebedde video's zonder transcript
- 1-pager website met anchor secties
- LLM provider 429 rate limit
- LLM provider 5xx error
- max_tokens bereikt midden in een sectie
- User navigeert weg tijdens wiki synthesis
- Re-run met zelfde data (idempotentie)
- Partial failure (4 van 8 specialists klaar, 4 gefaald)

### 07 — Grounding & anti-hallucination
Één document, fokus op constraint engineering. Hoe dwing je een Claude Sonnet 4.6 om ALLEEN uit source docs te citeren? Welke patronen blijken in de praktijk te werken (volgens Anthropic + community)? Welke falen?

### 08 — Output quality gates
Onderzoek en documenteer:
- Wat ís "klaar"? Word count alleen is zwak signaal.
- Welke structurele checks kunnen we doen post-hoc? (alle H2 secties aanwezig? geen TODO markers? geen placeholder tekst?)
- Welke checks kan Claude zelf doen via success_criteria in de template?
- Hoe detecteer je "afgebroken maar leek klaar" (retry-doorschrijf fenomeen)?

### 09 — Framework vocabulary upgrade hooks
Plaats dit als "wachtkamer" voor wanneer GPT deep research terugkomt. Beschrijf wat het GPT rapport moet bevatten om direct in de templates te vallen. Dit is jouw receiving contract voor het GPT output.

### 10 — Template rewrite v3 requirements
Synthese. Niet de templates zelf schrijven (dat doet de volgende sessie met GPT output). Wel: **één checklist** per specialist met "elke v3-template moet X, Y, Z bevatten". Checklist komt uit sectie 01-08.

---

## 5. Master README index

`docs/crawl-research/README.md` moet bevatten:
- 1-alinea samenvatting van wat deze research library is
- Lijst van alle 10 subfolders met 1-zin samenvatting per subfolder
- "Key findings" sectie: top 5 inzichten uit het geheel
- "Open questions" sectie: wat nog niet beantwoord is
- "Next step" sectie: wat is de volgende actie (GPT deep research afvuren + terugkoppelen in sectie 09-10)

---

## 6. Werkmethode — hoe jij dit doet

1. **Lees eerst alles in sectie 1** (verplichte leeslijst). Gebruik parallel tool calls waar mogelijk.
2. **Invoke /claude-api skill** vóór je aan sectie 02-04 begint. Die skill geeft je actuele model + prompt engineering guidance.
3. **Gebruik context7** voor Vercel AI SDK. Gebruik WebFetch voor Anthropic docs.
4. **Maak subfolder voor subfolder af** — niet parallel. Elk rapport moet op zichzelf leesbaar zijn, met bronverwijzingen, met file:line evidence waar van toepassing.
5. **Update README.md na elke voltooide subfolder.** Zo heb je altijd een actuele master-index.
6. **Commit tussendoor niet.** Chris reviewt aan het einde. Als je vastloopt: noteer in het relevante rapport + blocker-sectie van README.
7. **Verifieer jezelf.** Bij elke claim: is er een concrete source (Anthropic docs, /claude-api skill output, codebase file:line)? Zo niet, markeer als "hypothese" niet als "feit".

---

## 7. Wat je NIET doet in deze sessie

- Templates herschrijven (dat is een latere sessie)
- Code wijzigen (dit is pure research)
- De GPT deep-research prompt afvuren (Chris doet dat zelf met de upgraded prompt)
- Nieuwe tests runnen (tenzij je evidence moet verifiëren)
- Een 9e specialist voorstellen
- Architecturele beslissingen nemen over Machines-laag (buiten scope)

---

## 8. Definition of Done voor deze research sessie

Alles in sectie 3 (folder structuur) bestaat. Elke subfolder heeft minimaal één rapport. README is up-to-date. Alle claims zijn gerefereerd. Chris kan dit lezen en zeggen "OK, nu hebben we genoeg onderbouwing om templates v3 te bouwen."

Als iets onoplosbaar blijkt (geen goede Anthropic docs op een bepaald onderwerp bijvoorbeeld), schrijf dat expliciet op in het rapport. Eerlijkheid > volledigheid.

---

## 9. Context-window discipline

Jij gaat 25+ bestanden lezen in sectie 1. Dat is veel. Houd context window in de gaten. Als je voelt dat je tegen limieten loopt:
- Dump kern-findings per bestand direct in de relevante subfolder `.md` zodra je hem gelezen hebt
- Vertrouw niet op je geheugen — verwijs terug naar je eigen rapport-files
- Bij twijfel: herlees specifiek stuk code, niet het hele bestand

---

## 10. Afsluitend

Chris wil de templates niet rebuilden op fantasie. Hij wil een onderbouwde, verdedigbare v3 die aantoonbaar beter werkt op Sonnet 4.6 via Vercel AI SDK, die edge cases afvangt die we in productie zien, en die de GPT expert-framework research netjes ontvangt.

Jij bouwt nu de onderbouwing. Volgende sessie bouwt de templates. Sessie daarna test op echte klanten.

Start met `CLAUDE.md` lezen. Dan `/claude-api` invoken. Dan door de leeslijst. Dan bouwen.

Go.

— Bob (vorige sessie, 2026-04-14)
