# 04.1 — System-message conventies in Vercel AI SDK v6 + @ai-sdk/anthropic

**Kort antwoord**: Vercel AI SDK v6's `generateText({ system, messages })` passt `system` door als Anthropic's top-level `system` parameter. Voor multi-block caching kan `system` ook een array van `CoreMessage`-style blocks zijn. Vanaf v5 gebruik je `providerOptions.anthropic.cacheControl` op messages (niet op content-blocks) — de SDK vertaalt dat automatisch naar block-level `cache_control` in de outgoing request.

---

## De huidige call

```ts
// seed-documents/route.ts:366-373
const result = await generateText({
  model,
  system: prompt.system,     // plain string
  messages: [{ role: 'user', content: prompt.user }],
  maxOutputTokens: 4000,
  temperature: 0.3,
  abortSignal: abortController.signal,
});
```

`prompt.system` is een plain string (uit `buildConstrainedPrompt`, r464-482). Dit wordt door `@ai-sdk/anthropic@3` vertaald naar Anthropic's:

```json
POST /v1/messages
{
  "model": "claude-sonnet-4-20250514",
  "system": "<prompt.system string>",
  "messages": [{"role": "user", "content": "<prompt.user string>"}],
  "max_tokens": 4000,
  "temperature": 0.3
}
```

Geen caching, geen thinking, geen output_config — exact wat de AI SDK default levert.

---

## `system` als string vs als blocks

AI SDK v6 ondersteunt beide:

### String form (huidige state)

```ts
generateText({
  system: "Je bent Alex...",
  messages: [...],
})
```

SDK rendert dit als Anthropic's:
```json
{"system": "Je bent Alex..."}
```

### Block/array form (voor caching en per-segment providerOptions)

Via `ModelMessage` API:

```ts
generateText({
  model,
  messages: [
    {
      role: 'system',
      content: [
        { type: 'text', text: 'Je bent Alex...' },
      ],
      providerOptions: {
        anthropic: { cacheControl: { type: 'ephemeral' } },
      },
    },
    {
      role: 'user',
      content: [
        { type: 'text', text: '{source_docs_block}' },
      ],
    },
  ],
  maxOutputTokens: 8000,
})
```

Bij deze vorm zet de SDK `cache_control` op **het laatste content-block van de message** waarop je de `providerOptions` zet. De API ontvangt:

```json
{
  "system": [
    {"type": "text", "text": "Je bent Alex...", "cache_control": {"type": "ephemeral"}}
  ],
  "messages": [
    {"role": "user", "content": [{"type": "text", "text": "{source_docs_block}"}]}
  ]
}
```

Bron: Context7 Vercel AI SDK docs (`content/providers/01-ai-sdk-providers/16-google-vertex.mdx` voorbeeld toont pattern, geldt identiek voor Anthropic).

---

## Voor v3: keus van vorm

Voor elke specialist-call willen we:

1. **Rol + absolute rules** cachable — statisch per character, verandert niet per tenant.
2. **Source documents** non-cachable — per tenant verschillend.
3. **Output template + success criteria** cachable — statisch per character.

Dus de natuurlijke split:

```ts
generateText({
  model,
  messages: [
    // CACHABLE: character identity + absolute rules (shared across all tenants for this specialist)
    {
      role: 'system',
      content: [{ type: 'text', text: staticCharacterPrompt }],
      providerOptions: {
        anthropic: { cacheControl: { type: 'ephemeral' } },
      },
    },
    // NON-CACHABLE: per-tenant bronnen + context + task
    {
      role: 'user',
      content: [{ type: 'text', text: dynamicUserPrompt }],
    },
  ],
  maxOutputTokens: 8000,
  temperature: 0.3,
  providerOptions: {
    anthropic: {
      thinking: { type: 'adaptive' },
    },
  },
});
```

### Voor max caching: 2 breakpoints

```ts
messages: [
  // CACHE POINT 1: character identity (shared across all specialists runs)
  { role: 'system', content: [{ type: 'text', text: characterPrompt }], 
    providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' } } } },
  
  // CACHE POINT 2: output template + examples (static per specialist)
  { role: 'system', content: [{ type: 'text', text: templatePrompt }],
    providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' } } } },
  
  // NON-CACHE: per-tenant variable content
  { role: 'user', content: [{ type: 'text', text: dynamicSources }] },
],
```

Anthropic staat max 4 breakpoints toe. Met 2 breakpoints kan 60-70% van de prompt gecached worden (identity + template ≈ 2000-3000 tokens) bij maar een tenant-specifieke rest van ~20-30k tokens.

Voor 8 specialists × 1 call per onboarding = cache is **niet** cross-tenant nuttig (elke tenant is een nieuwe user + nieuwe bronnen). **Maar** bij retry (dezelfde specialist regenereert na <800w) komt de cache volledig tot zijn recht: de 2e call binnen dezelfde tenant vindt alle static blocks in cache. Besparing: ~80% input tokens × 5-min cache TTL = kostenreductie bij elke retry.

---

## CoreMessage structuur in AI SDK v6

Vercel AI SDK v6 gebruikt `ModelMessage` (aka `CoreMessage` in oudere docs):

