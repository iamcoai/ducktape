# Auth Profiles — `lib/providers/auth-profiles.ts`

223 regels code, geport uit OpenClaw's credential state + order + oauth modules. Dit is de laag die weet **welke credential nu geprobeerd moet worden** en **wanneer een credential in cooldown moet**.

## File overzicht

```typescript
// app/src/lib/providers/auth-profiles.ts (223 regels)

import { prisma } from "@/lib/prisma"
import { decrypt, encrypt } from "@/lib/encryption"
import { getProvider } from "./registry"
import type { CredentialEligibility } from "./types"

// Publieke functies:
export function evaluateCredentialEligibility(conn): CredentialEligibility    // regel 10-27
export async function resolveProviderCredentialOrder(userId, provider)        // regel 31-81
export async function markCredentialError(connectionId, error): Promise<void> // regel 85-106
export async function markCredentialSuccess(connectionId): Promise<void>      // regel 108-118
export async function clearExpiredCooldowns(userId): Promise<void>            // regel 120-130
export async function refreshOAuthToken(connectionId)                         // regel 134-194
export async function getDecryptedCredential(connectionId)                    // regel 198-222
```

## `evaluateCredentialEligibility()` — regel 10-27

Gegeven een credential (subset van `ProviderConnection` velden), returnt of hij eligible is:

```typescript
export function evaluateCredentialEligibility(conn: {
  isActive: boolean
  accessToken: string | null
  expiresAt: Date | null
  cooldownUntil: Date | null
  authType: string
}): CredentialEligibility {
  if (!conn.isActive) {
    return { eligible: false, reason: "inactive" }
  }
  if (!conn.accessToken) {
    return { eligible: false, reason: "missing_credential" }
  }
  if (conn.cooldownUntil && conn.cooldownUntil > new Date()) {
    return { eligible: false, reason: "cooldown" }
  }
  return { eligible: true, reason: "ok" }
}
```

**4 mogelijke states**:
- `inactive` — admin heeft `isActive: false` gezet
- `missing_credential` — geen token aanwezig
- `cooldown` — tijdelijke pauze na eerdere fouten
- `ok` — mag gebruikt worden

Expiry check voor OAuth gebeurt **niet** hier; die zit in `getDecryptedCredential()` die bij OAuth tokens de refresh flow triggert.

## `resolveProviderCredentialOrder(userId, provider)` — regel 31-81

De kern functie die de volgorde bepaalt waarin credentials geprobeerd worden:

```typescript
export async function resolveProviderCredentialOrder(
  userId: string,
  provider: string
) {
  // Stap 1: cleanup expired cooldowns eerst
  await clearExpiredCooldowns(userId)
  
  // Stap 2: fetch alle actieve connections voor deze user+provider
  const connections = await prisma.providerConnection.findMany({
    where: { userId, provider, isActive: true },
    orderBy: [{ priority: "asc" }],
  })
  
  // Stap 3: partition in eligible + cooldown
  const eligible = []
  const inCooldown = []
  for (const conn of connections) {
    const result = evaluateCredentialEligibility(conn)
    if (result.reason === "cooldown") {
      inCooldown.push(conn)
    } else if (result.eligible) {
      eligible.push(conn)
    }
  }
  
  // Stap 4: sort eligible — OAuth > token > api_key, dan oudste lastUsed eerst (round-robin)
  const typeScore = (authType) => {
    if (authType === "oauth") return 0
    if (authType === "token") return 1
    return 2  // api_key
  }
  eligible.sort((a, b) => {
    const typeDiff = typeScore(a.authType) - typeScore(b.authType)
    if (typeDiff !== 0) return typeDiff
    return (a.lastUsed?.getTime() ?? 0) - (b.lastUsed?.getTime() ?? 0)
  })
  
  // Stap 5: append cooldown credentials gesorteerd op soonest expiry
  inCooldown.sort((a, b) => {
    return (a.cooldownUntil?.getTime() ?? 0) - (b.cooldownUntil?.getTime() ?? 0)
  })
  
  return [...eligible, ...inCooldown]
}
```

**Sorteer rules**:

1. **Primary: authType** — OAuth eerst, dan `token`, dan `api_key`. Rationale: OAuth tokens zijn typisch premium (Claude Code, ChatGPT subscriptions), dus prefer die.

2. **Secondary (binnen zelfde authType): lastUsed oldest first** — dit implementeert round‑robin. De credential die het langst niet gebruikt is, komt eerst. Voorkomt dat één credential altijd wordt uitgeput terwijl andere ongebruikt blijven.

3. **Tertiary**: cooldown credentials komen achteraan, gesorteerd op wanneer ze vrij komen. Dit is voor het geval alle eligible credentials falen — dan kan de caller de "minst lang in cooldown" credential proberen als last resort.

