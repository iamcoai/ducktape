# Crawl Research Library — Onboarding Specialist v3 Upgrade

**Status**: RESEARCH COMPLETE (2026-04-14). Ready voor v3 template build in volgende sessie.
**Doel**: evidence-based onderbouwing voor de v3-herschrijving van de 8 onboarding specialist templates, geoptimaliseerd voor Anthropic **Claude Sonnet 4.6 / Opus 4.6** via **Vercel AI SDK v6 + `@ai-sdk/anthropic@3`**.

Deze library bestaat uit 10 subfolders. Elke subfolder behandelt één dimensie (runtime, model-keuze, prompt engineering, SDK-gedrag, empirische bevindingen, edge cases, grounding, quality gates, GPT-research hooks, synthese).

Templates zelf staan hier NIET. Die komen in een volgende sessie nadat Chris het GPT deep-research rapport binnenhaalt.

---

## Subfolders

| # | Folder | Inhoud (1-zin) |
|---|---|---|
| 01 | [`01-runtime-architecture/`](01-runtime-architecture/how-the-pipeline-works.md) | End-to-end flow: signup → crawl → seed-sources → seed-documents → wiki, inclusief exacte system/user messages per Claude-call met file:line references. |
| 02 | [`02-model-selection/`](02-model-selection/sonnet-4-6-vs-opus-4-6.md) | Waarom Sonnet 4.6 werkbaar is voor 7 specialists mits we XML + grounding + success criteria hebben; Opus 4.6 aanbevolen voor Victor (cross-specialist synthese). |
| 03 | [`03-anthropic-prompt-engineering/`](03-anthropic-prompt-engineering/) | 6 sub-docs: XML tags, chain-of-thought (adaptive thinking), grounding, prefill (deprecated), few-shot examples, long-context placement. |
| 04 | [`04-vercel-ai-sdk-patterns/`](04-vercel-ai-sdk-patterns/) | 3 sub-docs: system-message conventions met caching, streamText vs generateText, token budget + prompt caching. |
| 05 | [`05-specialist-behavior-findings/`](05-specialist-behavior-findings/what-we-observe-in-runs.md) | Empirische bevindingen uit 3 V2-tests + root-cause analyse voor "retry schrijft door", Lisa chronisch <800w, naïeve wordcount, template fallback-output. |
| 06 | [`06-edge-cases-from-tests/`](06-edge-cases-from-tests/required-agent-behaviors.md) | 25 edge cases met huidig gedrag vs gewenst gedrag + welke template-instructie het oplost. |
| 07 | [`07-grounding-anti-hallucination/`](07-grounding-anti-hallucination/rules-and-patterns.md) | 4-laags constraint-engineering; positive decision-tree per zin; `<source_ledger>` patroon; anti-patronen op 4.6 (geen CAPS, geen prefill). |
| 08 | [`08-output-quality-gates/`](08-output-quality-gates/when-is-a-doc-really-done.md) | 6 quality gates voorbij wordcount: meaningful count, per-sectie, template completeness, grounding trace, hallucination flags, markers absence. |
| 09 | [`09-framework-vocabulary-upgrade-hooks/`](09-framework-vocabulary-upgrade-hooks/where-the-gpt-research-lands.md) | Receiving contract voor GPT deep-research output: hoe de 6 secties per specialist direct pasteable worden in v3 templates. |
| 10 | [`10-template-rewrite-v3-requirements/`](10-template-rewrite-v3-requirements/synthesis-and-checklist.md) | Per-specialist v3-checklist inclusief frameworks, bronnen-update, model-routing, output template structuur, acceptance criteria. |

---

## Key findings (top 5)

1. **De pipeline draait nu op Sonnet 4 (2024-05), niet Sonnet 4.6.** `seed-documents/route.ts:95` hardcodeert `anthropic/claude-sonnet-4-20250514`. Deze migratie naar `claude-sonnet-4-6` is stap één vóór template rewrite en levert vermoedelijk 10-20% kwaliteitsuplift gratis. [doc 01, doc 02]

