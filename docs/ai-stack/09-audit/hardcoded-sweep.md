# Hardcoded References Sweep

127+ hits gecategoriseerd uit een grep sweep door de codebase op 9 april 2026. Zoekpatronen: model ID strings, provider namen als conditionals, apiType switches, pricing rates.

## Categorisatie framework

**Categorie 1: Default assignment** — veilig. Het is een default die de gebruiker kan overschrijven. Code change niet nodig als we de default willen aanpassen (alleen herconfiguratie).

**Categorie 2: Hard coupling** — bottleneck. Logica die alleen werkt voor dit specifieke model/provider. Vereist code change om uit te breiden.

**Categorie 3: Pricing / cost table** — kritiek. Waarden die direct geld beïnvloeden. Out-of-sync = incorrect billing.

**Categorie 4: Seed / test data** — cosmetisch. Alleen voor demo/onboarding content.

**Categorie 5: Model mapping / aliasing** — medium. Specifieke mappings zoals `gpt-4o → gpt-5.4`.

## Sweep 1: Model string hardcodes (~127 hits)

Patronen gesearched:
- `openai/gpt-`
- `anthropic/claude-`
- `google/gemini-`
- `meta-llama/`
- `mistralai/`
- `claude-3` / `claude-4` / `claude-sonnet-4`
- `gpt-4` / `gpt-4o` / `gpt-5`
- `gemini-2` / `gemini-1.5`

### Top 5 kritieke plekken

**1. `app/src/lib/branch-templates.ts` (~50+ hits, regel 329-4774)**

```typescript
// Per branch template:
{
  recommendedAgents: [
    {
      name: "CEO Assistent",
      model: "openai/gpt-4o",  // ← hardcoded in elke template
      ...
    },
    // ...
  ]
}
```

**Categorie**: Seed/Template data
**Impact**: laag. Templates worden alleen gebruikt bij onboarding als default voor nieuwe agents. User kan ze later wijzigen.
**Fix niet urgent**: zou wel verbeteren als templates een placeholder gebruiken dat bij generation wordt vervangen door user's gekozen default model.

**2. `app/prisma/schema.prisma` (2 hits)**

- Regel ~113: `ChatSession.model @default("openai/gpt-4o")`
- Regel ~159: `Agent.model @default("openai/gpt-4o")`

**Categorie**: Hard coupling via schema default
**Impact**: hoog. Elke nieuwe entity starts op OpenAI.
**Fix**: verwijder default, zet via application code. Zie bottleneck #7.

**3. `app/src/lib/heartbeat-service.ts:129-134` (6 hits)**

```typescript
const COST_RATES: Record<string, number> = {
  'openai/gpt-4o': 0.000005,
  'openai/gpt-4o-mini': 0.00000015,
  'anthropic/claude-sonnet-4': 0.000003,
  'anthropic/claude-3.5-haiku': 0.0000008,
  'google/gemini-2.0-flash-001': 0.0000001,
  'meta-llama/llama-3.1-70b-instruct': 0.0000009,
}
```

**Categorie**: Pricing / cost table
**Impact**: HOOG. Zie bottleneck #1.
**Fix**: centraliseer in lib/cost-registry.ts.

**4. `app/src/lib/openrouter-config.ts:30` (1 hit)**

```typescript
return setting?.value || 'openai/gpt-4o'
```

**Categorie**: Default assignment met config fallback
**Impact**: laag. Admin kan via AppSettings overschrijven.
**Fix niet urgent**: de hardcode is een reasonable fallback.

**5. `app/src/app/api/support/chat/route.ts:17` (1 hit)**

```typescript
const SUPPORT_MODEL = 'google/gemini-2.0-flash-001'
```

**Categorie**: Hard coupling
**Impact**: medium. Support chat werkt alleen als Google beschikbaar is.
**Fix**: zie aanvullende bottlenecks.

## Sweep 2: Provider-specifieke logic (43 hits)

Patronen:
- `"openai"` / `'openai'`
- `"anthropic"` / `'anthropic'`
- `"google"` / `'google'`
- `provider ===` / `provider:`

### Kritieke plekken

**1. `app/src/lib/provider-routing.ts:62-77`**

```typescript
if (providerId === 'openai' && credential.authType === 'api_key' && !customBaseUrl) {
  effectiveBaseUrl = 'https://api.openai.com/v1'
}
switch (provider.apiType) {
  case 'openai-completions':
  case 'openai-responses':
    model = createOpenAI({ apiKey, baseURL })(modelName)
    break
  case 'anthropic-messages':
    model = createAnthropic({ apiKey, baseURL })(modelName)
    break
  case 'google-generative-ai':
    model = createGoogleGenerativeAI({ apiKey })(modelName)
    break
  default:
    continue
}
```

