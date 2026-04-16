# Cooldown System

Het mechanisme dat credentials tijdelijk uitschakelt na fouten. Gebaseerd op exponential backoff. Geïmplementeerd in `lib/providers/auth-profiles.ts`.

## Concept

Wanneer een credential faalt (rate limit, auth error, netwerkfout), wil je niet onmiddellijk opnieuw proberen — dat verergert de situatie alleen maar. In plaats daarvan:

1. Mark de credential als "in cooldown" voor een bepaalde tijd
2. Skip deze credential tijdens routing tot de cooldown voorbij is
3. Verhoog de cooldown duur exponentieel bij elke volgende fout
4. Reset bij een succesvolle call

Dit is hetzelfde patroon als HTTP clients zoals retry-axios, gRPC retry policies, etc.

## Prisma fields betrokken

Uit `ProviderConnection`:

```prisma
cooldownUntil DateTime?  // Timestamp tot wanneer skip
errorCount    Int       @default(0)  // Hoeveel fouten op rij
lastError     String?   // Laatste error message (debug)
lastUsed      DateTime? // Laatste succesvolle call (voor round-robin sort)
```

## Exponential backoff formule

Uit `auth-profiles.ts:96`:

```typescript
const backoffMs = Math.min(1000 * Math.pow(2, newErrorCount - 1), 60000)
```

### Berekening per error count

| errorCount | Formule | Resultaat |
|---|---|---|
| 1 | `1000 * 2^0 = 1000` | 1 seconde |
| 2 | `1000 * 2^1 = 2000` | 2 seconden |
| 3 | `1000 * 2^2 = 4000` | 4 seconden |
| 4 | `1000 * 2^3 = 8000` | 8 seconden |
| 5 | `1000 * 2^4 = 16000` | 16 seconden |
| 6 | `1000 * 2^5 = 32000` | 32 seconden |
| 7 | `1000 * 2^6 = 64000 → cap 60000` | 60 seconden |
| 8+ | `60000` (cap) | 60 seconden |

**Maximum cooldown**: 60 seconden. Na de 7e fout stopt de backoff met groeien.

## Vergelijking met OpenClaw

OpenClaw's cooldown schema (uit `docs/concepts/model-failover.md`):
- 1 minuut
- 5 minuten
- 25 minuten
- 1 uur (cap)

**Verschil**: COCREATORS cap is 60 seconden, OpenClaw cap is 60 minuten. Factor 60× verschil.