**Belangrijk**: de `priority` veld in de `findMany` orderBy wordt **alleen** gebruikt bij de eerste fetch. Daarna overschrijft de eigen sort. De `priority` veld is dus feitelijk ongebruikt in de huidige implementatie — lijkt een legacy overblijfsel.

## `markCredentialError(connectionId, error)` — regel 85-106

Na een gefaalde call: mark de credential als errored met exponential backoff cooldown.

```typescript
export async function markCredentialError(
  connectionId: string,
  error: string
): Promise<void> {
  const conn = await prisma.providerConnection.findUnique({
    where: { id: connectionId },
  })
  if (!conn) return
  
  const newErrorCount = conn.errorCount + 1
  // Exponential backoff: 1s, 2s, 4s, 8s, 16s, max 60s
  const backoffMs = Math.min(1000 * Math.pow(2, newErrorCount - 1), 60000)
  
  await prisma.providerConnection.update({
    where: { id: connectionId },
    data: {
      errorCount: newErrorCount,
      lastError: error,
      cooldownUntil: new Date(Date.now() + backoffMs),
    },
  })
}
```

**Exponential backoff formule**:
- Error 1: `1000 * 2^0 = 1000ms` → 1 seconde
- Error 2: `1000 * 2^1 = 2000ms` → 2 seconden
- Error 3: `1000 * 2^2 = 4000ms` → 4 seconden
- Error 4: `8s`
- Error 5: `16s`
- Error 6: `32s`
- Error 7+: `60s` (cap)

**Dit is de zwakste schakel in vergelijking met OpenClaw**, dat cooldowns van 1m → 5m → 25m → 1u hanteert. Voor echte rate limits zijn COCREATORS's 1s‑60s windows te kort: je komt uit cooldown terwijl de provider nog rate‑limit‑state heeft.

Ook: **geen differentiatie tussen rate limit en billing**. Een 429 (retry over 1s ok) en "insufficient credits" (1 dag wachten) krijgen dezelfde backoff.

## `markCredentialSuccess(connectionId)` — regel 108-118

Na een succesvolle call: clear error state en update lastUsed.

```typescript
export async function markCredentialSuccess(connectionId: string): Promise<void> {
  await prisma.providerConnection.update({
    where: { id: connectionId },
    data: {
      errorCount: 0,
      lastError: null,
      cooldownUntil: null,
      lastUsed: new Date(),
    },
  })
}
```

Alleen `streamWithRetry` in `streaming.ts:127` roept dit actief aan. `provider-routing.ts` `getModelForUser` doet dit **niet** — een credential wordt "success" gemarkeerd pas als de caller expliciet dit aanroept.

## `clearExpiredCooldowns(userId)` — regel 120-130

Cleanup bij elke `resolveProviderCredentialOrder` call:

```typescript
export async function clearExpiredCooldowns(userId: string): Promise<void> {
  await prisma.providerConnection.updateMany({
    where: {
      userId,
      cooldownUntil: { lt: new Date() },
    },
    data: {
      cooldownUntil: null,
    },
  })
}
```

**Let op**: `errorCount` wordt **niet** gereset. Dus als een credential in cooldown gaat, 60s wacht, en dan een nieuwe fout maakt, is de backoff meteen 60s weer (want errorCount is al 6+). Pas na een **success** (via `markCredentialSuccess`) wordt `errorCount` naar 0 gezet.

Dit is een subtiel gedrag: een flapping credential die af en toe lukt en af en toe faalt kruipt op in errorCount maar nooit helemaal omlaag. Mogelijk bug / verbeterpunt.

## `refreshOAuthToken(connectionId)` — regel 134-194

Voor OAuth connections: refresh het access token met de refresh token.

```typescript
export async function refreshOAuthToken(connectionId: string): Promise<{
  accessToken: string
  newExpiresAt: Date
} | null> {
  const conn = await prisma.providerConnection.findUnique({ where: { id: connectionId } })
  if (!conn || conn.authType !== "oauth" || !conn.refreshToken) return null
  
  // Als token nog > 5 min geldig: skip refresh, gebruik bestaand
  if (conn.expiresAt && conn.expiresAt.getTime() - 5 * 60 * 1000 > Date.now()) {
    return {
      accessToken: decrypt(conn.accessToken!),
      newExpiresAt: conn.expiresAt,
    }
  }
  
  const provider = getProvider(conn.provider)
  if (!provider?.oauthConfig) return null
  
  try {
    const decryptedRefresh = decrypt(conn.refreshToken)
    const tokenResponse = await fetch(provider.oauthConfig.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: decryptedRefresh,
        client_id: provider.oauthConfig.clientId,
      }),
    })
    
    if (!tokenResponse.ok) {
      await markCredentialError(connectionId, `OAuth refresh failed: ${tokenResponse.status}`)
      return null
    }
    
    const tokens = await tokenResponse.json()
    const newExpiresAt = new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000)
    
    await prisma.providerConnection.update({
      where: { id: connectionId },
      data: {
        accessToken: encrypt(tokens.access_token),
        refreshToken: tokens.refresh_token
          ? encrypt(tokens.refresh_token)
          : conn.refreshToken,
        expiresAt: newExpiresAt,
        errorCount: 0,
        lastError: null,
        cooldownUntil: null,
      },
    })
    
    return { accessToken: tokens.access_token, newExpiresAt }
  } catch (err) {
    await markCredentialError(connectionId, `OAuth refresh error: ${err.message}`)
    return null
  }
}
```

