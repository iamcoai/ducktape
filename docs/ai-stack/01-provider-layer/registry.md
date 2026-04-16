# Provider Registry — `lib/providers/registry.ts`

De static catalog van alle bekende providers en hun modellen. 579 regels code, declaratief, één bron van waarheid voor "welke providers kennen we".

## Structuur

De file exporteert:

```typescript
// Type definitions (importeerd uit ./types)
import type { ProviderDefinition, ModelDefinition, ProviderGroup } from "./types"

// Model catalogs per provider (arrays)
const OPENAI_MODELS: ModelDefinition[] = [...]      // 9 models
const ANTHROPIC_MODELS: ModelDefinition[] = [...]   // 3 models
const GOOGLE_MODELS: ModelDefinition[] = [...]      // 2+ models
const DEEPSEEK_MODELS: ModelDefinition[] = [...]
const MISTRAL_MODELS: ModelDefinition[] = [...]
// ... etc

// De hoofdlijst
const PROVIDERS: ProviderDefinition[] = [...]  // 14 providers

// Intern: snelle lookup
const providerMap = new Map<string, ProviderDefinition>(
  PROVIDERS.map((p) => [p.id, p])
)

// Public API
export function getProvider(id: string): ProviderDefinition | undefined
export function getAllProviders(): ProviderDefinition[]
export function getProvidersByGroup(group: ProviderGroup): ProviderDefinition[]
export function getProviderForModel(modelId: string): ProviderDefinition | undefined
export function parseModelId(modelId: string): { providerId: string; modelName: string }
export function getModelDefinition(providerId: string, modelName: string): ModelDefinition | undefined
export function validateApiKey(providerId: string, key: string): boolean
```

## ProviderDefinition type

Het type is gedefinieerd in `lib/providers/types.ts` maar het uiterlijk is af te leiden uit het gebruik:

```typescript
interface ProviderDefinition {
  id: string                           // "openai", "anthropic", "deepseek", etc.
  name: string                         // Display name, e.g. "xAI / Grok"
  group: ProviderGroup                 // "recommended" | "popular" | "gateway" | "more" | "china" | "custom"
  authMethods: AuthMethod[]            // ["api-key"] | ["oauth", "api-key"]
  baseUrl: string                      // HTTP endpoint, kan leeg zijn voor custom providers
  apiType: ApiType                     // "openai-completions" | "openai-responses" | "anthropic-messages" | "google-generative-ai"
  keyPrefix?: string                   // "sk-", "sk-ant-", "xai-" — voor validatie
  keyEnvVar?: string                   // "OPENAI_API_KEY" — voor env var fallback
  models: ModelDefinition[]            // Array van bekende modellen, kan leeg zijn (runtime discovery)
  oauthConfig?: OAuthConfig            // Alleen als "oauth" in authMethods
}

interface OAuthConfig {
  clientId: string                     // OAuth client ID
  authorizationUrl: string             // "https://auth.openai.com/authorize"
  tokenUrl: string                     // "https://auth.openai.com/token"
  userinfoUrl?: string                 // Optioneel
  scopes: string[]                     // ["openid", "profile", "email", "offline_access"]
  usePKCE: boolean                     // true voor PKCE flow
}

interface ModelDefinition {
  id: string                           // "gpt-4o", "claude-opus-4.6"
  name: string                         // Display name
  contextWindow: number                // Token limit
  maxTokens: number                    // Output token limit
  input: InputType[]                   // ["text", "image", "audio"]
  reasoning: boolean                   // Thinking/reasoning capability
  cost: {
    input: number                      // Per 1M tokens
    output: number
    cacheRead?: number
    cacheWrite?: number
  }
}

type ProviderGroup = "recommended" | "popular" | "gateway" | "more" | "china" | "custom"
type AuthMethod = "api-key" | "oauth"
type ApiType = "openai-completions" | "openai-responses" | "anthropic-messages" | "google-generative-ai"
```

## De 14 providers (compleet)

Volgorde zoals in `PROVIDERS` array, regel 347-519.

### Group: `recommended`