2. **De huidige templates missen alle 4 Anthropic-primaire prompt-engineering patterns**: XML tags, quotes-first, positive grounding discipline, success criteria. Invoegen hiervan (zonder model-change) geeft volgens Anthropic's eigen long-context tests **tot 30% kwaliteitsuplift**. [doc 03, doc 07]

3. **"Retry schrijft door" is geen bug maar een misleiding.** Retry is een volledig nieuwe `generateText` call met dezelfde prompt. Stochastic sampling geeft een nieuwe synthese, soms langer dan de eerste. Geen continuation. De user ziet dit als mysterie omdat UI geen "retry-start" SSE event krijgt. [doc 05 § 2]

4. **Lisa's <800w probleem is geen model-probleem maar een bronnen-probleem.** Huidige bronnen (`01-bedrijf-profiel` + `02-bedrijf-over-ons`) bevatten bij B2B websites nauwelijks brand-voice samples. Fix: voeg `07-klant-faq` + `10-content-blog` toe aan Lisa's allowlist. [doc 05 § 3, doc 10 § 2.2]

5. **Word count is een zwak succes-signaal.** `countWords` telt markdown-delimiters als woorden. Een 810w output kan effectief 630w meaningful prose zijn. V3 moet 6 quality gates stapelen: meaningful count + per-sectie + template completeness + grounding trace + hallucination flags + markers absent. [doc 08]

---

## Open questions (escalatie naar Chris)

1. **Sonnet 4.6 effort default**: medium of high? Anthropic aanbeveelt medium voor default B2B workloads; high geeft betere kwaliteit maar langzamer. Test beide?
2. **Victor → Opus 4.6 acceptabel**: onboarding kosten van ~$0.05 → ~$0.40. Is dit binnen product-budget?
3. **Lisa bronnen uitbreiding**: voegt FAQ + blog toe aan haar allowlist. Risico: overlap met Sophie/Sanne scope. Acceptabel?
4. **Fallback output rewrite**: structured handover-back-to-user (~900w structured vragen per sectie) ipv letterlijke template copy. Akkoord met richting?
5. **GPT deep-research timing**: wanneer fire je die run? Research library is klaar; v3 templates wachten op GPT output.
6. **Machine-hooks timing**: GPT rapport Section F vraagt om `<!-- machine-hook: xxx -->` annotaties voor toekomstige Machine products (SEO/Sales/Ops/Growth). Dormant in v3, maar structuur wordt vastgelegd. OK?
7. **Meertalige sites** (NL + EN mix): welk beleid? Huidig: prompt is NL, bronnen mix → output kan code-switchen. Detect-and-switch toevoegen of NL-only als product-beslissing?

---

## Next step

**Voor Chris:**

