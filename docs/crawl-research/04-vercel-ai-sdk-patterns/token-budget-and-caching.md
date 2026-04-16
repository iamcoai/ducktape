# 04.3 — Token budget en prompt caching voor de onboarding pipeline

**Kort antwoord**: met de huidige `generateText(maxOutputTokens: 4000)` call + geen caching laten we 50-70% input-token besparing liggen bij retries en bij parallel running. V3 moet: (a) caching breakpoints op de statische character/template layers, (b) maxOutputTokens verhogen naar 8000 (specialists) / 12000 (Victor), (c) usage-tracking toevoegen voor kostenbewijs.

---

## Token-budget per specialist (huidige state)

Per run, per specialist (Sonnet 4 @ $3/$15 per 1M):

| Layer | Source | Tokens (est.) | Cost input | Cost output |
|---|---|---|---|---|
| System prompt | ~400 woorden NL + template ~300 woorden | ~1000 | $0.003/call | — |
| User message — source docs | 2-3 docs × ~3k tokens | 6000-9000 | $0.018-$0.027/call | — |
| User message — context | 0-7 prev × ~500 tokens | 0-3500 | $0.000-$0.010/call | — |
| User message — brand-assets | Lisa only, ~500 tokens | 500 | $0.002/call | — |
| Output | target 1200 words ≈ 1600 tokens | 1600 | — | $0.024/call |
| **Total per specialist** | | ~10-14k | ~$0.03-$0.04 | ~$0.024 |

**Per onboarding (8 specialists, no cache)**: 8 × $0.06 = **~$0.48**. Huidige praktijk.

Met Sonnet 4.6 migratie: zelfde pricing ($3/$15).

Met Opus 4.6 voor Victor: Victor's 14k context + 2k output = ~$0.12 → onboarding totaal ~$0.50.

---

## Token-budget met caching (v3 target)

Anthropic cache pricing:
- **Cache write**: 1.25× input price (5-min TTL) of 2.00× (1-hour TTL)
- **Cache read**: 0.1× input price — **90% besparing**

Onze split voor een specialist (v3):
- **Cachable layer 1** (character identity, ~400 tokens) — static per specialist
- **Cachable layer 2** (template + rules + examples, ~2500-3500 tokens) — static per specialist
- **Dynamic layer** (source docs + context + task, ~6000-8000 tokens) — per tenant

### Cache-hit scenario A: retry binnen 5 min

Tenant X, specialist Alex, eerste call: 10k input tokens → 3k cachable + 7k dynamic.
- Cache write: 3k × 1.25 = 3750 units @ $3/M = $0.011
- Non-cached: 7k × 1.0 = 7000 units @ $3/M = $0.021
- **First call input: $0.032**

Retry van Alex (eerste gaf 620w, moet regenereren):
- Cache read: 3k × 0.1 = 300 units @ $3/M = $0.001
- Non-cached (dynamic prob same): 7k × 1.0 = 7000 units @ $3/M = $0.021
- **Retry input: $0.022 (31% goedkoper)**

Retry-rate is ~25% in onze tests (2/8 specialists gemiddeld). Dus:
- No-cache total: 8 initials + 2 retries = 10 × $0.03 = $0.30
- With-cache total: 8 initials @ $0.032 + 2 retries @ $0.022 = $0.256 + $0.044 = **$0.30**

Break-even op retry alleen. Modest besparing.

### Cache-hit scenario B: cross-tenant (multi-user simulaan)

Als 3 tenants tegelijk onboarden (groei van COCREATORS): eerste tenant schrijft de cache, tenants 2 en 3 lezen (if within 5 min):
- Tenant 1: 8 × $0.032 = $0.256
- Tenant 2: 8 × $0.022 = $0.176 (cache hit op character+template layers)
- Tenant 3: 8 × $0.022 = $0.176
- **Total 3 tenants: $0.608** vs **no-cache: $0.72** → 15% goedkoper

Voor een high-volume onboarding product (10+ signups per hour), cache pays off significant.

### Cache-hit scenario C: extended TTL 1-hour

Voor de template/examples layer (weinig variabel), 1-hour TTL kan zinvol zijn:
- Cache write: 2.00× input price (eenmalig per uur)
- Cache read: 0.1× (rest van het uur)

Break-even: als ≥3 calls binnen het uur met dezelfde cachable prefix → 1-hour TTL wint. Voor een product dat naar 10+ signups/hour gaat, dit is waar.

**Aanbeveling**: default 5-min cache. Upgrade naar 1u TTL wanneer observatie toont ≥3 onboardings per uur.

---

## Silent invalidators voor onze prompt

Uit `shared/prompt-caching.md`:

| Pattern | In huidige prompt? | Risico |
|---|---|---|
| `Date.now()` | Nee | — |
| `uuid4()` per request | Nee | — |
| `{companyName}` in character layer | **Ja (huidige state)** | Hoog — breekt cross-tenant caching |
| Non-deterministic JSON serialize | Mogelijk (scrapeAssets JSON) | Medium |
| Tool set varies | Nee (no tools) | — |
| Model switchen mid-run | Nee | — |

**Fix**: verplaats `{companyName}` en andere tenant-specifieke data naar de dynamic user-layer.

