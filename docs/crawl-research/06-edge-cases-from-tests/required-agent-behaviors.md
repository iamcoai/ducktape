# 06 — Edge cases en required agent behaviors

Exhaustive lijst van edge cases uit testobservaties + gedachteexperiment. Elke row heeft: huidige gedrag, gewenst gedrag, en welke template-instructie dit afdwingt.

---

## Edge case matrix

| # | Edge case | Huidig gedrag | Gewenst gedrag | Template mechanism |
|---|---|---|---|---|
| 1 | Source doc is placeholder ("Deze informatie is niet gevonden...") | Specialist schrijft generieke "Niet vermeld" of hallucineert | Expliciete "Niet vermeld" + 2-3 aanvul-vragen per sectie | `<empty_source_handling>` XML block (doc 07) |
| 2 | B2B site zonder testimonials | Sophie schrijft placeholder "Niet vermeld"; Sanne mist social proof content | Sophie: structureel vragen voor de gebruiker om klant-quotes te leveren. Sanne: gebruikt case studies / reviews / about-page als secundaire bron | Fallback-context injection (code) + `<empty_source_handling>` |
| 3 | Homepage-only website (<3 pages) | 11 van 12 source docs placeholder | Alex + Lisa + Sanne werken met de 1 homepage bron; overige 5 specialisten leveren volledig "Niet vermeld" + uitgebreide aanvul-vragen | Min-source threshold + fallback UI message |
| 4 | Meertalige site (NL + EN door elkaar) | Prompt is NL, bronnen mix NL+EN → output soms code-switch | Detect language in seed-sources; als >40% EN: switch specialist prompts naar EN template | Language detection pre-processing |
| 5 | Site met alleen beelden, weinig tekst | Crawler extract minimale content → placeholder-zware bronnen | Fallback naar "visueel-oriented analyses": verwijs naar scrapeAssets logo/colors/hero voor Lisa; anderen krijgen empty-source behandeling | Lisa's scrapeAssets gebruik uitbreiden |
| 6 | Site met ingebedde video's zonder transcript | Geen tekst-content uit video → placeholder | Zelfde als #5 | Idem |
| 7 | 1-pager met anchor-secties (`/#services`, `/#about`) | V2 plan (stap 2) detecteert dit, extract #anchor sections als virtuele pages | Geïmplementeerd in V2.1 crawler expansion | Out of template scope |
| 8 | LLM provider 429 rate limit | `isRateLimit` detectie, 30s backoff, 1 retry, dan template fallback | OK maar: user krijgt template-fallback doc = onbruikbaar. V3: genereer "structured handover-back-to-user" ipv template copy | `renderTemplateFallback` rewrite |
| 9 | LLM provider 5xx error | `isRetriable` check, 30s backoff, 1 retry | Idem as #8 | Idem |
| 10 | max_tokens bereikt midden in een sectie | Huidige 4000 cap → Victor sometimes truncates; specialists 1800+ truncate | maxOutputTokens: 8000/12000 (doc 04.3). Plus success_criteria forceert completion check | Token budget + success criteria |
| 11 | User navigeert weg tijdens wiki synthesis | SSE stream breekt; onboarding-flow in onbepaalde staat | Status endpoint + client resume. Seed-documents is idempotent dus resume werkt. | Bestaand (`/api/onboarding/seed-documents/status`) |
| 12 | Re-run met zelfde data (idempotentie) | `existing.wc >= 800` → skip; generated content wordt context voor latere rondes | OK — bewezen in Driftawave test | Bestaand |
| 13 | Partial failure (4 van 8 klaar, 4 gefaald) | Route gaat door, emits `error` events voor gefaalde; klaar-docs blijven staan; UI toont mixed state | Transparante UX: "3 van 8 specialisten faalden. Retry deze 3?" button | UI scope |
| 14 | Specialist genereert 810w maar 3 secties zijn onder ≥80w each | Geen section-level validation → lijken klaar maar ongelijk | `<success_criteria>` met per-sectie minimum + self-check instructie | Template success_criteria |
| 15 | Specialist hallucineert klant-namen die niet in testimonials staan | Huidige "NOOIT verzinnen" werkt soms maar niet 100% | Stricter: "Als je een klant-naam noemt, plaats hem in quote-markers met doc_id attributie. Zonder quote → niet noemen." | `<grounding_discipline>` positive rules |
| 16 | Site met nieuwsbrieven / blog met veel jargon | Claude kopieert jargon in Lisa's tone-analysis als brand-voice | Instructie: "Citeer stijl-samples uit de blog, maar normaliseer jargon naar B1 voor de analyse-tekst zelf" | Tone-of-voice analysis guidance |
| 17 | Pricing page zonder concrete tarieven (alleen "Contact us for quote") | Max schrijft "Niet vermeld" voor tarieven | Expliciete sectie: "Consultative sales — geen listed prices — dealsize range gebaseerd op projecten in cases-bron (als aanwezig), anders: 'Niet vermeld'" | Max-specific handling |
| 18 | /services met 50+ subpagina's (grote agency) | Crawler cap Services=15 → sample; Tom krijgt maar 15 van 50 services | Tom gebruikt sample-aware prompt: "Gebruik deze 15 van mogelijk meer services als representatieve sample" | Tom's prompt awareness |
| 19 | /blog met 500+ posts | Crawler cap Blog=10 (meest recente) | OK — bewezen | Bestaand |
| 20 | Team page met foto's + namen (zonder bios) | 03-bedrijf-team bron heeft namen zonder context | Alex: "Als er alleen namen + functies zijn, noem ze in format 'Naam — Functie' zonder invented bio. Gebruikers kunnen deze lijst valideren." | Alex's team handling |
| 21 | Specialist output begint met `Here is the document:` preamble | Prefill is gedisabled op 4.6. Model kan nog steeds soms preamble toevoegen | System prompt directive: "Begin direct met `# {title}: {companyName}`, geen inleidende tekst" | System prompt (doc 03.4) |
| 22 | Conflict tussen specialist outputs (Alex zegt "mid-market", Sanne zegt "enterprise") | Huidige Victor merkt dit niet op | Victor's prompt: "Bij conflict tussen specialisten, markeer met `> ⚠️ Conflict: Alex zegt X, Sanne zegt Y`" | Victor's cross-specialist rules |
| 23 | Scrape met 0 pages (robots.txt blokkeert alles) | `extractBranding` default → onboarding flow produces 12 placeholder source docs → 8 specialists produceren "Niet vermeld" × 9 secties | Fail-early UI: detect 0-pages state, toon expliciet "Website ontoegankelijk. Opties: [upload PDF] [handmatig vullen]" | Out of specialist scope — seed-sources preconditie |
| 24 | Customer opens onboarding op tablet | UI rendering issue (not tested) | Responsive UI design | Out of specialist scope |
| 25 | Meertalige bronnen: NL hoofdstuk, EN services page, DE contact page | Mix bronnen in 12 source docs | **[hypothese]** Claude code-switches in output. Detect primary language, force alle specialists op die taal | Language detection + prompt selection |

