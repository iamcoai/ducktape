# Streaming Layer — `lib/providers/streaming.ts`

193 regels code. De rijke wrapper bovenop `provider-routing.ts`. Waar `getModelForUser` een one‑shot credential lookup is, biedt `streamWithRetry` retry logic, cross‑model fallback chains en usage tracking. **Op dit moment in COCREATORS weinig actief gebruikt** — de meeste chat routes gebruiken `getModelForUser` + inline `streamText`, niet deze wrapper.

## File overzicht

```typescript
// app/src/lib/providers/streaming.ts (193 regels)

import { streamText } from "ai"
import { createOpenAI } from "@ai-sdk/openai"
import { createAnthropic } from "@ai-sdk/anthropic"
import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { getProvider, parseModelId } from "./registry"
import {
  resolveProviderCredentialOrder,
  getDecryptedCredential,
  markCredentialSuccess,
  markCredentialError,
} from "./auth-profiles"
import {
  createUsageAccumulator,
  mergeUsageIntoAccumulator,
} from "./usage-tracker"
import { getOpenRouterApiKey } from "@/lib/openrouter-config"
import type { StreamWithRetryParams } from "./types"

// Internal: factory die een Vercel AI SDK model maakt per apiType
function createAISDKModel(providerId, modelName, apiKey, baseUrl?)  // regel 26-55

function sleep(ms): Promise<void>  // regel 59-61

// Publieke wrapper
export async function streamWithRetry(params: StreamWithRetryParams)  // regel 66-193
```

## `createAISDKModel()` — regel 26-55

Interne factory die een AI SDK model instantie maakt gegeven een provider + credential:

```typescript
function createAISDKModel(
  providerId: string,
  modelName: string,
  apiKey: string,
  baseUrl?: string
): any {
  const provider = getProvider(providerId)
  if (!provider) throw new Error(`Unknown provider: ${providerId}`)
  
  const url = baseUrl || provider.baseUrl
  
  switch (provider.apiType) {
    case "openai-completions":
    case "openai-responses":
      // Werkt voor: OpenAI, DeepSeek, Mistral, xAI, Together, Moonshot, custom-openai
      return createOpenAI({ apiKey, baseURL: url })(modelName)
    
    case "anthropic-messages":
      // Werkt voor: Anthropic, custom-anthropic
      return createAnthropic({ apiKey, baseURL: url })(modelName)
    
    case "google-generative-ai":
      // Werkt voor: Google
      return createGoogleGenerativeAI({ apiKey })(modelName)
    
    default:
      throw new Error(`Unsupported API type: ${provider.apiType}`)
  }
}
```

**Gedupliceerde logica**: dit is een **near-duplicate** van de switch in `provider-routing.ts:66-79`. Dezelfde hardcoded apiType cases, dezelfde provider SDK factories. Twee plekken die in sync moeten blijven.

**Verschil met provider-routing.ts**:
- Geen OpenAI special case (geen `if (providerId === 'openai' && authType === 'api_key')` hier)
- Throwt bij unknown provider in plaats van `continue`

## `streamWithRetry(params)` — regel 66-193

De publieke functie. Accepteert `StreamWithRetryParams`:

```typescript
interface StreamWithRetryParams {
  userId: string                          // Voor credential lookup
  model: string                            // Primary model ID
  messages: Message[]                      // Chat messages
  systemPrompt?: string                    // System message
  maxRetries?: number                      // Default 2
  timeoutMs?: number                       // Default 120_000
  fallbackModels?: string[]                // Alternatieve modellen bij falen primary
}
```

Returnt:

```typescript
{
  result: StreamTextResult   // Vercel AI SDK stream
  credentialId: string | null // Welke credential werd gebruikt (null als via OpenRouter)
  usage: UsageAccumulator     // Voor cost tracking
}
```

### De retry cascade

