# 08 — Output quality gates: wanneer is een specialist-doc "echt klaar"?

**Kern-vraag**: huidige pipeline gebruikt alleen `wordCount >= 800` als succes-signaal. Dat is naïef. Wanneer is een doc échte klaar vs afgebroken-maar-leek-klaar?

**Kort antwoord**: 800w is een zwak signaal omdat (a) `countWords` naïef markdown-delimiters telt, (b) geen sectie-level check, (c) geen grounding-trace-check. V3 moet meerdere **structurele quality gates** toevoegen die samen een reliable "done"-signaal geven.

---

## 1. Waarom wordcount alone onvoldoende is

### 1.1 Naïeve count maskeert structurele gebreken

Zie doc 05 § 5 voor de code-trace. Het huidige `countWords(text)`:
```ts
function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}
```

Telt als "word":
- Markdown headers (`##`, `###`) → 1 "word" per header marker
- Bullet markers (`-`, `*`) → 1 "word" per bullet
- Table pipes (`|`) → 1 "word" per pipe
- Code block fences (` ``` `) → 1 "word"
- Frontmatter separators (`---`) → 1 "word"

Een document met 10 H2 sections, 30 bullets, en een 3-column tabel heeft al ~60+ "words" in pure markdown-syntax. Effectieve prose count is 60 lager dan de naïeve count.

**Realistische impact**: bij target 800w is een doc van 810 naïef-count vaak effectief ~730w meaningful content. Dat is géén succes.

### 1.2 Naïeve count mist afgebroken-maar-leek-klaar gevallen

Een doc kan 850 woorden lang zijn maar:
- 3 van de 9 H2 secties bevatten alleen "Niet vermeld op de website" (30w each)
- 1 sectie is 400w en de andere 5 samen 300w → ernstige onbalans
- Het document eindigt halverwege zin (max_tokens reached)
- De "Executive Summary" bevat een verzonnen statistiek

Wordcount 850 zegt niets over deze gebreken.

---

## 2. De 6 quality gates die v3 moet checken

### Gate 1 — Meaningful word count

```ts
function countMeaningfulWords(text: string): number {
  return text
    .replace(/```[\s\S]*?```/g, '')      // strip code blocks
    .replace(/^---$/gm, '')               // strip frontmatter separators
    .replace(/^#+\s*/gm, '')              // strip heading markers
    .replace(/^[-*]\s*/gm, '')            // strip bullet markers
    .replace(/^\|.*?\|$/gm, '')           // strip table rows
    .replace(/\*\*([^*]+)\*\*/g, '$1')    // keep bold content, strip delimiters
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .split(/\s+/)
    .filter((w) => w.length > 0)
    .length;
}
```

Gate: `meaningfulWordCount >= 800` (zelfde target, eerlijke meting).

### Gate 2 — Per-sectie minimum

Parse het markdown document in secties op `## ` headers:

```ts
function extractSections(text: string): Array<{ title: string; content: string; wordCount: number }> {
  const lines = text.split('\n');
  const sections: { title: string; content: string; wordCount: number }[] = [];
  let currentTitle = '';
  let currentContent: string[] = [];
  
  for (const line of lines) {
    if (line.startsWith('## ')) {
      if (currentTitle) {
        const content = currentContent.join('\n');
        sections.push({ 
          title: currentTitle, 
          content, 
          wordCount: countMeaningfulWords(content) 
        });
      }
      currentTitle = line.slice(3).trim();
      currentContent = [];
    } else if (currentTitle) {
      currentContent.push(line);
    }
  }
  if (currentTitle) {
    sections.push({...});
  }
  return sections;
}
```

Gate: every section `wordCount >= 60` (B1 Dutch, 60w is ~4 sentences minimum voor een section met context).

Als een sectie faalt:
- ≥2 secties onder 60w → `partial` status, regenerate
- 1 sectie onder 60w → warn maar accept (tolerance voor edge case)

### Gate 3 — Template-completeness

Parse het output document en check of alle verplichte H2 secties uit het template aanwezig zijn:

```ts
const expectedSections = extractTemplateSections(specialistTemplate);
const actualSections = extractSections(result.text).map(s => s.title);

const missingSections = expectedSections.filter(s => !actualSections.includes(s));

if (missingSections.length > 0) {
  // Gate fails — LLM heeft secties overgeslagen
  return 'partial';
}
```

Gate: `missingSections.length === 0`.

Dit vangt gevallen af waar LLM de template niet exact volgde (bijv. Lisa skipping "Tagline & Slogans" sectie omdat er geen tagline is).

### Gate 4 — Grounding trace

Regex-based check op quote attribution:

```ts
// Count quotes met attributie format: > "..." — uit [doc_id]
const quotePattern = /^>\s*"[^"]+"\s*—\s*uit\s*\[[\w-]+\]/gm;
const quoteCount = (text.match(quotePattern) || []).length;

// Count unique source docs referenced
const sourceRefs = [...text.matchAll(/\[([\w-]+)\]/g)].map(m => m[1]);
const uniqueSources = new Set(sourceRefs).size;
```

Gate:
- `quoteCount >= 5` (minimum groundedness)
- `uniqueSources >= 2` (breedte van bronnen)
- Elk `[doc_id]` moet matchen met een bron in de allowlist voor deze specialist

### Gate 5 — Hallucination flags

Regex patterns voor verdachte uitspraken zonder grounding:

```ts
function detectHallucinationFlags(text: string, sourceDocsText: string): Array<{pattern: string; match: string}> {
  const flags = [];
  
  // 1. Percentages not in sources
  const percentages = [...text.matchAll(/(\d+(?:\.\d+)?)\s*%/g)];
  for (const p of percentages) {
    if (!sourceDocsText.includes(p[0])) {
      flags.push({ pattern: 'percentage', match: p[0] });
    }
  }
  
  // 2. Jaartallen not in sources
  const years = [...text.matchAll(/\b(19|20)\d{2}\b/g)];
  for (const y of years) {
    if (!sourceDocsText.includes(y[0])) {
      flags.push({ pattern: 'year', match: y[0] });
    }
  }
  
  // 3. Bedragen not in sources
  const amounts = [...text.matchAll(/€\s*[\d.,]+/g)];
  for (const a of amounts) {
    if (!sourceDocsText.includes(a[0])) {
      flags.push({ pattern: 'amount', match: a[0] });
    }
  }
  
  return flags;
}
```

Gate: `hallucinationFlags.length === 0`. Als flags: mark als `partial` met warning naar user.

Note: deze check is imperfect — legitieme "Niet vermeld op de website" secties kunnen verwijzen naar "30% besparing" in een aanbeveling die Claude maakte. Combineer met quote-proximity check (is de genoemde waarde binnen 3 zinnen van een quote?).

### Gate 6 — Template markers absent

```ts
const templateMarkers = [
  /\{\{[\w_]+\}\}/,              // {{variable}}
  /\[TODO\]/i,                    // [TODO]
  /\[PLACEHOLDER\]/i,
  /\[FILL_IN\]/i,
  /\{companyName\}/,              // unsubstituted template variables
];

for (const pattern of templateMarkers) {
  if (pattern.test(text)) {
    // FAIL — template substitution broken
  }
}
```

Gate: geen placeholder markers in output.

---

## 3. Aggregatie van gates naar final status

```ts
interface QualityResult {
  wordCount: number;
  meaningfulWordCount: number;
  sectionAudit: { section: string; wordCount: number; ok: boolean }[];
  missingSections: string[];
  quotes: { count: number; uniqueSources: number };
  hallucinationFlags: Array<{pattern: string; match: string}>;
  templateMarkers: string[];
}

function finalStatus(q: QualityResult): 'success' | 'partial' | 'failed' {
  // Hard fails: should regenerate
  if (q.meaningfulWordCount < 200) return 'failed';
  if (q.templateMarkers.length > 0) return 'failed';
  if (q.missingSections.length >= 2) return 'failed';
  
  // Soft fails: acceptable but flagged
  if (q.meaningfulWordCount < 800) return 'partial';
  if (q.missingSections.length === 1) return 'partial';
  if (q.sectionAudit.filter(s => !s.ok).length >= 2) return 'partial';
  if (q.quotes.count < 5) return 'partial';
  if (q.hallucinationFlags.length > 0) return 'partial';
  
  return 'success';
}
```

Gevolg voor UI en idempotency:
- `success`: saved, geskipped bij re-run.
- `partial`: saved (user heeft content) maar wordt bij re-run opnieuw gegenereerd (idempotency-check ziet wc<800 OR partial-flag → regen).
- `failed`: saved als template fallback + expliciete "failed" state naar UI.

---

## 4. Het "retry schrijft door"-mysterie opgehelderd

Uit doc 05:
> Retry van Alex (eerste gaf 620w, moet regenereren): tweede pass is sometimes langer.

Dit is **geen** continuation, maar een nieuwe LLM call met dezelfde prompt. Temperature 0.3 = stochastic variatie. Twee runs produceren verschillende tokens-sampling.

**Hoe zit het met "leek klaar maar was afgebroken"?**

Drie mogelijkheden:

### Mogelijkheid A: max_tokens truncation

Als Claude output 4000 tokens bereikt zonder te eindigen, `finish_reason: 'max_tokens'` komt terug. De `result.text` is truncated mid-sentence. De user ziet "Niet vermeld op de website. Deze informat…" als laatste zin.

**Detectie**: check `result.finishReason === 'length'` (AI SDK v6) of `result.finishReason === 'max_tokens'` (zoals Anthropic).

```ts
if (result.finishReason === 'length') {
  return 'partial' + retry;
}
```

### Mogelijkheid B: "Ik ben klaar" illusion

Claude schrijft een complete-lijkende document van 720w. Finish reason is `end_turn`. Gate 1 faalt (< 800) → retry. Volgende keer schrijft hij 820w met een iets langere Executive Summary. Voor de user ziet dit eruit als "nog meer", maar is feitelijk een nieuwe synthese.

**Detectie**: niet nodig. Dit is precies wat je wilt: retry bij <800w.

### Mogelijkheid C: echte truncation binnen een sectie

Zeldzaam: Claude schrijft een sectie met "## Pricing Objecties\nWelke bezwaren... " en eindigt daar, verward over volgende sectie. Finish reason is `end_turn` maar section-audit vangt dit (sectie onder 60w).

**Detectie**: Gate 2 (per-sectie minimum).

---

## 5. Self-verification via success criteria in de prompt

Naast post-hoc checks door de route, kan Claude zichzelf verifieren. Dit is een success criteria binnen de prompt:

```xml
<success_criteria>
Voordat je je output afsluit, verifieer deze items:

- [ ] Totaal ≥800 meaningful woorden (excl. frontmatter, bullet markers, code blocks).
- [ ] Elke H2-sectie bevat ≥60 woorden inhoud.
- [ ] Geen placeholder markers ({{x}}, [TODO], unsubstituted {companyName}).
- [ ] Minimaal 5 directe citaten in format: > "tekst" — uit [doc_id]
- [ ] Quotes verdeeld over minimaal 2 verschillende bron-documenten.
- [ ] Elke genoemde percentage, jaartal, bedrag, klant-naam is traceerbaar naar een quote OF expliciet gemarkeerd als "Niet vermeld op de website".
- [ ] Document eindigt met een volledige zin, niet midden in een gedachte.

Als één item fails, HERSCHRIJF de betreffende sectie VOORDAT je afgeeft.
</success_criteria>
```

Dit laat Sonnet 4.6 / Opus 4.6 zichzelf controleren. Combined met post-hoc gates is het een dubbele verdediging.

---

## 6. Het template-fallback "done"-probleem

Huidige fallback (doc 05 § 6): bij LLM failure wordt letterlijk de template-string + waarschuwing geschreven. Word count is ~300-500 (depending on specialist). Als re-run komt:

```ts
existingWikiDocs.get(path).wordCount = 400  // fallback output
if (existing.wc >= MIN_WORDS_PER_DOCUMENT [800]) skip;  // NOT skipped
else regenerate  // YES — correct, retry on next run
```

Dus de fallback wordt correct als "niet klaar" behandeld en zal bij volgende call opnieuw proberen LLM. OK.

**Maar**: als we fallback rewrite naar "structured handover-back-to-user" doc van 900+ woorden (per doc 05 § 6), dan zou de idempotency-check die als "klaar" markeren → nooit retry. Fix: voeg een **explicit flag** op KnowledgeFile toe (`metadata: {isTemplateFallback: true}`) en idempotency-check:

```ts
if (existing.wc >= 800 && !existing.metadata?.isTemplateFallback) skip;
```

---

## 7. Prioritering voor v3

| Gate | Must-have | Nice-to-have | Reason |
|---|---|---|---|
| 1. meaningfulWordCount | ✅ | — | Baseline fix voor naïeve count |
| 2. per-sectie ≥60w | ✅ | — | Vangt onbalans |
| 3. template completeness | ✅ | — | Critical voor UX |
| 4. grounding trace (quote count, unique sources) | ✅ | — | Verifieert grounding discipline |
| 5. hallucination flags | — | ✅ | Imperfect regex, later tune'n |
| 6. template markers absent | ✅ | — | Simple, critical |

Must-haves: 1, 2, 3, 4, 6. Post-MVP: 5 (hallucination regex).

---

## 8. Implementation voor v3

Nieuwe module `app/src/lib/onboarding/quality-gates.ts`:

```ts
export interface QualityResult { ... }

export function evaluateQuality(
  result: { text: string; finishReason: string },
  config: SpecialistSourceConfig,
  template: string,
  sourceDocsText: string,
): QualityResult;

export function determineStatus(q: QualityResult): 'success' | 'partial' | 'failed';
```

Route gebruikt:

```ts
const result = await streamText({...});
const q = evaluateQuality(result, config, template, sourceDocsText);
const status = determineStatus(q);

if (status === 'success') { save, emit done }
else if (status === 'partial') { save with partial flag, emit done-with-warning }
else { fallback, emit error }
```

SSE event payload wordt richer:

```ts
{
  type: 'done',
  specialistId: 'lisa',
  quality: {
    meaningfulWordCount: 647,
    sectionsBelow60w: ['Tagline & Slogans', 'Visuele Identiteit'],
    quotes: 4,
    uniqueSources: 1,
    hallucinationFlags: [],
    status: 'partial',
  },
}
```

UI kan dit tonen als "Lisa klaar (647w, 2 secties kort) — [Regenerate]".

---

## 9. Checklist voor v3

- [ ] `countMeaningfulWords()` replace `countWords()`
- [ ] `extractSections()` helper voor per-sectie check
- [ ] `extractTemplateSections()` helper voor template completeness
- [ ] Quote count + unique source regex parsing
- [ ] Hallucination flag regex (imperfect, flag-only)
- [ ] Template marker absence check
- [ ] `evaluateQuality()` aggregator
- [ ] `determineStatus()` → success/partial/failed
- [ ] SSE event payload uitbreiding
- [ ] UI toont per-specialist quality breakdown
- [ ] `finishReason: 'length'` detection + force retry
- [ ] KnowledgeFile metadata flag voor templateFallback
- [ ] Idempotency-check update om fallback niet te vertrouwen

---

## 10. Referenties

- `app/src/app/api/onboarding/seed-documents/route.ts:376-392,550-552` — huidige wordcount logic
- `app/src/lib/onboarding/specialist-templates-v2.ts` — template sectie-structuur per specialist
- `memory/project_onboarding_v2_1_plan.md` — UI-DB desync observations (gerelateerd aan "is het klaar")
- Doc 05 — retry-doorschrijf observatie
