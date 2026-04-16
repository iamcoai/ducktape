# Top 7 Bottlenecks

De concrete code-level gaps geïdentificeerd in de audit van 9 april 2026. Gerangschikt op **impact × risk × effort** (hoogste impact / lowest risk eerst).

## #1 — Pricing table 3x gedupliceerd (HOOG risico)

**Probleem**: drie verschillende pricing tables voor dezelfde modellen in verschillende files.

**Bewijs**:
1. `app/src/lib/heartbeat-service.ts:128-135` — `COST_RATES` const
2. `app/src/app/api/agents/[id]/execute/route.ts:132-143` — `estimateAgentCost` functie met identieke table
3. `app/src/lib/providers/registry.ts` — `cost` objects op elke `ModelDefinition`

Alle drie bevatten dezelfde modellen met dezelfde rates, maar in verschillende formaten:
- registry.ts: per 1M tokens (bv. `input: 15`)
- heartbeat + execute: per token (bv. `0.000005`)

**Impact**:
- Als OpenRouter/Anthropic een prijs verhoogt, moet een developer **3 plekken** updaten
- Als dit niet gebeurt: UsageLog.cost is incorrect → budget tracking is incorrect → users worden verkeerd geblokkeerd door guardrails
- Nieuwe modellen vallen terug op default `0.000003` (Claude Sonnet rate), **waarschijnlijk incorrect** voor veel modellen
- **Dit is de enige bottleneck die direct geld kost** bij foute berekening

**Fix**:
Centraliseer in `app/src/lib/cost-registry.ts`:
```typescript
import { getModelDefinition, parseModelId } from './providers/registry'

export function calculateCost(
  modelId: string,
  tokens: { input: number; output: number }
): number {
  const { providerId, modelName } = parseModelId(modelId)
  const model = getModelDefinition(providerId, modelName)
  
  if (!model?.cost) {
    console.warn(`[cost] Unknown model: ${modelId}`)
    return (tokens.input + tokens.output) * 0.000003  // Fallback
  }
  
  // registry.ts cost is per 1M tokens
  return (
    tokens.input * (model.cost.input / 1_000_000) +
    tokens.output * (model.cost.output / 1_000_000)
  )
}
```

Dan:
- `heartbeat-service.ts`: `const cost = calculateCost(agent.model, { input: inputTokens, output: outputTokens })`
- `execute/route.ts`: idem
- Elke nieuwe plek: hergebruik deze helper

**Effort**: ~2 uur. Laag risico (pure extract). Hoogste ROI.

## #2 — Admin Chat daemon volledig gescheiden implementatie (HOOG architectuur impact)

**Probleem**: `cocreatie-cli/server.js` (813 regels) deelt **geen enkele code** met `app/src/lib/providers/*`. Het heeft:
- Eigen AES-256-GCM decrypt (`server.js:38-51`) — duplicaat van `lib/encryption.ts`
- Eigen provider switch met **3 hardcoded providers** (`server.js:93-163`)
- Eigen credential lookup via `execSync('sqlite3 -json ...')` — bypast Prisma
- Eigen system prompt structure
- Geen guardrails check
- Geen UsageLog schrijving

**Impact**:
- Elke provider update moet **2 codebases** synced houden (web + daemon)
- Admin chat usage is **onzichtbaar** voor budget tracking
- Daemon faalt bij OAuth token expiry (geen refresh logic)
- Daemon heeft geen cooldowns (rate limited credential wordt niet gepauseerd)
- Nieuwe providers (DeepSeek, Mistral, etc.) zijn **niet beschikbaar** in admin chat
- Daemon werkt alleen met SQLite — in Docker Postgres fallen env vars terug
- Twee encryption fallback secrets die verschillen → potentieel latente bug

**Fix** (grote ingreep):
- **Optie A**: Verhuis daemon functionaliteit naar Next.js API routes. Nieuwe `/api/admin/chat/stream/route.ts` die pi-ai tool loop doet maar wel via `getModelForUser()` en Prisma. Delete `cocreatie-cli/server.js`.
- **Optie B**: Shared library via npm workspace. `packages/ai-stack/` met provider logic. Beide `app/` en `cocreatie-cli/` consumen dit.
- **Optie C**: Daemon wordt dunne proxy die HTTP calls naar de web app doet voor AI logic.

**Effort**: meerdere dagen (Optie A) tot weken (Optie B). Hoog risico bij refactor want admin chat wordt dagelijks gebruikt.

