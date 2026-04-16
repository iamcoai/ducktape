# Model Management

Hoe COCREATORS model catalogi, model defaults, pricing, en access control (guardrails) beheert. Dit gebeurt op meerdere plekken verdeeld over code, DB en runtime fetches.

## Bronnen van modellen

COCREATORS heeft **drie bronnen** voor "welke modellen bestaan":

```
┌─────────────────────────────────────────────────┐
│   1. registry.ts (hardcoded in code)            │
│                                                  │
│   13 providers × ~58 modellen                   │
│   Per model: id, name, contextWindow, cost      │
│   Wordt geladen bij import, geen TTL            │
│                                                  │
│   Voordeel: always available                    │
│   Nadeel: updates vereisen code push            │
└─────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────┐
│   2. ModelConfig (Prisma DB)                    │
│                                                  │
│   Per model: enabled, isDefault, displayName,   │
│              maxTokensLimit, temperatureDefault │
│                                                  │
│   Admin kan via /admin/ai-provider tab          │
│   modellen enablen/disabelen                    │
│                                                  │
│   Voordeel: admin-configurable                  │
│   Nadeel: veld namespace is enabled/disabled    │
│           alleen, geen model metadata           │
└─────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────┐
│   3. Runtime discovery via /v1/models API       │
│                                                  │
│   Alleen voor OpenRouter                        │
│   /api/admin/openrouter/models/route.ts:51      │
│   5-minuten TTL cache in memory                 │
│                                                  │
│   Fetcht live van openrouter.ai/api/v1/models   │
│   Met OpenRouter API key uit AppSettings        │
│                                                  │
│   Voordeel: altijd up-to-date                   │
│   Nadeel: alleen 1 provider                     │
└─────────────────────────────────────────────────┘
```

## Files in deze laag

| File | Regels | Verantwoordelijkheid | Document |
|---|---|---|---|
| `lib/providers/registry.ts` | 579 | Static catalog (hardcoded) | `../01-provider-layer/registry.md` |
| `prisma/schema.prisma:492-502` | 11 | `ModelConfig` tabel | `model-config.md` |
| `lib/openrouter-config.ts` | 177 | getOpenRouterApiKey, getDefaultModel, getEnabledModels, getRoutingConfig, checkGuardrails | `guardrails.md` + `runtime-discovery.md` |
| `api/admin/openrouter/models/route.ts` | 278 | Runtime fetch + curated sync | `runtime-discovery.md` |
| `api/admin/openrouter/models/config/route.ts` | 80 | Per-model config update | `model-config.md` |
| `lib/heartbeat-service.ts:128-135` | 8 | Pricing table 1 (heartbeat) | `pricing.md` |
| `api/agents/[id]/execute/route.ts:133-140` | 8 | Pricing table 2 (agent execute) | `pricing.md` |
| `lib/providers/registry.ts` (cost objects) | various | Pricing table 3 (registry) | `pricing.md` |

## Subdocs

| Document | Inhoud |
|---|---|
| `model-config.md` | ModelConfig Prisma schema + admin UI interactie |
| `runtime-discovery.md` | OpenRouter /v1/models fetcher + TTL cache |
| `pricing.md` | De 3 gedupliceerde pricing tables, hoe ze uit sync lopen |
| `defaults.md` | Hardcoded model defaults in `ChatSession.model` en `Agent.model` |
| `guardrails.md` | `checkGuardrails()` flow: allowlist + budget + daily limit |

## Hoe een model door COCREATORS stroomt

### Scenario 1: admin bekijkt beschikbare modellen

```
Admin opent /admin → AI Provider tab → Models sectie
  ↓
Browser fetcht /api/admin/openrouter/models
  ↓
Route checkt in-memory cache (5-min TTL)
  ├─ Cache hit → gebruik gecachte data
  └─ Cache miss → fetch https://openrouter.ai/api/v1/models met API key
        ↓
        Merge met ModelConfig DB rows (per model: enabled, displayName, etc.)
        Merge met labels (premium/open-source, recommended)
        Filter (alleen recent, alleen premium tenzij enabled/recommended)
        Sort (recommended > default > enabled > premium > lab-priority > alphabetical)
        Return
  ↓
UI toont gesorteerde lijst met checkboxes voor enable/disable
```

### Scenario 2: user wisselt model in chat

