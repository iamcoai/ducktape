# 05 — Specialist behavior findings (empirisch)

**Bronnen**: 
- `docs/tests/2026-04-14-driftawave-v2/bevindingen.md`
- `docs/tests/2026-04-14-cocreators-hands-off/{bevindingen,scorecard}.md`
- `docs/tests/2026-04-14-cocreators-v2/bevindingen.md`
- `app/src/app/api/onboarding/seed-documents/route.ts` source review

Alle observaties hieronder zijn verifieerbaar uit deze bronnen; waar nodig is de hypothese over oorzaak gemarkeerd als **[hypothese]**.

---

## 1. Waarnemingen-tabel

| # | Observatie | Test-bron | Hypothese oorzaak | Scope |
|---|---|---|---|---|
| 1 | Lisa <800w consistent bij B2B | driftawave-v2 (622w), cocreators-hands-off (645w), cocreators-v2 (216w na interferentie) | Bronnen (01-bedrijf-profiel + 02-bedrijf-over-ons) bevatten bij B2B geen brand-messaging; template vraagt om archetype + tone voorbeelden die Claude niet kan construeren zonder brand-content | Template + grounding-discipline |
| 2 | Tom <800w bij sommige B2B | driftawave-v2 (625w) | 3 bronnen (04-diensten, 05-prijzen, 06-cases) waren alle 3 placeholder (Driftawave had geen dedicated /services, /pricing, /portfolio URLs) | Template + empty-source handling |
| 3 | Specialist "klaar" maar retry schrijft door | Chris observatie | **[hypothese]** De "eerste pass" eindigt stochastic korter dan target; retry is een volledig nieuwe `generateText` call (geen continuation). De tweede call sampled anders en schrijft vaak meer. Niet een echte voortzetting — nieuwe synthese. | Word-count measurement + retry behavior |
| 4 | UI toont 5/8 terwijl DB 8/8 heeft | cocreators-hands-off | SSE event matching op specialistId/sectionKey werkt niet altijd; client-polling niet DB-backed; race tussen server-side save en client-side state update | Buiten template scope — UI wiring |
| 5 | Retry onzichtbaar voor gebruiker (~2min black box) | cocreators-hands-off | `type: 'done'` wordt geëmit bij eerste pass status=partial; `regenerate` gebeurt in background maar geen expliciete event | UI wiring + event protocol |
| 6 | Stale companyName ("Driftawave" bij cocreators.com test) | cocreators-hands-off | V2.1 plan: BrandConfig sync nu gefixt in seed-sources. Maar de scrapers zelf krijgen nog niet de bedrijfsnaam via prompt — ze krijgen 'm via `companyName` param | Template (alleen als cache-breaker) |
| 7 | Template fallback output 200-400 woorden | driftawave-v2 (LLM provider 403) | `renderTemplateFallback()` schrijft letterlijk de template + waarschuwing. Weinig inhoud — voor user onbruikbaar zonder fix | Fallback content + user messaging |
| 8 | Parallel execution binnen rondes werkt | driftawave-v2 timing (Lisa+Sanne gelijktijdig in 33s) | `MAX_PARALLEL_PER_ROUND = 2` met `Promise.all` — werkt | Geen fix nodig |
| 9 | Hard cap van 4000 output tokens knelt | Meerdere specialists truncate bij 1800-2000 woord output | `maxOutputTokens: 4000` is te krap voor template + quotes-first + content sections | Token budget (doc 04.3) |
| 10 | `countWords()` naïef: bullets/pipes tellen | Code review | `text.split(/\s+/).filter(Boolean).length` telt markdown-delimiters als words | Word count measurement |

---

## 2. Deep-dive: "specialist was bezig, jij dacht klaar, erna alsnog meer"

Chris's observatie deserves een volledige code-trace.

### 2.1 De stream in de tijd

```
t=0     SSE: type: 'generating', specialistId: 'lisa'
        ↓
        [generateText] starts — AI SDK opens HTTP to Anthropic
        ↓
t=~15s  [Anthropic starts streaming tokens to AI SDK]
        AI SDK's generateText waits for full response (no streaming propagated)
        ↓
t=~45s  [Anthropic finish_reason: "end_turn", full response arrived]
        result.text = 622 words
        
        Route logic (r376-392):
          wordCount = 622
          if (wordCount < 200) { retry } else {
            return { status: wordCount >= 800 ? 'success' : 'partial', content }
          }
        → status: 'partial', content: 622w
        
t=~46s  Route saves wiki doc (r236-246) met 622w
        SSE: type: 'done', specialistId: 'lisa', wordCount: 622
```