**5‑minuten buffer** (regel 144): als het token nog meer dan 5 minuten geldig is, wordt de refresh overgeslagen. Dit voorkomt onnodige refresh calls.

**Token refresh flow** (regel 156-164): standaard OAuth refresh grant. Merk op dat er **geen `client_secret`** wordt meegestuurd — COCREATORS gebruikt public clients met PKCE (zie OAuth configs in registry.ts).

**Refresh token rotation** (regel 178-180): als de provider een nieuwe refresh token teruggeeft, wordt die opgeslagen; anders blijft de oude refresh token staan.

**Auto-cleanup van error state** (regel 182-184): een succesvolle refresh reset ook `errorCount`, `lastError`, en `cooldownUntil`. Dit is logisch — als refresh werkt, is het credential weer bruikbaar.

## `getDecryptedCredential(connectionId)` — regel 198-222

De functie die `provider-routing.ts` en `streaming.ts` aanroepen om een werkende API key te krijgen:

```typescript
export async function getDecryptedCredential(connectionId: string): Promise<{
  apiKey: string
  connectionId: string
} | null> {
  const conn = await prisma.providerConnection.findUnique({ where: { id: connectionId } })
  if (!conn || !conn.accessToken) return null
  
  // OAuth: refresh indien nodig
  if (conn.authType === "oauth") {
    const refreshed = await refreshOAuthToken(connectionId)
    if (refreshed) {
      return { apiKey: refreshed.accessToken, connectionId }
    }
    // Refresh faalde maar token is mogelijk nog geldig
    if (conn.expiresAt && conn.expiresAt > new Date()) {
      return { apiKey: decrypt(conn.accessToken), connectionId }
    }
    return null
  }
  
  // API key of token: decrypt en return
  return { apiKey: decrypt(conn.accessToken), connectionId }
}
```

**OAuth flow**:
1. Probeer refresh (skip als binnen 5 min buffer)
2. Als refresh werkt: return nieuwe token
3. Als refresh faalt maar token is nog niet expired: return oude token (graceful fallback)
4. Anders: return null (caller zal volgende credential proberen)

**API key / token flow**: gewoon decrypt en return.

## Wat deze file GOED doet (vergelijking met OpenClaw)

Deze file is **1:1 geport van OpenClaw's** `auth-profiles/credential-state.ts` + `order.ts` + `oauth.ts`. De file comments benoemen dit expliciet. Vergelijkbare kwaliteit.

✅ Multi-credential fallback
✅ Partition in eligible + cooldown
✅ OAuth refresh met buffer
✅ Round-robin via `lastUsed`
✅ OAuth prefer boven API key

## Wat mist vergeleken met OpenClaw's auth-profiles

❌ **Cooldown windows te kort** — 1s→60s, OpenClaw 1m→1u
❌ **Geen billing vs rate-limit differentiatie** — OpenClaw heeft `disabledReason: "billing"` met 5u→24u backoff
❌ **Geen session stickiness** — OpenClaw pint een credential per session voor provider cache warming, wij rotaten per request
❌ **errorCount wordt niet gereset bij cooldown expiry** — flapping credential kruipt op
❌ **`priority` field ongebruikt in sort** — wordt alleen gebruikt in initial fetch orderBy

## Gebruikers

| Caller | Waar | Doel |
|---|---|---|
| `getModelForUser` | `provider-routing.ts:36` | Primair: credential chain voor model creatie |
| `streamWithRetry` | `streaming.ts:86` | Retry loop met credential rotation |
| Admin connections API | `api/admin/providers/connections/route.ts:19` | Weergeeft eligibility in admin UI |
| Admin connection test | `admin/ai-provider-tab.tsx` ConnectionSection | Test connection button |

## File:line reference

| Functie | Regels |
|---|---|
| `evaluateCredentialEligibility` | 10-27 |
| `resolveProviderCredentialOrder` | 31-81 |
| `markCredentialError` | 85-106 |
| Exponential backoff formule | 96 |
| `markCredentialSuccess` | 108-118 |
| `clearExpiredCooldowns` | 120-130 |
| `refreshOAuthToken` | 134-194 |
| 5-minute OAuth buffer check | 144 |
| `getDecryptedCredential` | 198-222 |
| OAuth refresh path | 208-218 |