**Categorie**: Hard coupling (bottleneck #3 + #4)
**Fix**: strategy pattern + baseUrlByAuthType

**2. `app/src/lib/provider-config.ts:97-99`** (niet apart gelezen, inferred)

```typescript
if (modelId.startsWith('anthropic/')) return 'anthropic'
if (modelId.startsWith('openai/')) return 'openai'
if (modelId.startsWith('google/')) return 'google'
```

**Categorie**: Hard coupling — assumeert model ID prefix convention
**Impact**: OpenRouter IDs (bv. `deepseek/deepseek-chat`) vallen buiten deze check
**Fix**: gebruik `parseModelId` uit registry.ts

**3. `app/src/components/chat/model-selector.tsx:77-82`**

```typescript
if (a === 'openai') return -1
if (a === 'anthropic') return -1
if (a === 'google') return -1
```

**Categorie**: Cosmetic (UI sort order)
**Impact**: laag — alleen display preference
**Fix niet urgent**

**4. `cocreatie-cli/server.js:72, 110, 122, 134`**

```javascript
switch (conn.provider) {
  case 'openai': ... gpt-5.4 (Codex)
  case 'anthropic': ... claude-sonnet-4
  case 'google': ... gemini-2.5-flash
}
```

**Categorie**: Hard coupling (bottleneck #2)
**Fix**: daemon unificatie.

## Sweep 3: Vercel AI SDK imports (7 files)

| File | Imports | Pattern |
|---|---|---|
| `streaming.ts` | createOpenAI, createAnthropic, createGoogleGenerativeAI, createOpenRouter | Provider SDK instantiation |
| `provider-routing.ts` | Idem | Central routing |
| `orchestrator.ts` | createOpenRouter, streamText | Agent orchestration (OpenRouter only) |
| `agent-dispatch.ts` | streamText | Generic streaming |
| `heartbeat-service.ts` | generateText, tool, jsonSchema | Heartbeat execution |
| `wiki/maintainer.ts` | generateText | Wiki maintenance |
| `api/support/chat/route.ts` | createOpenRouter, streamText | Support endpoint |

**Observatie**: `createOpenAI/Anthropic/Google` direct imports zijn gelokaliseerd in 2 files (streaming.ts en provider-routing.ts). Dat is **goed** — niet versnipperd.

## Sweep 4: Model allowlists / registries

**Bronnen van beschikbare modellen**:

1. `app/src/lib/providers/registry.ts` — hardcoded `ProviderDefinition[]` met 14 providers, 58 modellen
2. `app/prisma/schema.prisma` — `User.aiModelAllowlist` (comma-separated string)
3. `ModelConfig` Prisma table — admin-configurable enable/disable per model
4. `AppSettings.openrouter_guardrails` — JSON met `modelAllowlistAdmin` + `modelAllowlistUser`

**Duplicaties**: een model kan in registry staan, in ModelConfig enabled zijn, maar niet in user's allowlist staan. Drie onafhankelijke lagen van check.

**Hardcoded in code maar configureerbaar via DB**:
- `api/admin/openrouter/models/route.ts:213-217` — `RECOMMENDED_IDS` set (hardcoded 3 modellen)
- `api/admin/openrouter/models/route.ts:253` — hardcoded default `'anthropic/claude-opus-4.6'`

Deze zijn "default values" die door smart sync in DB gezet worden. Niet echt lock-in.

## Sweep 5: Pricing / cost tables (3 bronnen)

Zie bottleneck #1 voor details. De drie bronnen:

1. `registry.ts` `ModelDefinition.cost` (per 1M tokens)
2. `heartbeat-service.ts:128-135` `COST_RATES` (per token)
3. `agents/[id]/execute/route.ts:132-143` `estimateAgentCost` (per token, identical aan #2)

Plus een **vierde** in de daemon:
4. `cocreatie-cli/server.js:93-149` `createPiAiModel` cost fields (per 1M tokens, hardcoded per model)

**Totaal: 4 pricing tables voor dezelfde modellen**.

## Sweep 6: Admin Chat daemon hardcodes

Alle hardcoded waarden in `cocreatie-cli/server.js`:

```javascript
// Lijn 110 - 145
case 'openai':
  model: {
    id: 'gpt-5.4',
    name: 'GPT-5.4',
    api: 'openai-codex-responses',
    baseUrl: 'https://chatgpt.com/backend-api',
    contextWindow: 128000,
    maxTokens: 16384,
    cost: { input: 0, output: 0, ... },
  }
// ...
```

Elke provider heeft **10+ hardcoded velden** in de pi-ai Model object constructor. Zie bottleneck #2.

## Sweep 7: pi-ai Codex OAuth mapping (~14 hits)

`lib/providers/pi-ai-adapter.ts:10-27`:

```typescript
const CODEX_DEFAULT_MODEL = "gpt-5.4"
const CODEX_MODEL_MAP: Record<string, string> = {
  "gpt-5.4": "gpt-5.4",
  "gpt-5.3-codex": "gpt-5.3-codex",
  "gpt-5.3-codex-spark": "gpt-5.3-codex-spark",
  "gpt-5.2-codex": "gpt-5.2-codex",
  "gpt-5.2": "gpt-5.2",
  "gpt-4o": CODEX_DEFAULT_MODEL,
  "gpt-4o-mini": CODEX_DEFAULT_MODEL,
  "gpt-4.1": CODEX_DEFAULT_MODEL,
  "gpt-4.1-mini": CODEX_DEFAULT_MODEL,
  "gpt-4.1-nano": CODEX_DEFAULT_MODEL,
  "o3": CODEX_DEFAULT_MODEL,
  "o3-mini": CODEX_DEFAULT_MODEL,
  "o4-mini": CODEX_DEFAULT_MODEL,
}
```

14 hardcoded mappings. Zie bottleneck #6.

## Sweep 8: Agent.model field usage

Waar `agent.model` wordt gebruikt:

- `api/agents/[id]/execute/route.ts:49, 63` — gebruikt direct bij execution
- `heartbeat-service.ts` — gebruikt bij heartbeat runs
- `agent-dispatch.ts` — gebruikt bij delegation
- `lib/wiki/maintainer.ts` — gebruikt in WikiMaintainer agent

**Default**: `"openai/gpt-4o"` uit schema. Zie bottleneck #7.

**User can change**: ja, via `/agents` UI of admin panel.

## Sweep 9: ChatSession.model field usage

Waar `session.model` wordt gebruikt:

- `api/chat/[id]/stream/route.ts` — waterfall: `body.model || session.model || defaultModel`
- Frontend model selector gebruikt en update deze

**Default**: `"openai/gpt-4o"` uit schema. Zie bottleneck #7.

## Sweep 10: Embeddings / RAG

**Bevinding**: COCREATORS gebruikt **geen embedding models**. Alle knowledge query gaat via BM25-inspired scoring:

- `lib/knowledge-query.ts:10-20` — scoring weights: keywords 4x, tags 3x, name 2x, abstract 1x, content 0.5x
- `api/support/chat/route.ts:112-128` — identiek BM25 scoring voor support docs
- `lib/page-index/` — PageIndex tree-based retrieval, ook zonder embeddings

**Impact**: **geen embedding vendor lock-in**. Dit is een van de sterke punten van COCREATORS's agnostic architecture — de knowledge/RAG laag is volledig provider-agnostisch omdat het geen externe embedding service gebruikt.

## Samengevatte lock-in score per categorie

| Categorie | Lock-in niveau | Notes |
|---|---|---|
| **Chat flow (web)** | MEDIUM | Schema defaults + waterfall |
| **Agent execution** | MEDIUM | Hardcoded pricing tables |
| **Admin Chat daemon** | HOOG | Volledige codebase gescheiden, 3 providers hardcoded |
| **Knowledge / RAG** | LOW | BM25 only, no embeddings |
| **Wiki Maintainer** | LOW | Generic generateText zonder provider coupling |
| **Pricing / cost tracking** | HOOG | 3-4 gedupliceerde tables |
| **Model allowlist** | MEDIUM | Meerdere lagen (role + user + modelConfig) |
| **OAuth flows** | MEDIUM | Hardcoded VALID_PROVIDERS |
| **Provider registry** | LOW | Declaratief + extensible |
| **Credential management** | LOW | Generiek, auth profiles werken voor elke provider |

## Prioritering voor opruiming

**Quick wins (laaghangend fruit)**:
1. Fix pricing dedup (#1) — grote impact, laag risico
2. Fix OAuth whitelist (#5) — 5 minuten werk
3. Fix schema defaults (#7) — 1 uur

**Medium effort**:
4. Fix apiType switch strategy pattern (#3)
5. Fix OpenAI special case (#4)

**Grote ingrepen**:
6. Daemon unificatie (#2)
7. Codex model map naar config (#6)

## Tools voor herhaalde sweeps

Je kunt deze sweep herhalen met:

```bash
# Model string hits
rg -n "openai/gpt|anthropic/claude|google/gemini|meta-llama|mistralai" app/src/ --type ts

# Provider string checks
rg -n "provider === '|provider: '" app/src/ --type ts

# Hardcoded in registry
rg "baseUrl:" app/src/lib/providers/registry.ts

# Duplicate cost tables  
rg "cost.*0\.0000" app/src/
```

Doe dit periodiek om regression te voorkomen.

## Cross-references

- Bottleneck details met file:line: `bottlenecks.md`
- Structurele issues: `breuklijnen.md`
- Waarom dit gebeurt + target state: `../11-vision/`