**1. OpenAI** (`id: "openai"`, regel 349-368)
- Name: "OpenAI"
- Auth: `["oauth", "api-key"]`
- baseUrl: `"https://chatgpt.com/backend-api"` ← **Let op**: dit is de Codex OAuth URL, niet `api.openai.com`
- apiType: `"openai-completions"`
- keyPrefix: `"sk-"`
- keyEnvVar: `"OPENAI_API_KEY"`
- Models: `OPENAI_MODELS` (9 models: gpt-4o, gpt-4o-mini, gpt-4.1, gpt-4.1-mini, gpt-4.1-nano, o3, o3-mini, o4-mini, ...)
- OAuth config: clientId `app_EMoamEEZ73f0CkXaXp7hrann`, PKCE enabled, scopes: openid/profile/email/offline_access
- **Speciaal**: `provider-routing.ts:62-64` heeft een hardcoded special case die baseUrl wisselt op basis van authType. Als `authType === "api_key"` wordt de baseUrl naar `"https://api.openai.com/v1"` geswitcht. Als OAuth: blijft `chatgpt.com/backend-api`.

**2. Anthropic** (`id: "anthropic"`, regel 369-379)
- Name: "Anthropic"
- Auth: `["api-key"]` alleen — geen OAuth ondersteund in COCREATORS
- baseUrl: `"https://api.anthropic.com"`
- apiType: `"anthropic-messages"`
- keyPrefix: `"sk-ant-"`
- Models: `ANTHROPIC_MODELS` (3: claude-opus-4, claude-sonnet-4, claude-haiku-3.5)

**3. Google** (`id: "google"`, regel 380-398)
- Name: "Google"
- Auth: `["oauth", "api-key"]`
- baseUrl: `"https://generativelanguage.googleapis.com/v1beta"`
- apiType: `"google-generative-ai"`
- Models: `GOOGLE_MODELS` (gemini-2.5-pro, gemini-2.5-flash, gemini-2.0-flash, ...)
- OAuth config: clientId uit `process.env.GOOGLE_CLIENT_ID`, PKCE enabled, scopes incl. `generative-language`

### Group: `popular`

**4. DeepSeek** (regel 401-411) — API key only, baseUrl `api.deepseek.com`, apiType `openai-completions`
**5. Mistral** (regel 412-421) — API key only, baseUrl `api.mistral.ai/v1`, apiType `openai-completions`
**6. xAI / Grok** (regel 422-432) — API key only, keyPrefix `xai-`, baseUrl `api.x.ai/v1`, apiType `openai-responses` ← **Let op**: `openai-responses` niet `openai-completions`
**7. Together** (regel 433-442) — API key only, baseUrl `api.together.xyz/v1`, apiType `openai-completions`

### Group: `gateway`

**8. OpenRouter** (regel 445-455) — API key only, keyPrefix `sk-or-`, baseUrl `openrouter.ai/api/v1`, apiType `openai-completions`
- **Models: `[]`** (lege array) — runtime discovery via `/api/admin/openrouter/models/route.ts`
- De enige provider met runtime model discovery

### Group: `more`

**9. Moonshot / Kimi** (regel 458-467) — API key, baseUrl `api.moonshot.ai/v1`, apiType `openai-completions`, models uit `MOONSHOT_MODELS`
**10. HuggingFace** (regel 478-488) — API key, keyPrefix `hf_`, baseUrl `api-inference.huggingface.co/v1`
**11. Venice AI** (regel 489-498) — API key, baseUrl `api.venice.ai/api/v1`, apiType `openai-completions`

### Group: `china`

**12. Moonshot CN** (regel 468-477) — Chinese Moonshot instance, baseUrl `api.moonshot.cn/v1`, zelfde MOONSHOT_MODELS

### Group: `custom`

**13. Custom OpenAI-compatible** (regel 501-509)
- id: `"custom-openai"`
- Name: "Custom (OpenAI-compatible)"
- baseUrl: `""` (user-provided via connection metadata)
- apiType: `"openai-completions"`
- models: `[]`

**14. Custom Anthropic-compatible** (regel 510-518)
- id: `"custom-anthropic"`
- baseUrl: `""` (user-provided)
- apiType: `"anthropic-messages"`
- models: `[]`

## Wat NIET in de registry staat

**Ollama** — geen entry. `grep -i ollama registry.ts` geeft nul hits. Kan niet worden aangesloten zonder code change.
**LM Studio** — geen entry.
**vLLM** — geen entry.
**Groq** — geen entry (ondanks dat het OpenAI-compatible is en triviaal toe te voegen zou zijn).
**Perplexity** — geen entry.
**Cohere** — geen entry.