```typescript
const modelsToTry = [modelId, ...fallbackModels]
const errors = []

for (const currentModelId of modelsToTry) {
  const { providerId, modelName } = parseModelId(currentModelId)
  const credentials = await resolveProviderCredentialOrder(userId, providerId)
  
  for (const credential of credentials) {
    const decrypted = await getDecryptedCredential(credential.id)
    if (!decrypted) continue
    
    // Custom baseUrl uit metadata
    let customBaseUrl: string | undefined
    if (credential.metadata) {
      try {
        const meta = JSON.parse(credential.metadata)
        if (meta.baseUrl) customBaseUrl = meta.baseUrl
      } catch {}
    }
    
    // Retry loop per credential (max attempts+1)
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const model = createAISDKModel(providerId, modelName, decrypted.apiKey, customBaseUrl)
        const result = streamText({
          model,
          messages,
          system: systemPrompt,
          abortSignal: AbortSignal.timeout(timeoutMs),
          onFinish: (event) => {
            // Usage tracking
            mergeUsageIntoAccumulator(usageAccumulator, {
              input: event.usage?.promptTokens,
              output: event.usage?.completionTokens,
              total: (event.usage?.promptTokens ?? 0) + (event.usage?.completionTokens ?? 0),
            })
          },
        })
        
        await markCredentialSuccess(credential.id)
        return { result, credentialId: credential.id, usage: usageAccumulator }
        
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        errors.push({ model: currentModelId, error: message })
        
        const isRateLimit = message.includes("429") || message.toLowerCase().includes("rate")
        const isAuthError = message.includes("401") || message.includes("403")
                         || message.toLowerCase().includes("invalid")
                         || message.toLowerCase().includes("unauthorized")
        
        if (isRateLimit || isAuthError) {
          // Skip naar volgende credential, niet retry
          await markCredentialError(credential.id, message)
          break  // Exit retry loop
        }
        
        // Andere errors: retry met exponential backoff
        if (attempt < maxRetries) {
          const backoffMs = 1000 * Math.pow(2, attempt)
          await sleep(backoffMs)
        } else {
          await markCredentialError(credential.id, message)
        }
      }
    }
  }
  
  // Alle credentials voor deze provider gefaald → probeer OpenRouter voor dit model
  try {
    const openRouterKey = await getOpenRouterApiKey()
    if (openRouterKey) {
      const openrouter = createOpenRouter({ apiKey: openRouterKey })
      const result = streamText({
        model: openrouter(currentModelId),
        messages,
        system: systemPrompt,
        abortSignal: AbortSignal.timeout(timeoutMs),
        onFinish: (event) => { /* usage tracking */ },
      })
      return { result, credentialId: null, usage: usageAccumulator }
    }
  } catch (err) {
    errors.push({ model: `openrouter/${currentModelId}`, error: err.message })
  }
}

// Alles op — gooi error
const latencyMs = Date.now() - startTime
throw new Error(
  `All providers failed after ${latencyMs}ms. Errors:\n` +
  errors.map((e) => `  ${e.model}: ${e.error}`).join("\n")
)
```

### De drie niveaus van retry

**Niveau 1 — Retry binnen credential** (regel 103-156)
Bij "transient" errors (niet rate-limit, niet auth): retry met exponential backoff 1s → 2s → 4s, max `maxRetries+1` attempts. Na laatste failed attempt: `markCredentialError`.

**Niveau 2 — Next credential** (regel 89-158)
Bij rate-limit of auth error: onmiddellijk break out van retry loop, probeer volgende credential. Marks current credential als errored (cooldown begint).

**Niveau 3 — Next model** (regel 82-185)
Als alle credentials voor huidige model geprobeerd zijn: probeer eerst OpenRouter met zelfde model, daarna ga naar volgende model in `fallbackModels[]`.

### Welke errors triggeren wat

```typescript
const isRateLimit = message.includes("429") || message.toLowerCase().includes("rate")
const isAuthError = message.includes("401") || message.includes("403")
                 || message.toLowerCase().includes("invalid")
                 || message.toLowerCase().includes("unauthorized")
```

**Rate limit** (string match op `"429"` of `"rate"`) → skip credential, mark error
**Auth error** (string match op `"401"`/`"403"`/`"invalid"`/`"unauthorized"`) → skip credential, mark error
**Andere errors** → retry binnen credential met backoff

**Zwakheid**: string‑match is fragiel. Een provider die fout teruggeeft als `"Your API key is no longer valid"` wordt als auth error herkend (bevat "invalid"). Maar `"Your request exceeded the quota"` (geen "rate" of "429") wordt als transient error behandeld en wordt onnodig geretried.