Op dit punt zegt UI "Lisa: 622w ✓" (afhankelijk van wat StepGenerate UI daarmee doet).

**Dan begint de 2e pass** (idempotentie-check):

```
t=~47s  Next round-iteratie of retry trigger?
        
        Eigenlijk: seed-documents kan re-opgeroepen worden (bijv. bij user-refresh, 
        of als de SSE-stream wordt afgebroken en opnieuw gestart). De route is 
        idempotent:
        
        Route logic (r113-121):
          existingWikiDocs.get('/Wiki/Company/brand-identity.md') = { wc: 622 }
          if (existing.wc >= MIN_WORDS_PER_DOCUMENT [800]) skip;
          else { regenerate }
        → regenerate path
```

**Dus de "retry" is geen continuation maar een nieuwe `generateText` call met dezelfde prompt**. Tweede keer sampled Claude anders (temperature 0.3 geeft nog steeds variatie) en schrijft misschien 710w. Die wordt dan saved, UI update naar 710w.

### 2.2 Waar dit fout kan voelen

Uit UX-perspectief:
1. UI eindstadium 1 zei "622w klaar".
2. Onder water start 2e pass.
3. UI updates naar 710w zonder expliciete "we genereren opnieuw" signal.
4. Gebruiker ziet verandering zonder begrip.