Voor de scrapeAssets JSON: gebruik `JSON.stringify(scrapeAssets, Object.keys(scrapeAssets).sort(), 2)` — NIET `JSON.stringify(scrapeAssets, null, 2)` want dat geeft non-deterministic key order in sommige JS runtimes.

Alternatief: de scrapeAssets zit al in de dynamic layer (user message), niet in system. Dus geen cache-invalidator probleem. Verifieer in v3.

---

## AI SDK usage tracking voor cost bewijs

```ts
const result = streamText({ model, messages, ... });

for await (const chunk of result.textStream) { /* stream to UI */ }

const finishUsage = await result.usage;
// { 
//   inputTokens: number,
//   outputTokens: number,
//   totalTokens: number,
//   cachedInputTokens: number (if applicable),
// }

const metadata = await result.providerMetadata;
// { anthropic: { cacheCreationInputTokens, cacheReadInputTokens } }
```

Voor v3:

```ts
const usage = await result.usage;
const anthropicMeta = (await result.providerMetadata)?.anthropic;

console.log(
  `[onboarding] ${config.specialistId} usage: ` +
  `input=${usage.inputTokens}, output=${usage.outputTokens}, ` +
  `cache-read=${anthropicMeta?.cacheReadInputTokens ?? 0}, ` +
  `cache-write=${anthropicMeta?.cacheCreationInputTokens ?? 0}, ` +
  `cost=$${calculateCost(usage, anthropicMeta)}`,
);
```

Persist `CostEvent` rows per specialist call zodat cumulatieve kosten per onboarding tracked worden. Schema bestaat al (uit CLAUDE.md § "Per-Task Token Usage").

---

## Voorgestelde cache-strategie voor v3

```ts
function buildSpecialistCall(config, dynamic): Parameters<typeof streamText>[0] {
  // Layer 1 — character identity (static per specialist, ~400 tokens)
  const characterLayer = buildCharacterLayer(config);
  
  // Layer 2 — template + rules + examples (static per specialist, ~2500-3500 tokens)
  const templateLayer = buildTemplateLayer(config);
  
  // Dynamic — per tenant (~6000-8000 tokens)
  const dynamicLayer = buildDynamicLayer(dynamic);
  
  return {
    model: getModelForSpecialist(config.specialistId),  // Sonnet 4.6 or Opus 4.6 (Victor)
    messages: [
      {
        role: 'system',
        content: [{ type: 'text', text: characterLayer }],
        providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' } } },
      },
      {
        role: 'system',
        content: [{ type: 'text', text: templateLayer }],
        providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' } } },
      },
      {
        role: 'user',
        content: [{ type: 'text', text: dynamicLayer }],
      },
    ],
    maxOutputTokens: config.specialistId === 'victor' ? 12000 : 8000,
    temperature: 0.3,
    providerOptions: {
      anthropic: {
        thinking: { type: 'adaptive' },
      },
    },
  };
}
```

**Validation**: verifieer dat `characterLayer + templateLayer ≥ 2048 tokens` (Sonnet 4.6 minimum voor caching). Template laag zou dit moeten halen bij de XML+examples+success-criteria-uitbreiding. Character-only is te kort; samenvoegen als 1 breakpoint indien nodig.

---

## Verwachte resultaten

Voor een onboarding van 8 specialists bij 25% retry rate:

| Metric | Huidige state | V3 target |
|---|---|---|
| Model | Sonnet 4 | Sonnet 4.6 + Opus 4.6 (Victor) |
| Total input tokens | ~80k | ~80k + cache (zelfde ruwe volume) |
| Cache hits | 0 | ~30% bij retries + ~10% bij burst |
| maxOutputTokens cap | 4000 (knijpt Victor) | 8000 / 12000 |
| Streaming | nee | ja |
| Cost per onboarding | ~$0.30 | ~$0.30 (Sonnet-only) of ~$0.40 (met Opus voor Victor) |
| Kwaliteit (word-count-≥800) | 6-7/8 | 8/8 (target) |
| UX — realtime feedback | per-specialist | per-token |

Kostendelta is marginaal; kwaliteit en UX delta is het echte doel.

---

## Checklist voor v3

- [ ] Cache breakpoints op character + template layers (2 breakpoints)
- [ ] `{companyName}` out of cachable layers
- [ ] Minimum cache prefix ≥2048 tokens verifiëren (Sonnet 4.6)
- [ ] `providerOptions.anthropic.cacheControl: {type: 'ephemeral'}` op messages
- [ ] Log `cacheCreationInputTokens` / `cacheReadInputTokens` per call
- [ ] Persist `CostEvent` row per specialist
- [ ] `maxOutputTokens: 8000` specialists / 12000 Victor
- [ ] Monitor cache-hit rate in production, upgrade naar 1h TTL als ≥3/hour onboardings

---

## Referenties

- Context7 `/vercel/ai` — Anthropic cache control voorbeelden
- `shared/prompt-caching.md` — minima, breakpoints, TTL economics
- `/claude-api` skill — max_tokens defaults (16000 non-stream / 64000 stream)
- CLAUDE.md § "Per-Task Token Usage" — `CostEvent` schema bestaat