### Usage accumulator

```typescript
onFinish: (event) => {
  mergeUsageIntoAccumulator(usageAccumulator, {
    input: event.usage?.promptTokens,
    output: event.usage?.completionTokens,
    total: (event.usage?.promptTokens ?? 0) + (event.usage?.completionTokens ?? 0),
  })
}
```

De `usageAccumulator` wordt over alle retries + credential switches + OpenRouter fallbacks **gecumuleerd**. Dus als een call 3 credentials probeert en uiteindelijk slaagt, worden alle 3 de usages opgeteld (ook de gefaalde calls die mogelijk geen token usage hadden). De caller krijgt een totaal dat alle attempts meetelt.

Helper functies `createUsageAccumulator` en `mergeUsageIntoAccumulator` uit `lib/providers/usage-tracker.ts` (niet apart gedocumenteerd).

## Wat deze file wel doet

✅ **Cross-model fallback chain** — primary + `fallbackModels[]`
✅ **Per-credential retry met exponential backoff**
✅ **Rate-limit / auth error detection → skip credential**
✅ **OpenRouter fallback per model** (niet alleen aan einde)
✅ **Usage accumulator** over alle attempts
✅ **Timeout via AbortSignal** (default 120 sec)
✅ **Mark credential success/error** automatisch

## Wat deze file niet doet

❌ **String match is fragiel** — zie hierboven, sommige fouten worden niet goed geclassificeerd
❌ **Backoff binnen credential alleen 1-4s** — te kort voor echte rate limits
❌ **Geen billing differentiatie** — zelfde als auth-profiles
❌ **Niet actief gebruikt** — de meeste chat routes gebruiken `getModelForUser` + eigen `streamText` inline; `streamWithRetry` is klaar om te gebruiken maar wordt niet veel aangeroepen

## Gebruikers

Grep naar `streamWithRetry`:

```
$ grep -r "streamWithRetry" app/src/
```

Op 9 april 2026 zijn de call sites **minimaal**. De meeste chat functionaliteit gebruikt direct `getModelForUser()` uit `provider-routing.ts` + `streamText` inline, wat retry en fallback mist.

## Verhouding tot `provider-routing.ts`

| Feature | `provider-routing.ts` `getModelForUser` | `streaming.ts` `streamWithRetry` |
|---|---|---|
| Credential chain | ✅ | ✅ |
| AI SDK model creatie | ✅ (inline) | ✅ (via `createAISDKModel`) |
| OpenRouter fallback | ✅ (na alle credentials) | ✅ (per model) |
| Retry met backoff | ❌ | ✅ (binnen credential) |
| Cross-model fallback | ❌ | ✅ (`fallbackModels[]`) |
| Auto mark success | ❌ | ✅ |
| Auto mark error | ❌ | ✅ |
| Usage tracking | ❌ | ✅ |
| Timeout | ❌ | ✅ (AbortSignal) |
| OpenAI dual-auth special | ✅ (hardcoded) | ❌ |
| Execution model | Synchroon, returnt model | Async, runt streamText intern |

**Gevolg**: voor rijke retry wil je `streamWithRetry`, maar dan heb je geen control over de `streamText` call zelf (systemPrompt, tools, onFinish, etc. zijn hardcoded in de wrapper). Voor fijne control gebruik je `getModelForUser` maar dan mis je de retry layer.

Dit is een **ontwerp spanning** die nog niet is opgelost. In de praktijk gebruikt COCREATORS de lichte variant omdat de chat flow toch via Vercel AI SDK's `streamText` direct gebeurt voor streaming response.

## File:line reference

| Feature | Regels |
|---|---|
| Imports | 1-20 |
| `createAISDKModel` factory | 26-55 |
| `sleep` helper | 59-61 |
| `streamWithRetry` signature | 66-75 |
| `modelsToTry` init | 77 |
| Cross-model loop | 82 |
| Credential loop | 89 |
| Retry loop per credential | 103 |
| Model creatie + streamText | 105-124 |
| Success mark + return | 126-133 |
| Error classification | 134-143 |
| Rate/auth → skip credential | 144-147 |
| Transient error backoff | 149-156 |
| OpenRouter fallback per model | 161-184 |
| All failed throw | 187-192 |
