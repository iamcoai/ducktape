# Credential Resolution Flow

Hoe `resolveProviderCredentialOrder()` de volgorde bepaalt waarin credentials geprobeerd worden, en hoe `getDecryptedCredential()` de OAuth refresh afhandelt.

## Overzicht

```
getModelForUser(userId, "anthropic/claude-opus-4.6")
  │
  ▼
parseModelId → { providerId: "anthropic", modelName: "claude-opus-4.6" }
  │
  ▼
resolveProviderCredentialOrder(userId, "anthropic")
  │
  ├──────────────────────────────────────────────┐
  │                                               │
  ▼                                               │
clearExpiredCooldowns(userId)                     │
  └──▶ UPDATE ProviderConnection                  │
       SET cooldownUntil = NULL                   │
       WHERE userId = ? AND                       │
             cooldownUntil < now()                │
                                                   │
  ┌───────────────────────────────────────────────┘
  │
  ▼
prisma.providerConnection.findMany({
  where: { userId, provider: "anthropic", isActive: true },
  orderBy: [{ priority: "asc" }]
})
  │
  │ Returns: Array<ProviderConnection>
  │ bv. [
  │   { id: "c1", authType: "api_key", profileId: "anthropic:default",
  │     cooldownUntil: null, lastUsed: 2026-04-09 10:00 },
  │   { id: "c2", authType: "oauth", profileId: "anthropic:chris@gmail",
  │     cooldownUntil: null, lastUsed: 2026-04-09 14:30 },
  │   { id: "c3", authType: "api_key", profileId: "anthropic:work",
  │     cooldownUntil: 2026-04-09 15:30, lastUsed: null },
  │ ]
  │
  ▼
Partition door evaluateCredentialEligibility()
  │
  ├── eligible: [c1, c2]      (niet inactive, hebben token, niet in cooldown)
  │
  └── inCooldown: [c3]         (cooldownUntil > now)
  │
  ▼
Sort eligible:
  Primary: authType score (OAuth=0, token=1, api_key=2, lager=beter)
  Secondary: lastUsed oldest first (round-robin within type)
  │
  │ c2 (oauth) → score 0, lastUsed 14:30 → kop
  │ c1 (api_key) → score 2, lastUsed 10:00 → na c2
  │
  │ Sorted: [c2, c1]
  │
  ▼
Sort inCooldown: soonest expiry first
  │
  │ [c3]  (cooldownUntil 15:30, als enige)
  │
  ▼
Return [...eligible, ...inCooldown]
  │
  │ = [c2 (oauth), c1 (api_key), c3 (in cooldown)]
  │
  ▼
for each credential in return list:
  │
  ▼
getDecryptedCredential(credential.id)
  │
  ├── if authType === "oauth":
  │     │
  │     ▼
  │     refreshOAuthToken(credential.id)
  │       │
  │       ├── if !conn.refreshToken: return null
  │       ├── if conn.expiresAt > now + 5min: return current (geen refresh)
  │       │
  │       ├── Else: POST to provider.oauthConfig.tokenUrl
  │       │    body: {
  │       │      grant_type: "refresh_token",
  │       │      refresh_token: decrypt(conn.refreshToken),
  │       │      client_id: provider.oauthConfig.clientId
  │       │    }
  │       │
  │       ├── on success:
  │       │    UPDATE ProviderConnection SET
  │       │      accessToken = encrypt(new token),
  │       │      refreshToken = encrypt(new refresh) if returned,
  │       │      expiresAt = now + expires_in * 1000,
  │       │      errorCount = 0,
  │       │      lastError = null,
  │       │      cooldownUntil = null
  │       │
  │       │    return { accessToken, newExpiresAt }
  │       │
  │       └── on failure:
  │            markCredentialError(credential.id, error)
  │            return null
  │
  ├── if authType === "api_key" | "token":
  │     │
  │     ▼
  │     decrypt(accessToken)
  │     return { apiKey, connectionId }
  │
  ▼
Try to create AI SDK model instance
  │
  ├── Parse custom baseUrl from credential.metadata JSON (als gezet)
  │
  ├── OpenAI special case (als providerId === 'openai' && authType === 'api_key'):
  │    effectiveBaseUrl = 'https://api.openai.com/v1'
  │    (override van provider.baseUrl = 'https://chatgpt.com/backend-api')
  │
  ├── switch provider.apiType:
  │    case 'openai-completions':
  │    case 'openai-responses':
  │      return createOpenAI({ apiKey, baseURL }).model(modelName)
  │    case 'anthropic-messages':
  │      return createAnthropic({ apiKey, baseURL }).model(modelName)
  │    case 'google-generative-ai':
  │      return createGoogleGenerativeAI({ apiKey }).model(modelName)
  │    default:
  │      continue  // skip naar volgende credential
  │
  ▼
Return { model, isDirect: true, provider, credentialId }
```

## Partition logic (visueel)

```
Alle ProviderConnection rijen voor (userId, provider):

  c1: isActive=true, authType=api_key, cooldown=null   → ELIGIBLE
  c2: isActive=true, authType=oauth,   cooldown=null   → ELIGIBLE
  c3: isActive=true, authType=api_key, cooldown=15:30  → IN_COOLDOWN
  c4: isActive=false, ...                                → SKIP (inactive)
  c5: isActive=true, accessToken=null                   → SKIP (no credential)

Eligible: [c1, c2]
In cooldown: [c3]
Skipped: [c4, c5] (niet in return list)

Sort eligible:
  By authType (oauth=0, token=1, api_key=2):
    c2 (oauth, 0)
    c1 (api_key, 2)
  By lastUsed within type: c2 (een), c1 (een) → onveranderd

Sorted eligible: [c2, c1]

Sort inCooldown by soonest expiry:
  [c3] (enige)

Return: [c2, c1, c3]
```