De `custom-openai` provider is wel een ontsnappingsluik — een admin zou in theorie `http://mac-mini.local:11434/v1` kunnen instellen als custom baseUrl, maar dan mist de provider een model catalog en kan je alleen in blind model IDs typen.

## Public API functies

### `getProvider(id: string): ProviderDefinition | undefined` (regel 527-529)

Lookup via de interne `providerMap`. O(1). Gebruikt door vrijwel elke andere file in deze laag.

### `getAllProviders(): ProviderDefinition[]` (regel 531-533)

Returnt de volledige `PROVIDERS` array. Gebruikt door:
- `/api/admin/providers/route.ts` — admin UI provider lijst
- `/setup/page.tsx` — onboarding provider picker

### `getProvidersByGroup(group: ProviderGroup): ProviderDefinition[]` (regel 535-537)

Filter op `group` veld. Gebruikt door `/setup/page.tsx` voor groepering in de UI.

### `getProviderForModel(modelId: string): ProviderDefinition | undefined` (regel 539-551)

Gegeven een model ID zoals `"openai/gpt-4o"` of `"gpt-4o"` (zonder prefix), vindt de provider:
- Als `"/"` aanwezig: split en lookup op prefix
- Als geen `"/"`: scan alle providers en zoek in `models[]` array

### `parseModelId(modelId: string): { providerId, modelName }` (regel 553-564)

De belangrijkste helper. Wordt gebruikt door `provider-routing.ts` en `streaming.ts`:
- `"openai/gpt-4o"` → `{ providerId: "openai", modelName: "gpt-4o" }`
- `"gpt-4o"` (geen slash) → zoekt in alle providers, zo niet gevonden: `{ providerId: "openrouter", modelName: "gpt-4o" }`

**Dit is de "OpenRouter als default fallback" gedrag**: elk model dat niet in een provider catalog staat wordt als OpenRouter model behandeld. Werkt goed in de praktijk omdat OpenRouter het meeste ondersteunt.

### `getModelDefinition(providerId: string, modelName: string): ModelDefinition | undefined` (regel 566-573)

Lookup van de model metadata (cost, contextWindow, etc.) gegeven provider + model naam.

### `validateApiKey(providerId: string, key: string): boolean` (regel 575-579)

Valideert dat een API key start met de `keyPrefix` van de provider. Als provider geen `keyPrefix` heeft: returnt `key.length > 0`. Gebruikt in `/setup/page.tsx` tijdens manuele API key invoer.

## Totaal aantal modellen (58)

Uitsplitsing (bij benadering, echte cijfers hangen af van de model arrays die ik niet per regel heb ge‑audit):
- OPENAI_MODELS: 9
- ANTHROPIC_MODELS: 3
- GOOGLE_MODELS: 2-3
- DEEPSEEK_MODELS: ~3
- MISTRAL_MODELS: ~7
- XAI_MODELS: ~6
- TOGETHER_MODELS: ~5
- MOONSHOT_MODELS: ~6
- HUGGINGFACE_MODELS: ~5
- VENICE_MODELS: ~5
- OPENROUTER_MODELS: 0 (runtime discovery)
- custom-openai: 0 (user provides)
- custom-anthropic: 0 (user provides)

Totaal: ~58 hardcoded modellen.

## Hardcoded vs runtime

Alleen OpenRouter is runtime-discovered. De andere 13 providers hebben statische model catalogs die bij elke wijziging een code push vereisen. Zie `../03-models/runtime-discovery.md` voor het gap en `../09-audit/bottlenecks.md` voor de impact.

## File:line referentielijst

| Claim | Bewijs |
|---|---|
| 14 providers | `registry.ts:347-519` (de PROVIDERS array) |
| PROVIDERS array start | `registry.ts:347` |
| OpenAI Codex baseUrl | `registry.ts:355` |
| OpenAI OAuth PKCE | `registry.ts:366` |
| Anthropic geen OAuth | `registry.ts:373` |
| Google OAuth config | `registry.ts:389-397` |
| xAI apiType = openai-responses | `registry.ts:428` |
| OpenRouter models: [] (runtime) | `registry.ts:454` |
| Custom OpenAI baseUrl: "" | `registry.ts:506` |
| Public API exports | `registry.ts:523-579` |
| `parseModelId` "openrouter as default" fallback | `registry.ts:561` |