## #3 — API type switch hardcoded

**Probleem**: `provider-routing.ts:66-79` en `streaming.ts:38-54` hebben switch statements op `provider.apiType` met slechts 4 cases:
```typescript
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

**Impact**:
- Nieuwe API type (bv. Cohere native, Replicate) = code change in **beide** files
- Geen plugin mechanism voor nieuwe factories
- `default: continue` swallow't onbekende types zonder warning
- Gedupliceerde switch logic (DRY violation)

**Fix**:
Strategy pattern met factory registry:
```typescript
// lib/providers/factories.ts
type ModelFactory = (credential: DecryptedCredential, modelName: string) => AnyLanguageModel

const factories: Record<string, ModelFactory> = {
  'openai-completions': (c, m) => createOpenAI({ apiKey: c.apiKey, baseURL: c.baseUrl })(m),
  'openai-responses': (c, m) => createOpenAI({ apiKey: c.apiKey, baseURL: c.baseUrl })(m),
  'anthropic-messages': (c, m) => createAnthropic({ apiKey: c.apiKey, baseURL: c.baseUrl })(m),
  'google-generative-ai': (c, m) => createGoogleGenerativeAI({ apiKey: c.apiKey })(m),
}

export function registerFactory(apiType: string, factory: ModelFactory) {
  factories[apiType] = factory
}

export function createAISDKModel(apiType: string, credential, modelName) {
  const factory = factories[apiType]
  if (!factory) throw new Error(`No factory for apiType: ${apiType}`)
  return factory(credential, modelName)
}
```

Gebruikt door zowel `provider-routing.ts` als `streaming.ts`. Nieuwe providers registreren hun factory via `registerFactory()`.

**Effort**: ~4-6 uur. Medium risico (moet testen dat bestaande providers nog werken).

## #4 — OpenAI dual-auth hardcoded special case

**Probleem**: `provider-routing.ts:62-64`:
```typescript
if (providerId === 'openai' && credential.authType === 'api_key' && !customBaseUrl) {
  effectiveBaseUrl = 'https://api.openai.com/v1'
}
```

Hardcoded if-else voor één specifieke provider-auth combinatie. Wordt toegevoegd als een scaled-out if-else per provider met dual-auth.

**Impact**:
- Niet schaalbaar — elke nieuwe provider met dual auth (bv. Anthropic met beide API key + subscription token) vereist een vergelijkbare hardcoded case
- Vervuilt de core routing logic
- Vormt een code smell die aangeeft dat de abstractie niet compleet is

**Fix**:
Verhuis baseUrl resolution naar `ProviderDefinition`:
```typescript
// In registry.ts
{
  id: "openai",
  baseUrlByAuthType: {
    oauth: "https://chatgpt.com/backend-api",
    api_key: "https://api.openai.com/v1",
  },
  // ...
}

// In provider-routing.ts
const baseUrl = customBaseUrl 
  || provider.baseUrlByAuthType?.[credential.authType]
  || provider.baseUrl
```

Per-authType baseUrl wordt een first-class concept in de provider definition. Geen hardcoded if voor specifieke providers meer.

**Effort**: ~1-2 uur. Laag risico.

## #5 — OAuth provider whitelist hardcoded

**Probleem**: `api/auth/provider/[provider]/authorize/route.ts:11`:
```typescript
const VALID_PROVIDERS = ['openai', 'google']
```

Een **hardcoded array** die bepaalt welke providers OAuth kunnen doen. Terwijl `PROVIDER_CONFIGS` in registry al een `oauthConfig` property heeft die declaratief zegt welke providers OAuth support.

**Impact**:
- Anthropic OAuth toevoegen = code change
- Inconsistent: provider declareert oauthConfig maar mag niet authorize'n
- Nieuwe providers met OAuth worden stilzwijgend geskipt

**Fix**:
```typescript
import { getAllProviders } from '@/lib/providers/registry'

const VALID_PROVIDERS = getAllProviders()
  .filter(p => p.oauthConfig)
  .map(p => p.id)