```
User klikt model dropdown in /chat
  ↓
Frontend fetcht /api/models
  ↓
Route returnt enabled modellen uit ModelConfig tabel
  ↓
UI toont gegroepeerd per provider met provider dots (ModelSelector component)
  ↓
User kiest "anthropic/claude-opus-4.6"
  ↓
Zustand store updated + next POST naar /api/chat/[id]/stream bevat model in body
  ↓
Route: getModelForUser(userId, "anthropic/claude-opus-4.6")
  ↓
provider-routing.ts splits, routeert, streamt
```

### Scenario 3: nieuw model beschikbaar bij Anthropic

```
Anthropic released claude-opus-4.7
  ↓
❌ COCREATORS weet dit NIET automatisch
  ↓
Een developer moet registry.ts openen, ANTHROPIC_MODELS array updaten,
  code push doen, deploy...
  ↓
Pas dan verschijnt het model in de /admin Models sectie
```

**Vergelijk met Scenario 2 voor OpenRouter**: dezelfde nieuwe Anthropic model verschijnt **automatisch** in de OpenRouter lijst zodra OpenRouter het proxyt, want die gebruikt runtime discovery.

**Gap**: dit is de reden voor audit bottleneck #8: geen runtime discovery voor directe providers.

## User-level model allowlist

Naast de globale model catalogs heeft elke User een eigen allowlist:

```prisma
// Uit app/prisma/schema.prisma User model
model User {
  ...
  aiEnabled          Boolean  @default(true)      // Globale AI toegang
  aiModelAllowlist   String   @default("")        // Comma-separated model IDs, lege string = alles
  aiBudgetOverride   Float?                       // Per-user budget override
  ...
}
```

Gecheckt door `checkGuardrails()` (zie `guardrails.md`). Een user kan dus effectief alleen een subset van de beschikbare modellen gebruiken, terwijl ze technisch allemaal in de registry staan.

## Model vs ModelConfig vs AiModelAllowlist

| Level | Wie beheert | Welke info | Scope |
|---|---|---|---|
| `registry.ts` `ModelDefinition` | developer | id, name, contextWindow, cost, reasoning, input types | Globaal, hardcoded |
| `ModelConfig` (Prisma) | admin via UI | enabled, isDefault, displayName, maxTokensLimit, temperatureDefault | Per model globaal |
| `AppSettings["openrouter_guardrails"]` | admin via UI | modelAllowlistAdmin, modelAllowlistUser, budgets, limits | Per role globaal |
| `User.aiModelAllowlist` | admin via UI | comma-separated allowed model IDs | Per individuele user |

**Bij een call**, worden al deze lagen gecontroleerd via `checkGuardrails()`:
1. User enabled?
2. Role allowlist includes model?
3. User personal allowlist includes model?
4. Global monthly budget not exceeded?
5. User monthly budget not exceeded?
6. User daily request limit not exceeded?

Als een van deze 6 faalt: 403 Forbidden.

## AppSettings keys relevant voor models

Uit de code reads op `AppSettings`:

| Key | Type | Wie schrijft | Wie leest | Doel |
|---|---|---|---|---|
| `openrouter_api_key` | encrypted string | Admin via UI | `getOpenRouterApiKey()` | OpenRouter API key |
| `openrouter_default_model` | plain string | Smart sync + Admin UI | `getDefaultModel()` | Default model voor chat |
| `openrouter_routing_config` | JSON string | Admin UI | `getRoutingConfig()` | OpenRouter provider/ignore/max_price params |
| `openrouter_guardrails` | JSON string | Admin UI | `checkGuardrails()` | Allowlists + budgets + limits |

Alles leeft in de `AppSettings` single-key table:
```prisma
model AppSettings {
  id    String @id @default(cuid())
  key   String @unique
  value String
}
```

Geen type safety op values — ze zijn allemaal strings die door de callers geparsed worden.

## Verschil: model in chat vs model in agent execute

**Chat**: user kiest per chat via de model selector. Storage: `ChatSession.model` default `"openai/gpt-4o"`, kan per message overschreven in body.

**Agent**: model is vast per agent, gekozen bij agent creation. Storage: `Agent.model` default `"openai/gpt-4o"`. Wisselen vereist agent edit.

Beide default naar `openai/gpt-4o` in de Prisma schema. Dit is bottleneck #7 in de audit: schema-level hardcoded defaults die niet via env var of config override-baar zijn.

## Cross-references

- Provider registry: `../01-provider-layer/registry.md`
- Model config schema: `model-config.md`
- Runtime discovery: `runtime-discovery.md`
- Pricing problem: `pricing.md`
- Default hardcodes: `defaults.md`
- Guardrails flow: `guardrails.md`