1. Fire de GPT deep-research prompt (`docs/superpowers/specs/2026-04-14-gpt-deep-research-prompt.md`) bij een ChatGPT deep research run. Verwacht output: 15-25k woord markdown met 6 secties per specialist.
2. Beantwoord de 7 open questions hierboven (vooral #2 en #3 zijn blocking voor v3 build).
3. Start een nieuwe Claude Code sessie met deze prompt:
   > Continue met v3 template build. Lees `docs/crawl-research/10-template-rewrite-v3-requirements/synthesis-and-checklist.md` als primaire brief. GPT rapport staat op [pad]. Bouw `specialist-templates-v3.ts` + code-updates in `seed-documents/route.ts` + `specialist-source-map.ts` volgens de checklist. Test op cocreators.com hands-off na build.

**Dependency order voor v3 implementation** (uit doc 10 § 5):

1. Migrate model-id Sonnet 4 → Sonnet 4.6 (één-commit)
2. Implement `quality-gates.ts` module (onafhankelijk)
3. Migrate `generateText` → `streamText` + nieuwe SSE events
4. Implement v3 template voor 1 specialist (Alex) + test
5. Roll out v3 templates voor alle 8 specialists
6. Add caching breakpoints
7. Add Victor → Opus 4.6 routing
8. Hands-off test + scorecard

---

## Scope

**In scope**: research, documentatie, citaten, file:line referenties, hypotheses gemarkeerd als zodanig.

**Out of scope** (per briefing):
- Templates herschrijven
- Code wijzigen
- GPT deep-research afvuren
- Nieuwe tests runnen
- 9e specialist voorstellen
- Machines-laag architectuur

---

## Verificatie

Elke claim in deze library is gerefereerd naar één van:
- Anthropic officiële docs (`prompting-best-practices`, `long-context-tips`, `shared/prompt-caching.md`, `shared/models.md`), ingehaald via WebFetch 2026-04-14
- `/claude-api` skill — ingelezen 2026-04-14
- Vercel AI SDK docs via context7 — queries op 2026-04-14
- Codebase file:line — verifieerbaar in huidige working tree
- Test-scorecards onder `docs/tests/2026-04-14-*/`
- Hypotheses gemarkeerd met **[hypothese]** waar geen directe bron bestaat

Geen claim is "general industry knowledge" — alles traceerbaar. Bij twijfel: herlees de specifieke referentie in het betreffende doc.

---

## Werkmethode

Subfolder-voor-subfolder, niet parallel. Elk rapport is op zichzelf leesbaar zonder de andere te lezen (behalve waar expliciet terugverwezen).

Claim-type indicators:
- **Directe Anthropic citaat** — "Uit `prompting-best-practices`:" (gekopieerd)
- **Anthropic sample pattern** — canonieke XML snippets uit hun docs
- **Vercel AI SDK docs** — context7 queries
- **Code observatie** — file:line met code snippet
- **Empirische observatie** — verwijzing naar scorecard/bevindingen
- **[hypothese]** — afleiding uit bovenstaand, expliciet gemarkeerd

---

## Inventaris

```
docs/crawl-research/
├── README.md                                       (dit bestand)
├── _BRIEFING-TO-BOB.md                             (briefing van vorige Bob)
├── 01-runtime-architecture/
│   └── how-the-pipeline-works.md                   (9 secties, file:line refs)
├── 02-model-selection/
│   └── sonnet-4-6-vs-opus-4-6.md                   (12 secties, mixed-model aanbeveling)
├── 03-anthropic-prompt-engineering/
│   ├── xml-tags.md
│   ├── chain-of-thought.md
│   ├── grounding-and-hallucination.md
│   ├── prefill-patterns.md
│   ├── few-shot-examples.md
│   └── long-context-placement.md                   (6 sub-docs)
├── 04-vercel-ai-sdk-patterns/
│   ├── system-message-conventions.md
│   ├── streamtext-vs-generatetext.md
│   └── token-budget-and-caching.md                 (3 sub-docs)
├── 05-specialist-behavior-findings/
│   └── what-we-observe-in-runs.md                  (9 secties, empirisch)
├── 06-edge-cases-from-tests/
│   └── required-agent-behaviors.md                 (25 edge cases matrix)
├── 07-grounding-anti-hallucination/
│   └── rules-and-patterns.md                       (4-laags framework)
├── 08-output-quality-gates/
│   └── when-is-a-doc-really-done.md                (6 quality gates)
├── 09-framework-vocabulary-upgrade-hooks/
│   └── where-the-gpt-research-lands.md             (receiving contract)
└── 10-template-rewrite-v3-requirements/
    └── synthesis-and-checklist.md                  (per-specialist spec, 10 secties)
```

Totaal: 12 markdown rapporten, ~25.000 woorden aan onderbouwing.

---

## Sluiting

Chris kan deze library lezen als bewijs dat we genoeg weten om templates v3 te bouwen zonder te gokken. De volgende sessie start met doc 10 als brief, leest GPT rapport, en bouwt.

— Bob, 2026-04-14