**Praktische gevolgen**:
- Bij echte rate limits (bv. OpenAI's "You have exceeded your rate limit, please retry after 60 seconds"), COCREATORS kruipt binnen 60 seconden alweer uit cooldown. Als de provider nog steeds throttled, krijgt COCREATORS weer een fout en gaat weer in cooldown. Dit is een **flapping** patroon dat onnodige API calls kost.
- OpenClaw wacht veel langer en heeft dus een betere "circuit breaker" effect.

**Billing errors**: OpenClaw onderscheidt billing errors ("insufficient credits") van rate limits met een aparte `disabledUntil` veld en langere backoff (5u → 24u). COCREATORS doet dit niet — alle errors gaan door dezelfde formule.

## Cooldown lifecycle

```
┌────────────────────────────────────────────────────────────┐
│              Credential is healthy                          │
│                                                              │
│  errorCount = 0, cooldownUntil = null, lastError = null    │
│  isActive = true                                             │
└──────────────────────┬─────────────────────────────────────┘
                       │
                       │ Call faalt met bv. 429
                       ▼
                markCredentialError(id, "HTTP 429 ...")
                       │
                       ▼
┌────────────────────────────────────────────────────────────┐
│              First failure                                  │
│                                                              │
│  errorCount = 1                                              │
│  cooldownUntil = now + 1s                                   │
│  lastError = "HTTP 429 ..."                                 │
└──────────────────────┬─────────────────────────────────────┘
                       │
                       │ Volgende chat request
                       │ resolveProviderCredentialOrder checkt eligibility
                       ▼
                clearExpiredCooldowns (cleanup eerst)
                       │
                       │ cooldownUntil is nog niet verlopen → skip
                       ▼
┌────────────────────────────────────────────────────────────┐
│              Credential in cooldown                         │
│                                                              │
│  evaluateCredentialEligibility → { eligible: false,         │
│                                    reason: "cooldown" }     │
│  Wordt naar "inCooldown" partition gemoved                  │
│  Sort order achteraan, op soonest expiry                    │
└──────────────────────┬─────────────────────────────────────┘
                       │
                       │ 2 seconden later nog een request
                       ▼
                clearExpiredCooldowns → cooldownUntil = null
                       │
                       ▼
┌────────────────────────────────────────────────────────────┐
│              Credential uit cooldown                        │
│                                                              │
│  cooldownUntil = null                                        │
│  MAAR errorCount = 1 (niet gereset!)                         │
└──────────────────────┬─────────────────────────────────────┘
                       │
                       │ Opnieuw proberen — faalt weer
                       ▼
                markCredentialError(id, "HTTP 429 ...")
                       │
                       ▼
┌────────────────────────────────────────────────────────────┐
│              Second failure                                 │
│                                                              │
│  errorCount = 2                                              │
│  cooldownUntil = now + 2s (backoff verhoogd)                │
│  lastError = "HTTP 429 ..."                                 │
└──────────────────────┬─────────────────────────────────────┘
                       │
                       │ Uiteindelijk een succesvolle call
                       ▼
                markCredentialSuccess(id)
                       │
                       ▼
┌────────────────────────────────────────────────────────────┐
│              Back to healthy                                │
│                                                              │
│  errorCount = 0                                              │
│  cooldownUntil = null                                        │
│  lastError = null                                            │
│  lastUsed = now                                              │
└────────────────────────────────────────────────────────────┘
```

## `clearExpiredCooldowns()` — de cleanup

Uit `auth-profiles.ts:120-130`:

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

**Wanneer aangeroepen**: bij elke `resolveProviderCredentialOrder()` call (regel 36). Dus effectief bij elke credential lookup, wat betekent bij elke chat message.

**Wat het wel doet**: clears `cooldownUntil` voor alle credentials waar de cooldown voorbij is.

**Wat het NIET doet**: reset `errorCount`. Dus als een credential uit cooldown komt en meteen weer faalt, is de volgende backoff hoger (errorCount is opgekropt). Alleen een `markCredentialSuccess()` reset de errorCount.

**Gevolg**: een credential dat "flapt" (af en toe lukt, af en toe faalt zonder ooit volledig te herstellen) kruipt op in errorCount. De backoff wordt 16s → 32s → 60s (cap) en blijft daar hangen totdat er eindelijk een succesvolle call is die alles reset.

## Eligibility check

Uit `auth-profiles.ts:10-27`:

```typescript
export function evaluateCredentialEligibility(conn): CredentialEligibility {
  if (!conn.isActive) return { eligible: false, reason: "inactive" }
  if (!conn.accessToken) return { eligible: false, reason: "missing_credential" }
  if (conn.cooldownUntil && conn.cooldownUntil > new Date()) {
    return { eligible: false, reason: "cooldown" }
  }
  return { eligible: true, reason: "ok" }
}
```

**Volgorde van checks**:
1. `isActive` — admin disabled
2. `accessToken` — token aanwezig
3. `cooldownUntil` — actieve cooldown

Let op: `expiresAt` (OAuth token expiry) is **niet** een eligibility check hier. Die gaat via `getDecryptedCredential()` die bij OAuth tokens de `refreshOAuthToken()` flow triggert.

## Partition in resolveProviderCredentialOrder

```typescript
const eligible: Conn[] = []
const inCooldown: Conn[] = []

for (const conn of connections) {
  const result = evaluateCredentialEligibility(conn)
  if (result.reason === "cooldown") {
    inCooldown.push(conn)
  } else if (result.eligible) {
    eligible.push(conn)
  }
  // inactive + missing_credential → volledig skipped
}

// ... sorting ...

return [...eligible, ...inCooldown]
```

**3 categorieën**:

1. **Eligible** — aan de voorkant, wordt actief geprobeerd. Gesorteerd op (OAuth > token > api_key) + lastUsed.
2. **In cooldown** — aan de achterkant, gesorteerd op soonest expiry. Wordt alleen geprobeerd als alle eligible exhausted zijn.
3. **Inactive + missing_credential** — helemaal niet in de lijst.

**Waarom cooldown credentials wel teruggegeven?**

Als alle eligible credentials falen, is het beter om een "waarschijnlijk kapot" credential toch te proberen dan niks te doen. OpenRouter fallback komt pas daarna.

## Error types die cooldowns triggeren

**In `provider-routing.ts`**: elke exception → `continue` naar volgende credential, **maar geen** `markCredentialError`. Dus `getModelForUser` veroorzaakt zelf geen cooldowns.

**In `streaming.ts:134-155`**: classificeert errors op string match:

```typescript
const isRateLimit = message.includes("429") || message.toLowerCase().includes("rate")
const isAuthError = message.includes("401") || message.includes("403")
                 || message.toLowerCase().includes("invalid")
                 || message.toLowerCase().includes("unauthorized")

if (isRateLimit || isAuthError) {
  await markCredentialError(credential.id, message)
  break  // Skip rest van retry, ga naar volgende credential
}

// Andere errors: retry binnen credential met backoff
if (attempt < maxRetries) {
  await sleep(backoffMs)
} else {
  await markCredentialError(credential.id, message)  // Na laatste retry
}
```

**Zwakheid**: string match. Een provider die "You have exceeded your request quota" teruggeeft (geen "429" of "rate") wordt als transient error gezien en geretried.

## Admin UI weergave

In `api/admin/providers/connections/route.ts:19-37`:

```typescript
const result = connections.map((conn) => {
  const eligibility = evaluateCredentialEligibility(conn)
  return {
    id: conn.id,
    provider: conn.provider,
    profileId: conn.profileId,
    displayName: conn.displayName,
    authType: conn.authType,
    priority: conn.priority,
    isActive: conn.isActive,
    email: conn.email,
    maskedKey: conn.accessToken ? maskApiKey(conn.accessToken) : null,
    expiresAt: conn.expiresAt,
    lastUsed: conn.lastUsed,
    lastError: conn.lastError,
    errorCount: conn.errorCount,
    cooldownUntil: conn.cooldownUntil,
    eligible: eligibility.eligible,
    eligibilityReason: eligibility.reason,
  }
})
```

Dus in de admin UI (`ai-provider-tab.tsx` ConnectionSection) zie je per credential:
- Groen/rood dot op basis van `eligible`
- Reason string (`ok`, `inactive`, `missing_credential`, `cooldown`)
- `errorCount` teller
- `cooldownUntil` datetime
- `lastError` string
- `lastUsed` voor debugging

## Audit bevindingen

Uit `../09-audit/bottlenecks.md`:

1. **Cooldown cap te laag** — 60s is te kort voor echte rate limits. Provider cooldown is vaak 60-300s.

2. **Geen billing differentiatie** — "insufficient credits" krijgt zelfde korte backoff als een flick 429. Zou 5-24 uur moeten zijn.

3. **`errorCount` reset alleen bij success** — flapping credential kruipt op. Zou een "half-life" decay mechanism kunnen hebben.

4. **String match classification fragiel** — zou op HTTP status codes moeten matchen, niet op message content.

5. **Geen jitter** — elke credential loopt exact op zelfde backoff, dus alle tegelijk uit cooldown. Thundering herd risico bij shared quota.

## File:line reference

| Item | File:line |
|---|---|
| Exponential backoff formule | `auth-profiles.ts:96` |
| `evaluateCredentialEligibility` | `auth-profiles.ts:10-27` |
| `markCredentialError` | `auth-profiles.ts:85-106` |
| `markCredentialSuccess` | `auth-profiles.ts:108-118` |
| `clearExpiredCooldowns` | `auth-profiles.ts:120-130` |
| Partition logic | `auth-profiles.ts:44-71` |
| Cooldown cleanup call | `auth-profiles.ts:36` |
| String-based error classification | `streaming.ts:134-143` |
| Admin UI eligibility weergave | `api/admin/providers/connections/route.ts:20` |
