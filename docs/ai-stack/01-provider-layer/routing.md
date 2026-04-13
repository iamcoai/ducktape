# Provider Routing — `lib/provider-routing.ts`

109 regels code. Een dunne laag die een model ID omzet in een werkende Vercel AI SDK model instantie, met credential rotation en OpenRouter fallback.

## File overzicht

```typescript
// app/src/lib/provider-routing.ts (109 regels)

import { createOpenAI } from '@ai-sdk/openai'
import { createAnthropic } from '@ai-sdk/anthropic'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { createOpenRouter } from '@openrouter/ai-sdk-provider'
import { getProvider, parseModelId } from './providers/registry'
import {
  resolveProviderCredentialOrder,
  getDecryptedCredential,
} from './providers/auth-profiles'
import { getOpenRouterApiKey } from '@/lib/openrouter-config'

type AnyLanguageModel = any

interface RouteResult {
  model: AnyLanguageModel
  isDirect: boolean
  provider?: string
  credentialId?: string
}

export async function getModelForUser(
  userId: string,
  modelId: string
): Promise<RouteResult>

// Re-export van streaming
export { streamWithRetry } from './providers/streaming'
```

## `getModelForUser(userId, modelId)` — de hoofdfunctie

Signature: `async (userId: string, modelId: string) => Promise<RouteResult>` (regel 29-32)

### Stap 1: Parse model ID (regel 33)

```typescript
const { providerId, modelName } = parseModelId(modelId)
```

Uit `registry.ts:553`. Split `"anthropic/claude-opus-4.6"` naar `{ providerId: "anthropic", modelName: "claude-opus-4.6" }`.

Als er geen `/` in de modelId zit: valt terug op `"openrouter"` als providerId (zie `registry.md`).

### Stap 2: Resolve credential order (regel 36)

```typescript
const credentials = await resolveProviderCredentialOrder(userId, providerId)
```

Uit `auth-profiles.ts:31`. Returnt een gesorteerde array van `ProviderConnection` rijen voor deze user + provider combinatie:
1. Clear expired cooldowns eerst
2. Fetch alle active connections
3. Partition in eligible + in-cooldown
4. Sort eligible: OAuth > token > api_key, dan oudste `lastUsed` eerst
5. Append in-cooldown gesorteerd op soonest expiry

Resultaat is `[eligible..., inCooldown...]`.

### Stap 3: Loop door credentials (regel 38-91)

```typescript
for (const credential of credentials) {
  const decrypted = await getDecryptedCredential(credential.id)
  if (!decrypted) continue
  
  const provider = getProvider(providerId)
  if (!provider) continue
  
  // Parse custom baseUrl uit metadata
  let customBaseUrl: string | undefined
  if (credential.metadata) {
    try {
      const meta = JSON.parse(credential.metadata)
      if (meta.baseUrl) customBaseUrl = meta.baseUrl
    } catch { /* ignore */ }
  }
  
  const baseUrl = customBaseUrl || provider.baseUrl
  
  try {
    let model: AnyLanguageModel
    
    // OpenAI speciale case
    let effectiveBaseUrl = baseUrl
    if (providerId === 'openai' && credential.authType === 'api_key' && !customBaseUrl) {
      effectiveBaseUrl = 'https://api.openai.com/v1'
    }
    
    switch (provider.apiType) {
      case 'openai-completions':
      case 'openai-responses':
        model = createOpenAI({ apiKey: decrypted.apiKey, baseURL: effectiveBaseUrl })(modelName)
        break
      case 'anthropic-messages':
        model = createAnthropic({ apiKey: decrypted.apiKey, baseURL: effectiveBaseUrl })(modelName)
        break
      case 'google-generative-ai':
        model = createGoogleGenerativeAI({ apiKey: decrypted.apiKey })(modelName)
        break
      default:
        continue
    }
    
    return { model, isDirect: true, provider: providerId, credentialId: credential.id }
  } catch (err) {
    console.error(`[provider-routing] Direct ${providerId} credential failed:`, err)
    continue
  }
}
```

**Belangrijke details**:

**Custom baseUrl via credential metadata (regel 46-54)**:
Als de `ProviderConnection.metadata` JSON een `baseUrl` veld bevat, override die de provider's default `baseUrl`. Dit is het mechanisme voor custom endpoints (en zou theoretisch gebruikt kunnen worden voor Ollama, maar er is geen UI om dit in te stellen).

**OpenAI dual-auth special case (regel 62-64)**:
```typescript
if (providerId === 'openai' && credential.authType === 'api_key' && !customBaseUrl) {
  effectiveBaseUrl = 'https://api.openai.com/v1'
}
```

De provider definition heeft `baseUrl: "https://chatgpt.com/backend-api"` (voor Codex OAuth). Maar als de credential een gewone API key is (niet OAuth), dan moet de baseUrl naar `api.openai.com/v1` switchen. Dit is **hardcoded** en vormt audit bottleneck #4.

**Per-provider switch (regel 66-79)**:
De switch op `provider.apiType` is ook hardcoded. 4 cases:
- `openai-completions` + `openai-responses` → `createOpenAI()`
- `anthropic-messages` → `createAnthropic()`
- `google-generative-ai` → `createGoogleGenerativeAI()` (geen baseURL parameter)
- `default` → continue (skip deze credential)