---

## Gegroepeerd per oplossingslaag

### A. Template uitbreiding (elke specialist)

1. `<empty_source_handling>` — voor edge cases 1, 2, 3, 5, 6, 14
2. `<grounding_discipline>` — voor edge cases 15
3. `<success_criteria>` — voor edge cases 10, 14
4. System directive "geen preamble" — voor edge case 21

### B. Specialist-specific uitbreiding

- Lisa: voeg 07-faq + 10-blog toe aan bronnen (voor edge case 2 en 5)
- Tom: fallback-context injectie (voor edge case 2)
- Max: consultative-sales-price handling (voor edge case 17)
- Alex: team-without-bios handling (voor edge case 20)
- Victor: conflict-detection rules (voor edge case 22)

### C. Code wijziging (niet pure template)

- `countMeaningfulWords()` replacer voor `countWords()` — alle
- `maxOutputTokens: 8000/12000` — alle
- `streamText` met chunk SSE events — edge case 4, 11, 13
- Status endpoint + DB-backed polling — edge case 11
- Fallback rewrite (structured handover) — edge case 8, 9
- Language detection pre-pipeline — edge case 4, 25

### D. UX / UI (buiten v3 template scope)

- Retry visibility + "N failed, retry?" button — edge case 13
- Empty-scrape fail-early screen — edge case 23
- Responsive design — edge case 24

---

## Prioritering per launch blocker

Uit de hands-off test blockers, gemarkeerd welke edge cases dit afdekt:

| Blocker | Edge cases afgedekt |
|---|---|
| P0: BrandConfig sync | — (fix in seed-sources route) |
| P0: UI-DB desync | 11, 13 (deels) |
| P1: Retry visibility | 13 (UX) |
| P1: Assets download 0 | — (fix in crawler) |
| P2: Lisa <800w | 2, 5, 15 (template + source uitbreiding) |
| P2: Test SaaS-bedrijf | — (test coverage) |

De v3 template upgrade focust op edge cases 1, 2, 3, 14, 15, 22 primair — deze beïnvloeden kwaliteit direct en zijn template-oplosbaar.

---

## Geen-fix-nodig-voor-v3 edge cases

- 7 (anchor-sections): V2.1 crawler uitbreiding in plan
- 11 (resume after navigate): bestaande status endpoint werkt
- 12 (idempotent): bewezen werkend
- 19 (blog cap): bewezen werkend
- 24 (responsive): UX backlog
- 8/9 (rate limits): bestaand retry pattern OK; alleen fallback-output verbeteren

---

## Escalaties / open vragen

- Edge case 4, 25 (meertalige sites): welk beleid? EN-template per default? Of detect en switch? Out of scope voor v3 templates; vereist product-beslissing.
- Edge case 23 (0-page scrape): is een UI-flow voor manual upload al gedefinieerd? Chris-beslissing.
- Edge case 17 (consultative sales): alle B2B agency's krijgen hiermee te maken. Kan generiek via Max's template of moet branche-detectie? V3 scope keuze.

---

## Referenties

- `docs/tests/2026-04-14-*/bevindingen.md` — observed edge cases
- `memory/project_onboarding_v2_1_plan.md` — geplande crawler fixes
- `app/src/lib/crawl/crawler.ts:34-45` — per-category caps
- `app/src/lib/onboarding/source-document-mapper.ts:290-315` — placeholder generatie