## Sort formula

```typescript
const typeScore = (authType) => {
  if (authType === "oauth") return 0
  if (authType === "token") return 1
  return 2  // api_key
}

eligible.sort((a, b) => {
  const typeDiff = typeScore(a.authType) - typeScore(b.authType)
  if (typeDiff !== 0) return typeDiff
  const aTime = a.lastUsed?.getTime() ?? 0
  const bTime = b.lastUsed?.getTime() ?? 0
  return aTime - bTime  // Oudste eerst (round-robin)
})
```

## OAuth refresh buffer

```typescript
// auth-profiles.ts:144
if (conn.expiresAt && conn.expiresAt.getTime() - 5 * 60 * 1000 > Date.now()) {
  // Token is nog > 5 min geldig — skip refresh
  return {
    accessToken: decrypt(conn.accessToken!),
    newExpiresAt: conn.expiresAt,
  }
}
// Else: doe echte refresh call
```

Voorkomt onnodige refresh calls. Refresht alleen als binnen 5 min voor expiry.

## Cooldown staat-transitie

```
Initial state:
  c1: cooldownUntil=null, errorCount=0, lastError=null

Call faalt met 429:
  markCredentialError(c1.id, "HTTP 429")
    errorCount = 1
    cooldownUntil = now + 1000ms
    lastError = "HTTP 429"

Volgende call (via resolveProviderCredentialOrder):
  clearExpiredCooldowns: cooldownUntil is nog > now
  evaluateCredentialEligibility: reason = "cooldown"
  → c1 gaat naar inCooldown list, probeert c2 eerst

c2 werkt:
  markCredentialSuccess(c2.id)
    errorCount = 0
    cooldownUntil = null
    lastUsed = now

c1 blijft in cooldown tot de 1-seconde timer afloopt.

Na 2 seconden:
  clearExpiredCooldowns: cooldownUntil < now → SET NULL
  c1 is nu eligible weer (maar errorCount blijft 1!)

Nieuwe call:
  resolve returnt [c2, c1]  // c2 eerst (oauth? of recentere lastUsed?)
  c2 werkt → done
  c1 niet gebruikt

Als c2 dan uitvalt:
  c1 wordt geprobeerd
  Als c1 faalt:
    errorCount = 2
    cooldownUntil = now + 2000ms
```

Merk op: **errorCount wordt niet gereset bij cooldown expiry**, alleen bij succesvolle call. Zie `../02-credentials/cooldown-system.md` voor de "flapping credential" edge case.

## Custom baseUrl via metadata

```typescript
// provider-routing.ts:46-54
let customBaseUrl: string | undefined
if (credential.metadata) {
  try {
    const meta = JSON.parse(credential.metadata)
    if (meta.baseUrl) customBaseUrl = meta.baseUrl
  } catch { /* ignore */ }
}

const baseUrl = customBaseUrl || provider.baseUrl
```

Als `ProviderConnection.metadata` JSON bevat `{ "baseUrl": "http://mac-mini.local:11434/v1" }`, wordt die gebruikt in plaats van de provider's default. Dit is hoe custom endpoints werken (Ollama, LM Studio).

## OpenAI dual-auth case

```typescript
// provider-routing.ts:62-64
let effectiveBaseUrl = baseUrl
if (providerId === 'openai' && credential.authType === 'api_key' && !customBaseUrl) {
  effectiveBaseUrl = 'https://api.openai.com/v1'
}
```

**Context**: de OpenAI provider definition heeft `baseUrl: "https://chatgpt.com/backend-api"` (voor Codex OAuth). Maar als de credential een gewone API key is (niet OAuth), moet de baseUrl terug naar `api.openai.com/v1`.

Dit is **hardcoded** — er is geen generiek mechanisme voor "per-authType base URL".

## Sanity check in getModelForUser

Regelde 42-43:

```typescript
const provider = getProvider(providerId)
if (!provider) continue
```

Als de provider ID niet in de registry staat → skip deze credential. Defensive.

## File:line reference

| Step | File:line |
|---|---|
| `getModelForUser` entry | `lib/provider-routing.ts:29` |
| `parseModelId` | `lib/providers/registry.ts:553` |
| `resolveProviderCredentialOrder` | `lib/providers/auth-profiles.ts:31-81` |
| `clearExpiredCooldowns` | `lib/providers/auth-profiles.ts:120-130` |
| `evaluateCredentialEligibility` | `lib/providers/auth-profiles.ts:10-27` |
| Partition logic | `lib/providers/auth-profiles.ts:44-55` |
| Sort by authType + lastUsed | `lib/providers/auth-profiles.ts:59-71` |
| Sort in cooldown by expiry | `lib/providers/auth-profiles.ts:74-78` |
| `getDecryptedCredential` | `lib/providers/auth-profiles.ts:198-222` |
| `refreshOAuthToken` | `lib/providers/auth-profiles.ts:134-194` |
| 5-minute buffer check | `lib/providers/auth-profiles.ts:144` |
| `markCredentialError` + backoff | `lib/providers/auth-profiles.ts:85-106` |
| `markCredentialSuccess` | `lib/providers/auth-profiles.ts:108-118` |
| Custom baseUrl parsing | `lib/provider-routing.ts:46-54` |
| OpenAI dual-auth special | `lib/provider-routing.ts:62-64` |
| apiType switch | `lib/provider-routing.ts:66-79` |
| OpenRouter fallback | `lib/provider-routing.ts:94` |