Een nieuwe apiType toevoegen (bv. `cohere-chat`) vereist een code change in deze switch. Audit bottleneck #3.

**Return value (regel 81-86)**:
```typescript
return {
  model,                // Vercel AI SDK model instantie
  isDirect: true,       // Niet via OpenRouter
  provider: providerId, // Welke provider (voor logging)
  credentialId: credential.id, // Welke credential gebruikt (voor success/error marking)
}
```

De caller gebruikt `credentialId` typisch om later `markCredentialSuccess` of `markCredentialError` aan te roepen op basis van het resultaat.

### Stap 4: OpenRouter fallback (regel 94)

```typescript
return await getOpenRouterModel(modelId)
```

Als de credentials loop leeg was, of alle credentials faalden, valt de routing terug op OpenRouter:

```typescript
async function getOpenRouterModel(modelId: string): Promise<RouteResult> {
  const apiKey = await getOpenRouterApiKey()
  const openrouter = createOpenRouter({
    apiKey: apiKey || process.env.OPENROUTER_API_KEY,
  })
  return {
    model: openrouter(modelId),
    isDirect: false,
  }
}
```

`getOpenRouterApiKey()` uit `openrouter-config.ts` leest de key uit `AppSettings` (DB), met fallback naar `process.env.OPENROUTER_API_KEY`.

**Merk op**: de OpenRouter fallback gebruikt de originele `modelId` (met slash), niet `modelName`. OpenRouter verwacht IDs zoals `"anthropic/claude-opus-4.6"` (inclusief provider prefix).

## RouteResult interface

```typescript
interface RouteResult {
  model: AnyLanguageModel   // Vercel AI SDK LanguageModel
  isDirect: boolean          // true = directe provider, false = via OpenRouter
  provider?: string          // providerId als isDirect=true
  credentialId?: string      // ProviderConnection.id als isDirect=true
}
```

Callers gebruiken typisch alleen `.model`. De andere velden zijn voor logging en success/error tracking.

## Re-export: `streamWithRetry`

Regel 109: `export { streamWithRetry } from './providers/streaming'`

Voor callers die een rijker interface willen (met retry, fallback chain, usage accumulator). Zie `streaming.md`.

## Wat deze file WEL doet

✅ Parse model ID → provider + model
✅ Credential chain resolution
✅ AI SDK model creatie per apiType
✅ OpenRouter fallback als alle credentials falen
✅ Custom baseUrl via credential metadata

## Wat deze file NIET doet

❌ **Geen retry logic** — één poging per credential, bij exception `continue` naar volgende
❌ **Geen success/error tracking** — roept geen `markCredentialSuccess` of `markCredentialError` aan
❌ **Geen usage tracking** — laat de caller dit doen via `streamText` onFinish
❌ **Geen guardrails check** — die zit in `checkGuardrails()` in `openrouter-config.ts`
❌ **Geen tool handling** — alleen raw model creatie
❌ **Geen cross-model fallback** — als het Anthropic model niet werkt, geen fallback naar een ander model

Voor die features: zie `streaming.md` (`streamWithRetry`).

## Gebruikers

Grep `getModelForUser`:

| File | Regel | Context |
|---|---|---|
| `app/src/app/api/chat/[id]/stream/route.ts` | ~40 | Primaire web AI chat route |
| `app/src/app/api/agents/[id]/execute/route.ts` | 63 | Agent executie |
| `app/src/lib/wiki/maintainer.ts` | ~120 | Wiki Maintainer agent runs |
| `app/src/lib/agent-dispatch.ts` | ? | Chat → Agent delegatie |
| `app/src/lib/heartbeat-service.ts` | ? | Heartbeat agent runs |

Dit zijn de call sites waar provider routing activeert voor de web app. De **daemon** (`cocreatie-cli/server.js`) gebruikt dit **niet** — die heeft zijn eigen hardcoded `createPiAiModel()` switch.

## Bekende issues

1. **Hardcoded OpenAI special case** (regel 62-64) — niet schaalbaar voor andere dual-auth providers
2. **Hardcoded apiType switch** (regel 66-79) — nieuwe API types vereisen code push
3. **Geen retry** — één attempt per credential, geen fallback op transient errors
4. **Eerste credential die exception throwt → `continue`** — geen differentiatie tussen "rate limit" (retry later) en "credential invalid" (mark disabled)
5. **`default: continue`** (regel 77) — onbekende apiTypes worden stilzwijgend geskipt zonder warning

## File:line quick reference

| Feature | File:line |
|---|---|
| Imports | `provider-routing.ts:3-12` |
| `getModelForUser` signature | `provider-routing.ts:29-32` |
| Parse model ID | `provider-routing.ts:33` |
| Credential resolution | `provider-routing.ts:36` |
| Credential loop start | `provider-routing.ts:38` |
| Custom baseUrl parsing | `provider-routing.ts:46-54` |
| OpenAI special case | `provider-routing.ts:62-64` |
| apiType switch | `provider-routing.ts:66-79` |
| Return direct result | `provider-routing.ts:81-86` |
| OpenRouter fallback call | `provider-routing.ts:94` |
| `getOpenRouterModel` helper | `provider-routing.ts:97-106` |
| streaming re-export | `provider-routing.ts:109` |
