# ConnectionSection

Regel 276-481 in `ai-provider-tab.tsx`. Het **admin-facing** overzicht van alle provider connections in het systeem, met health status, test connection, priority config.

## Doel

Admin ziet alle `ProviderConnection` rijen met hun health status en kan ze testen / herordenen. Meer diepgaand dan `DirectProvidersSection` — bedoeld voor troubleshooting.

## Data source

`GET /api/admin/providers/connections` (42 regels in `api/admin/providers/connections/route.ts`):

```typescript
const connections = await prisma.providerConnection.findMany({
  where: { userId: session.user.id },
  orderBy: [{ provider: "asc" }, { priority: "asc" }],
})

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

**Let op**: de endpoint filter `WHERE userId = session.user.id` — dus admin ziet **alleen zijn eigen** connections. Niet die van andere users. Voor een multi-admin setup zou je alle connections willen zien.

**`maskApiKey(accessToken)`** — toont `sk-ant-••••••••xyz` ipv de volle key voor security.

**`eligibility`** — via `evaluateCredentialEligibility()` uit `auth-profiles.ts` gecheckt op: inactive, missing_credential, cooldown, ok.

## UI elementen per connection

```
┌───────────────────────────────────────────────────────────┐
│  ●  OpenAI                                                 │
│      openai:chris@gmail.com                                │
│      OAuth • Priority 0 • Active                           │
│      [●] Eligible (ok)                                     │
│                                                             │
│      Email: chris@gmail.com                                │
│      Masked: sk-••••••••                                   │
│      Expires: 2026-04-15 14:30                             │
│      Last used: 2026-04-09 12:45                           │
│      Last error: (geen)                                    │
│      Error count: 0                                        │
│      Cooldown until: (none)                                │
│                                                             │
│      [Test Connection] [Edit Priority] [Disconnect]        │
└───────────────────────────────────────────────────────────┘
```

## `testConnection()` — regel 293

```typescript
const testConnection = useCallback(async (id: string) => {
  setTesting(id)
  try {
    const res = await fetch(`/api/admin/providers/connections/${id}/test`, {
      method: 'POST',
    })
    const data = await res.json()
    if (data.success) {
      toast.success(`Connection OK: ${data.message || 'working'}`)
    } else {
      toast.error(`Failed: ${data.error}`)
    }
  } catch (err) {
    toast.error(`Error: ${err.message}`)
  } finally {
    setTesting(null)
  }
}, [])
```

**Wat het doet**:
1. POST naar `/api/admin/providers/connections/:id/test`
2. Server-side: decrypt credential, doe lightweight API call naar provider (bv. `GET /v1/models`)
3. Return success/failure + message
4. Toast feedback

**Verschil met `GET /api/auth/provider/test`** (uit onboarding): die test een **key die nog niet opgeslagen is**. Hier testen we een **bestaande** connection op basis van ID.

## Priority reorder

**Endpoint**: `PATCH /api/admin/providers/connections/:id/priority` (bestaat volgens `find` output eerder).

Wordt gebruikt wanneer admin wil wijzigen welke connection eerder wordt geprobeerd:

```typescript
await fetch(`/api/admin/providers/connections/${id}/priority`, {
  method: 'PATCH',
  body: JSON.stringify({ priority: newPriority })
})
```

**Let op**: zoals gedocumenteerd in `../01-provider-layer/auth-profiles.md`, wordt `priority` **niet** gebruikt in de eigenlijke sort logic van `resolveProviderCredentialOrder` — alleen in de initial Prisma `orderBy`. Dus de priority update heeft **weinig effect** tenzij je meerdere credentials hebt van **dezelfde authType** met **identieke lastUsed**.

## Eligibility reasons

Display mapping (pseudo):

| `eligibilityReason` | Display |
|---|---|
| `ok` | 🟢 Eligible |
| `inactive` | 🔴 Inactive (admin disabled) |
| `missing_credential` | 🔴 No credential |
| `cooldown` | 🟡 In cooldown (tot 2026-04-09 15:00) |

Visueel feedback voor admin waarom een credential niet gebruikt wordt.

## Cooldown display

```typescript
{conn.cooldownUntil && (
  <div className="text-red-500 text-sm">
    In cooldown tot {new Date(conn.cooldownUntil).toLocaleString()}
  </div>
)}
```

Gebruikt `toLocaleString()` voor locale-aware date formatting.

## Error count display

```typescript
{conn.errorCount > 0 && (
  <Badge variant="destructive">
    {conn.errorCount} error{conn.errorCount !== 1 ? 's' : ''}
  </Badge>
)}
```

Geeft admin een snelle indicatie welke connections flappy zijn.

## Filter opties (vermoedelijk)

Admin UI patterns vaak hebben filters:
- Filter op provider
- Filter op authType (OAuth vs API key)
- Filter op eligibility (alleen problematische tonen)
- Sort op lastUsed, errorCount, etc.

Niet geverifieerd in deze sessie of deze filters er zijn, maar gezien de scope (206 regels voor deze sectie) is enige filtering waarschijnlijk.

## File:line reference

| Item | File:line |
|---|---|
| `ConnectionSection` component | `ai-provider-tab.tsx:276-481` |
| `testConnection` function | `:293+` |
| Data fetch logic | `:280+` |
| Per-connection render | `:400+` (approx) |