**Dit is geen bug in het model, maar een bug in de UI signalling** (observatie #5 in tabel).

### 2.3 Waarom de 2e pass langer is

Niet omdat Claude "doorgaat" maar omdat:

- **Stochastic sampling**: temp 0.3 is niet zero, 2 dice rolls zijn verschillend.
- **Geen geheugen van de eerste pass**: de prompt is identiek, maar random seed anders.
- **Implicit 'I can do better' bias** is er niet — dat is antropomorfisme. Claude kent de vorige output niet.

Wat WEL helpt voor consistenter lengte:
- Hogere `maxOutputTokens` (8000 → minder truncatie-risico).
- Success criteria in prompt met "herschrijf als <800w" self-check.
- Explicit count-verification: "Na het schrijven, tel de woorden en als <800, extend de secties die dunner zijn."

---

## 3. Deep-dive: waarom Lisa structureel <800w is

Lisa's prompt (`specialist-source-map.ts:64-69`):
- Bronnen: `01-bedrijf-profiel` + `02-bedrijf-over-ons`
- `useAssetMetadata: true` → scrapeAssets JSON

Lisa's template (`specialist-templates-v2.ts:47-76`) vraagt:

```markdown
## Brand Essence
## Tone of Voice
## Merk Archetype (Mark & Pearson framework)
## Kernboodschap
## Visuele Identiteit (brand-assets.json data)
## Communicatie Do's & Don'ts
## Tagline & Slogans
## Doelgroep-aanspreking
## Aanbevelingen voor het AI team
```

Bij een B2B service-bedrijf (zoals Driftawave, Cocreators) bevatten `01-bedrijf-profiel` + `02-bedrijf-over-ons`:
- De company-name
- Een hero tagline (soms)
- Services overview (hoort technisch bij Services, maar sometimes bleeds over)
- Mission/vision statement (vaak kort, 1-2 zinnen)

Ze bevatten **niet**:
- Tone-of-voice voorbeelden (dat zit in blog/FAQ/testimonials)
- Visuele identiteit-beschrijvingen (die zit in scrapeAssets JSON alleen als discoverable colors, niet als narrative)
- Archetype-cues (Claude moet dit inferreren uit body text die hij niet heeft)
- Slogans (rare bij B2B buiten de hero)

Dus:
- Lisa schrijft sectie "Brand Essence" → moet inferren uit mission/vision → 100-150 woorden
- "Tone of Voice" → geen voorbeelden beschikbaar → output zwakker "professioneel" → 80-100 woorden
- "Merk Archetype" → Claude maakt keuze (Hero of Verzorger typisch bij B2B services) → 100-200 woorden
- "Visuele Identiteit" → JSON data is hier wel, maar Claude schrijft "primary=#3BA7E0, secondary=#1A1A2E" → 50-80 woorden
- "Do's & Don'ts" → zwakker want geen voice-content basis → 100-150 woorden
- "Taglines" → letterlijk "Niet vermeld" → 30 woorden
- "Doelgroep-aanspreking" → infererbaar ("u" vs "je" uit services text) → 60-100 woorden
- "Aanbevelingen" → generiek advice → 100-150 woorden

**Totaal**: 620-1050 woorden. Feitelijk landt het vaak in 600-700 range omdat:
- Placeholders voor Taglines zijn kort.
- "Visuele Identiteit" met alleen JSON data is kort.
- "Tone of Voice" zonder voorbeelden is kort.

**Fix voor v3**:

1. **Uitbreiden van Lisa's bronnen**: voeg `07-klant-faq` + `10-content-blog` toe als secundaire bronnen. Deze documenten bevatten **daadwerkelijke brand-voice samples** (FAQ antwoorden + blog tone). Update `specialist-source-map.ts:60-69`:
   ```ts
   {
     specialistId: 'lisa',
     sourceDocIds: [
       '01-bedrijf-profiel',
       '02-bedrijf-over-ons',
       '07-klant-faq',      // NEW — voice samples
       '10-content-blog',   // NEW — voice samples
     ],
     useAssetMetadata: true,
     ...
   }
   ```
2. **Empty-source handling** per sectie: bij "Niet vermeld op de website", lever 2-3 concrete aanvul-vragen (doc 07).
3. **Framework-vocabulary in prompt**: expliciet Mark & Pearson archetype-lijst, Aaker brand personality dimensions. Ook al heeft Claude dat in z'n kennis — dwingen van specifieke framework-toepassing leidt tot langere, gerichte sections. Doc 09.

Verwacht resultaat na fix: Lisa 650→900-1000w bij B2B.

---

## 4. Deep-dive: waarom Tom soms <800w is

Tom's prompt (`specialist-source-map.ts:96-104`):
- Bronnen: `04-aanbod-diensten` + `06-aanbod-cases` + `05-aanbod-prijzen`

Bij Driftawave (uit bevindingen):
> Tom leest `04-aanbod-diensten` (placeholder!) + `06-aanbod-cases` (placeholder!) + `05-aanbod-prijzen` (placeholder!)

Alle 3 bronnen placeholder. Tom produceerde 625w, wat eigenlijk al **respectabel** is gezien hij niets had om op te werken. Template-driven text ≈ 400-500w baseline + 100-200w for "Niet vermeld" fallbacks.

**Fix voor v3**:

1. **Fallback-context injectie**: als >50% van Tom's bronnen placeholder is, inject ook `01-bedrijf-profiel` + Alex's output als secundaire context. Dit geeft tenminste de services/propositie uit de homepage om op te werken.
2. **Lower-bound expectation**: voor placeholder-zware specialists, accepteer 600w maar eis **kwalitatieve** content ipv lengte — succes criteria shift van "≥800w" naar "≥5 concrete aanbevelings-vragen + ≥3 framework-definities".

---

## 5. Retry-doorschrijf fenomeen: waar wordt word-count gemeten?

Code trace:

```ts
// seed-documents/route.ts:376-392
const result = await generateText({...});
const wordCount = countWords(result.text);  // NAIEVE: splits on /\s+/
if (wordCount < 200) { /* retry */ } else {
  return {
    status: wordCount >= MIN_WORDS_PER_DOCUMENT ? 'success' : 'partial',
    content: result.text,  // saved as-is regardless
  };
}
```

```ts
// helpers (r550-552)
function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}
```

**Wat dit telt als "woord"**:
- `####` (markdown H4) → 1 word
- `-` (bullet dash) → 1 word
- `|` (tabel pipe) → 1 word (als dat los staat)
- `_Italic_` → 1 word (maar binnen een "Zin" wordt het wel correct gesplitst op spaces)
- Code blocks' triple-backticks → 3 words

**Impact op target "≥800w"**:

Een markdown doc met 10 H2-secties, veel bullet lists, en wat tabellen kan naïef 800w halen met effectief ~600w prose. Een prose-heavy doc kan effectief 800w halen bij 820 naïef.

**Fix**: implementeer `countMeaningfulWords()`:

```ts
function countMeaningfulWords(text: string): number {
  return text
    .replace(/```[\s\S]*?```/g, '')  // strip code blocks
    .replace(/^---$/gm, '')           // strip frontmatter separators
    .replace(/^#+\s*/gm, '')          // strip heading markers
    .replace(/^[-*]\s*/gm, '')        // strip bullet markers
    .replace(/^\|.*?\|$/gm, '')       // strip table rows (keep a simple heuristic)
    .replace(/\*\*([^*]+)\*\*/g, '$1')  // keep bold content but strip delimiters
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .split(/\s+/)
    .filter((w) => w.length > 0)
    .length;
}
```

Geeft een eerlijker maatstaf. Doc 08 heeft dit in detail.

---

## 6. Template fallback output — "is het klaar of niet?"

Als LLM faalt (429, 5xx, of `wordCount < 200`):

```ts
// route.ts:515-544 renderTemplateFallback
function renderTemplateFallback(config, companyName, reason): string {
  const template = getSpecialistTemplate(config.specialistId);  // raw template string
  const header = `# {title}: {companyName}\n\n> ⚠️ Dit document is automatisch gegenereerd als fallback (${reason}).\n...`;
  const body = template.replace(/{companyName}/g, companyName).split('\n')...;
  return header + body + '\n\n_Gegenereerd als template fallback — handmatig aanvullen._';
}
```

Result: user sees:

```md
# Bedrijfsprofiel: Cocreators