```ts
type ModelMessage = 
  | { role: 'system'; content: string | TextPart[]; providerOptions?: ProviderOptions }
  | { role: 'user'; content: string | (TextPart | ImagePart)[]; providerOptions?: ProviderOptions }
  | { role: 'assistant'; content: string | (TextPart | ToolCallPart)[]; providerOptions?: ProviderOptions }
  | { role: 'tool'; content: ToolResultPart[]; providerOptions?: ProviderOptions };

type TextPart = { type: 'text'; text: string; providerOptions?: ProviderOptions };
```

Key: `providerOptions` kan op **message-level** of op **part-level**. Message-level applies to last cacheable part automatisch (per Context7 docs: "The AI SDK handles this translation automatically. When you set providerOptions on a message, the SDK intelligently applies it to the last content block when constructing the API request").

---

## Hoe dit vertaalt naar onze huidige `prompt.system` / `prompt.user` split

De huidige `buildConstrainedPrompt` produceert één system-string + één user-string. Om caching + XML structuur toe te voegen, moet de splitsing anders:

```ts
function buildConstrainedPromptV3(args): { messages: ModelMessage[] } {
  // Static, cachable per specialist:
  const characterLayer = buildCharacterLayer(config);  // 300-500 tokens
  const templateLayer = buildTemplateAndRulesLayer(config);  // 1500-2500 tokens (with examples)
  
  // Dynamic, per-tenant:
  const sourceLayer = buildSourceDocumentsXml(sourceDocMap, config);
  const contextLayer = buildPreviousSpecialistsXml(contextFromPreviousSpecialists);
  const taskLayer = buildTaskInvocation(config, companyName);
  
  return {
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
        content: [{ type: 'text', text: `${sourceLayer}\n\n${contextLayer}\n\n${taskLayer}` }],
      },
    ],
  };
}
```

---

## Constraints vanuit Anthropic voor caching

Uit Anthropic docs + `/claude-api` skill (`shared/prompt-caching.md`):

- **Minimum cacheable prefix**: Sonnet 4.6 = 2048 tokens. Opus 4.6 = 4096 tokens. Haiku 4.5 = 4096 tokens.
- Als je cached-prefix < 2048 tokens is bij Sonnet 4.6, wordt hij stilletjes niet gecached (geen error, maar `cache_creation_input_tokens: 0`).
- Max 4 cache breakpoints per request.
- Cache entries hebben default 5-min TTL (verlengbaar tot 1u met `ttl: '1h'`, kost 2× input cost op write).
- Prefix match: elke byte-change in een eerdere block invalidate alle latere blocks.

**Implicatie voor ons**: character layer alléén is misschien < 2048 tokens bij Sonnet 4.6 (karakter-profiel is ~300-500 tokens). Combineer het met template-layer voor één cache-block van ~2500-3000 tokens → voldoet aan minimum.

---

## Silent invalidators voor onze use-case

Uit `shared/prompt-caching.md`:

| Pattern | Break cache? |
|---|---|
| `Date.now()` in character layer | ja — elk request nieuwe string |
| `company_name` variabel in character layer | **ja** — elke tenant andere string → cache werkt niet cross-tenant (maar WEL binnen retry) |
| Tool definitions toevoegen/weghalen | ja — tools renderen op positie 0 |
| Model switchen mid-run | ja |

**Aandachtspunt**: als `{companyName}` in de character/template layer zit, dan is de cached prefix per tenant uniek. Binnen één onboarding (met retry) werkt het; tussen tenants niet.

**Oplossing**: houd `{companyName}` **OUT** van de cachable layers. Zet hem in de dynamic user-layer. Character + template blijven dan puur specialist-id-based en kunnen cross-tenant cachen als meerdere users dezelfde specialist regenereren binnen 5 min.

Voorbeeld:

```
[CACHABLE layer 1: "Je bent Alex. Absolute regels: ..."]
[CACHABLE layer 2: "Output template: ... <output_template>..."]
[DYNAMIC layer: "<source_documents>... Schrijf het Bedrijfsprofiel voor '{Cocreators BV}'..."]
```

---

## Checklist voor v3

- [ ] Migrate naar `messages: [...]` array met 2 system messages + 1 user message
- [ ] Beide system messages krijgen `providerOptions.anthropic.cacheControl: {type: 'ephemeral'}`
- [ ] `{companyName}` vermijden in de cachable layers (alleen in user layer)
- [ ] Verifieer `cache_creation_input_tokens` / `cache_read_input_tokens` in `result.providerMetadata?.anthropic` na elke call
- [ ] Targetcache-hit rate: ≥50% input tokens bij retry-call

---

## Referenties

- Context7 `/vercel/ai` — "Configure Anthropic Cache Control in generateText"
- Context7 `/vercel/ai` — "Apply Anthropic Cache Control to System Messages"
- Context7 `/vercel/ai` — "Message-Level to Block-Level Cache Control Translation"
- Anthropic `shared/prompt-caching.md` — minima, breakpoints, silent invalidators
- `seed-documents/route.ts:366-373` — huidige call site