```

Eén regel. Zelf-updatend.

**Effort**: ~5 minuten. Risicoloos.

## #6 — pi-ai Codex adapter hardcoded model map

**Probleem**: `lib/providers/pi-ai-adapter.ts:10-27`:
```typescript
const CODEX_DEFAULT_MODEL = "gpt-5.4"
const CODEX_MODEL_MAP: Record<string, string> = {
  "gpt-5.4": "gpt-5.4",
  "gpt-5.3-codex": "gpt-5.3-codex",
  // ...
  "gpt-4o": CODEX_DEFAULT_MODEL,     // ← silent substitution
  "gpt-4o-mini": CODEX_DEFAULT_MODEL,
  // ...
}
```

User selecteert `gpt-4o`, krijgt stilzwijgend `gpt-5.4`. Geen UI indicatie.

**Impact**:
- **User verwarring**: "waarom zie ik andere output dan verwacht?"
- Pricing tracking onnauwkeurig (cost van gpt-5.4 ≠ cost van gpt-4o)
- Nieuwe Codex modellen vereisen code push om te mappen
- CODEX_MODEL_MAP kan out-of-sync raken met OpenAI's backend-api accepteerde lijst

**Fix**:
- Lees map uit config (DB/file) i.p.v. hardcoded
- OF: runtime discovery via `chatgpt.com/backend-api/models` endpoint
- UI tooltip tonen: "gpt-4o wordt via OAuth gerouteerd als gpt-5.4"

**Effort**: 2-4 uur voor config move, 1 dag voor runtime discovery.

## #7 — Schema defaults op OpenAI

**Probleem**: `prisma/schema.prisma`:
- `ChatSession.model @default("openai/gpt-4o")` (regel ~113)
- `Agent.model @default("openai/gpt-4o")` (regel ~159)

Elke nieuwe chat sessie en elke nieuwe agent start met `openai/gpt-4o` als model, ongeacht of de user een OpenAI credential heeft.

**Impact**:
- In Anthropic-only workspace: elke eerste chat sessie faalt met 403 totdat user manueel wisselt
- Nieuwe agents via seed script krijgen altijd OpenAI
- Onboarding flow moet hiervoor compenseren

**Fix**:
- **Simpele optie**: verwijder schema default, zet via application code bij create:
  ```typescript
  await prisma.chatSession.create({
    data: {
      // ... andere velden
      model: await resolveDefaultModelForUser(userId),
    }
  })
  ```
- **Dynamic default**: `resolveDefaultModelForUser(userId)` bekijkt user's eerste verbonden provider en kiest een passend default model

**Effort**: 1-2 uur. Low risk maar vereist migration (schema change).

## Aanvullende bottlenecks (niet in top 7)

### Support chat hardcoded op Google
`api/support/chat/route.ts:17`: `const SUPPORT_MODEL = 'google/gemini-2.0-flash-001'`. Support chat faalt als Google down is.

**Fix**: maak configureerbaar via AppSettings.

### Geen billing differentiatie cooldowns
`auth-profiles.ts:96`: alle errors krijgen 1s-60s backoff. OpenClaw onderscheidt billing (5u-24u).

**Fix**: detect billing errors en zet `disabledUntil` langer.

### Daemon shell-exec SQL injection
`server.js:228-231`: `input.query.replace(/"/g, '\\"')` is onvoldoende escape.

**Fix**: gebruik Prisma client of proper SQL parser.

### Model ID prefix convention fragiel
`provider-config.ts:97-99`: assumeert `openai/`, `anthropic/`, `google/` prefix. OpenRouter IDs vallen buiten deze check.

**Fix**: gebruik provider registry voor lookup i.p.v. prefix match.

### Geen cross-model fallback chain
COCREATORS heeft alleen intra-provider credential rotation, geen `primary → fallback1 → fallback2` model chain.

**Fix**: `streamWithRetry` heeft dit al, maar wordt niet veel actief gebruikt. Grootschalige adoption in plaats van `getModelForUser` + inline `streamText`.

## Prioritering

**Week 1 (laaghangend fruit)**:
1. #1 Pricing dedup (~2u, hoogste ROI)
2. #5 OAuth whitelist dynamic (~5m)
3. #7 Schema defaults (~1u)
4. Support chat configureerbaar (~1u)

**Sprint 1 (middelgrote refactors)**:
5. #4 OpenAI dual-auth special case (~2u)
6. #3 API type switch naar strategy pattern (~6u)
7. #6 Codex model map naar config (~4u)

**Sprint 2+ (grote ingrepen)**:
8. #2 Daemon-web unificatie — dit is een multi-dag ingreep

## Cross-references

- Volledige audit score: `ai-agnostic-score.md`
- Hardcoded sweep details: `hardcoded-sweep.md`
- Structurele breuklijnen: `breuklijnen.md`
- Target state: `../11-vision/target-architecture.md`