> ⚠️ Dit document is automatisch gegenereerd als fallback (no-llm-available).
> Vul dit handmatig aan op basis van je website en bedrijfskennis.

# Bedrijfsprofiel: Cocreators

## Executive Summary
3-4 zinnen die het bedrijf volledig samenvatten: wat ze doen, voor wie, waarom het ertoe doet. Baseer op de homepage en about-pagina.

## Kernactiviteit & Propositie
...
```

De **template instructies zelf** worden als zichtbare body ingecheckt. Dit is **letterlijk onbruikbaar** voor een user — het lijkt een half-af document maar bevat geen echte content. Voor V3 moet de fallback:

1. Schrijf een **structured handover-back-to-user** document dat per sectie expliciete vragen bevat ("Wat is jullie core propositie?") ipv placeholder-instructies.
2. Duidelijker WARNING met call-to-action ("Retry" button of "Vul handmatig in" optie).
3. Word count van de fallback **niet** als '800+' beschouwen — fallback output moet als `status: 'failed'` gemarkeerd blijven zelfs als de template 500w lang is, zodat retry mogelijk blijft bij volgende run.

---

## 7. Cross-observaties

### 7.1 Waarom Alex, Sanne, Sophie meestal wel halen

- Alex: 3 bronnen (01+02+03), gewoonlijk rijk bij iedere bedrijfswebsite. Executive summary is samenvattend van nature → lengte OK.
- Sanne: 3 bronnen (01+04+09), voor SaaS typisch rijk met ICP-hints uit services + testimonials.
- Sophie: 3 bronnen (07+09+08), FAQ + reviews + contact = natural customer-success content richness.

### 7.2 Waarom Victor nooit zou moeten falen op lengte

Victor synthetiseert 7 previous outputs (tot 14k chars context). Hij heeft genoeg materiaal. In tests haalt Victor consistent 800+w. **Kwaliteitskant** is de zorg (cross-specialist patterns), niet kwantiteit. Doc 09 / doc 10.

### 7.3 Parallel execution: rate limits nooit getroffen

Uit driftawave-v2:
> Rate limits: niet aangeraakt bij 2 parallel (Anthropic Sonnet 4 ~60 RPM).

Met `MAX_PARALLEL_PER_ROUND = 2` is dit ruim onder Anthropic's limits. Kan mogelijk naar 3-4 voor snellere onboarding — maar met Opus 4.6 voor Victor is sequentiele round-5 de bottleneck, niet parallellisme binnen rondes. Laat staan.

---

## 8. Samenvatting — wat v3 specifiek moet oplossen op basis hiervan

1. **Word count naïef → use `countMeaningfulWords`** (doc 08).
2. **Retry-signaling onzichtbaar → expliciete `retry-start` SSE event** (UI scope, niet template).
3. **Lisa's bronnen te dun → voeg FAQ + blog toe, update source-map** (template code).
4. **Tom's fallback bij placeholder-zware bronnen → inject secondary context** (template code).
5. **Empty-source handling per sectie → concrete aanvul-vragen, niet "moet handmatig worden aangevuld"** (template content, doc 07).
6. **Fallback output is onbruikbaar → structured handover-back-to-user document** (code + template).
7. **maxOutputTokens te krap → 8000 / 12000** (doc 04.3).
8. **BrandConfig sync stale → V2.1 plan fixt dit in seed-sources** (out of specialist scope).

---

## 9. Referenties

- `docs/tests/2026-04-14-driftawave-v2/bevindingen.md`
- `docs/tests/2026-04-14-cocreators-hands-off/bevindingen.md`
- `docs/tests/2026-04-14-cocreators-hands-off/scorecard.md`
- `docs/tests/README.md` — overzicht aller tests
- `app/src/app/api/onboarding/seed-documents/route.ts:376-392,515-544,550-552`
- `app/src/lib/onboarding/specialist-source-map.ts:60-104`
- `app/src/lib/onboarding/specialist-templates-v2.ts:47-76,199-230` (Lisa, Tom)
