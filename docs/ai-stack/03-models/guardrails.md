# Guardrails — `lib/openrouter-config.ts::checkGuardrails`

Het veiligheids / access control systeem dat AI calls blokkeert op basis van 6 regels. 99 regels code (`checkGuardrails` functie alleen).

## Het volledige `checkGuardrails()`

Uit `lib/openrouter-config.ts:79-177`:

```typescript
export async function checkGuardrails(
  userId: string,
  model: string
): Promise<{ allowed: boolean; reason?: string }> {
  // Load guardrails config uit AppSettings
  const setting = await prisma.appSettings.findUnique({
    where: { key: 'openrouter_guardrails' },
  })
  
  if (!setting) return { allowed: true }
  
  let config
  try {
    config = JSON.parse(setting.value)
  } catch {
    return { allowed: true }
  }
  
  // Load user info
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      aiEnabled: true,
      aiModelAllowlist: true,
      aiBudgetOverride: true,
    },
  })
  
  if (!user) return { allowed: false, reason: 'User not found' }
  if (!user.aiEnabled) return { allowed: false, reason: 'AI access disabled for your account' }
  
  // Check model allowlist (per role)
  const isAdmin = user.role === 'ADMIN'
  const allowlist = isAdmin ? config.modelAllowlistAdmin : config.modelAllowlistUser
  
  if (allowlist && allowlist.length > 0 && !allowlist.includes('*')) {
    if (!allowlist.includes(model)) {
      return { allowed: false, reason: `Model ${model} is not available for your role` }
    }
  }
  
  // Check per-user model allowlist
  if (user.aiModelAllowlist) {
    const userModels = user.aiModelAllowlist.split(',').filter(Boolean)
    if (userModels.length > 0 && !userModels.includes(model)) {
      return { allowed: false, reason: `Model ${model} is not in your allowed models` }
    }
  }
  
  // Check global monthly budget
  if (config.globalMonthlyBudget) {
    const monthStart = new Date()
    monthStart.setDate(1)
    monthStart.setHours(0, 0, 0, 0)
    
    const monthSpend = await prisma.usageLog.aggregate({
      where: { createdAt: { gte: monthStart } },
      _sum: { cost: true },
    })
    
    if ((monthSpend._sum.cost ?? 0) >= config.globalMonthlyBudget) {
      return { allowed: false, reason: 'Global monthly budget exceeded' }
    }
  }
  
  // Check per-user monthly budget
  const userBudget = user.aiBudgetOverride ?? config.perUserMonthlyBudget
  if (userBudget) {
    const monthStart = new Date()
    monthStart.setDate(1)
    monthStart.setHours(0, 0, 0, 0)
    
    const userMonthSpend = await prisma.usageLog.aggregate({
      where: { userId, createdAt: { gte: monthStart } },
      _sum: { cost: true },
    })
    
    if ((userMonthSpend._sum.cost ?? 0) >= userBudget) {
      return { allowed: false, reason: 'Your monthly AI budget has been exceeded' }
    }
  }
  
  // Check per-user daily request limit
  if (config.perUserDailyRequests) {
    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)
    
    const todayCount = await prisma.usageLog.count({
      where: { userId, createdAt: { gte: todayStart } },
    })
    
    if (todayCount >= config.perUserDailyRequests) {
      return { allowed: false, reason: 'Daily request limit reached' }
    }
  }
  
  return { allowed: true }
}
```

## De 6 regels (in volgorde van check)

### 1. User bestaat

```typescript
if (!user) return { allowed: false, reason: 'User not found' }
```

Defensive check. Een user ID die niet bestaat (verwijderd, corrupt) wordt direct geweigerd.

### 2. `user.aiEnabled`

```typescript
if (!user.aiEnabled) return { allowed: false, reason: 'AI access disabled for your account' }
```

Admin kan per user AI access disabelen via `User.aiEnabled = false`. Handig voor suspended accounts zonder de account zelf te verwijderen.

### 3. Role-based model allowlist

```typescript
const allowlist = isAdmin ? config.modelAllowlistAdmin : config.modelAllowlistUser

if (allowlist && allowlist.length > 0 && !allowlist.includes('*')) {
  if (!allowlist.includes(model)) {
    return { allowed: false, reason: `Model ${model} is not available for your role` }
  }
}
```

**Twee allowlists** in de guardrails config:
- `modelAllowlistAdmin` — voor ADMIN role users
- `modelAllowlistUser` — voor normal USER role

Beide zijn arrays van model IDs. Als een allowlist **`'*'`** bevat: wildcard, alle modellen toegestaan. Als leeg of niet gedefinieerd: geen allowlist actief (alles toegestaan). Anders: model moet exact in de lijst staan.

Gebruikelijk patroon:
- Admin: `['*']` — alles
- User: `['anthropic/claude-opus-4.6', 'openai/gpt-4o', 'google/gemini-2.5-flash']` — specifieke set

### 4. Per-user model allowlist

```typescript
if (user.aiModelAllowlist) {
  const userModels = user.aiModelAllowlist.split(',').filter(Boolean)
  if (userModels.length > 0 && !userModels.includes(model)) {
    return { allowed: false, reason: `Model ${model} is not in your allowed models` }
  }
}
```

**Per-user override**. `User.aiModelAllowlist` is een comma-separated string op het User model. Als gezet: user kan alleen deze specifieke modellen gebruiken, ook al zou de role allowlist meer toestaan.

**Use case**: marketing team member mag alleen goedkope modellen gebruiken, ongeacht dat alle Users in principe wel Claude Opus mogen.

**Let op**: een lege string `""` → `filter(Boolean)` geeft lege array → check is skipped. Als je wilt dat "geen modellen toegestaan" valide state is, moet je een expliciete waarde zoals `"none"` gebruiken en dat handhaven.

### 5. Global monthly budget

```typescript
if (config.globalMonthlyBudget) {
  const monthStart = /* 1e van deze maand */
  const monthSpend = await prisma.usageLog.aggregate({
    where: { createdAt: { gte: monthStart } },
    _sum: { cost: true },
  })
  
  if ((monthSpend._sum.cost ?? 0) >= config.globalMonthlyBudget) {
    return { allowed: false, reason: 'Global monthly budget exceeded' }
  }
}
```

Som van alle `UsageLog.cost` in de huidige maand. Als ≥ budget: blokkeren. Dit is de **totale** spend over alle users.

**Kosten**: elke call doet een `prisma.usageLog.aggregate` — met index op `createdAt` is dit O(log N) voor de current month rows.

### 6. Per-user monthly budget

```typescript
const userBudget = user.aiBudgetOverride ?? config.perUserMonthlyBudget
if (userBudget) {
  // ... aggregate voor deze user deze maand
  if ((userMonthSpend._sum.cost ?? 0) >= userBudget) {
    return { allowed: false, reason: 'Your monthly AI budget has been exceeded' }
  }
}
```

**Hierarchy**:
1. `User.aiBudgetOverride` — als gezet, gebruikt deze
2. `config.perUserMonthlyBudget` — anders deze default

Admin kan dus globaal $50/maand per user instellen, maar voor een specifieke user override naar $200/maand.

### 7. Per-user daily request limit

```typescript
if (config.perUserDailyRequests) {
  const todayStart = /* midnight */
  const todayCount = await prisma.usageLog.count({
    where: { userId, createdAt: { gte: todayStart } },
  })
  
  if (todayCount >= config.perUserDailyRequests) {
    return { allowed: false, reason: 'Daily request limit reached' }
  }
}
```

**Count**, niet sum. Aantal AI calls per user per dag. Handig tegen misbruik of per-user API abuse.

## Guardrails config schema

De `AppSettings["openrouter_guardrails"]` is een JSON string met:

```typescript
interface GuardrailsConfig {
  modelAllowlistAdmin?: string[]        // bv. ['*'] of ['openai/gpt-4o', ...]
  modelAllowlistUser?: string[]         // bv. ['openai/gpt-4o-mini', 'google/gemini-2.0-flash']
  globalMonthlyBudget?: number          // USD, bv. 1000
  perUserMonthlyBudget?: number         // USD, bv. 50
  perUserDailyRequests?: number         // Count, bv. 100
  // Mogelijk nog meer velden die ik niet heb gezien
}
```

Wordt beheerd via admin UI (GuardrailsSection in `ai-provider-tab.tsx:1347+`).

## Waar wordt `checkGuardrails()` aangeroepen

Grep:

```
$ grep -r "checkGuardrails" app/src/
```

Typische call sites:
- `/api/chat/[id]/stream/route.ts:96-102` — **primair** chat endpoint
- `/api/agents/[id]/execute/route.ts:49-55` — agent execution

**Niet aangeroepen in**:
- `cocreatie-cli/server.js` — daemon doet **geen guardrails check**. Admin chat via daemon omzeilt volledig de guardrails.
- `lib/wiki/maintainer.ts` — wiki maintainer agent roept niet `checkGuardrails` aan
- `lib/heartbeat-service.ts` — heartbeat runs bypass guardrails

Dit is een **consistentie probleem**: guardrails werken alleen voor de web-gated paths (user chat + ad-hoc agent execute). De daemon en achtergrond services omzeilen het volledig.

## HTTP response bij blokkering

```typescript
// In /api/chat/[id]/stream/route.ts (pseudo):
const guardrailCheck = await checkGuardrails(session.user.id, agent.model)
if (!guardrailCheck.allowed) {
  return new Response(JSON.stringify({ error: guardrailCheck.reason }), {
    status: 403,
    headers: { 'Content-Type': 'application/json' },
  })
}
```

**HTTP 403 Forbidden** + reason string in body. Frontend `useChat` krijgt een error event en toont een bericht.

## Zwakheden

### 1. Cost hangt af van welke pricing table wordt gebruikt

Zie `pricing.md`. De 3 gedupliceerde pricing tables betekenen dat `UsageLog.cost` inconsistent kan zijn afhankelijk van welke route de call deed. Guardrails doen een simple `_sum.cost` aggregate, vertrouwend dat de cost waarden correct zijn. Als ze niet correct zijn, blokkeert guardrails verkeerd.

### 2. Geen real-time budget enforcement

Budget wordt gecheckt **voor** de call. Na de call wordt de cost gelogd. Als een enkele call een groot bedrag kost (bv. lange context met duur model), kan een user net onder budget zijn bij de check maar ver over budget na de call. Geen token-level cost prediction.

### 3. Config is JSON string, geen typed schema

`AppSettings["openrouter_guardrails"]` is vrije JSON. Als admin een typefout maakt (`modelAllowlistUser` ipv `modelAllowlistUsers`), wordt het veld stilzwijgend ongebruikt. Geen validation.

### 4. Hardcoded fallback: als setting niet bestaat → `allowed: true`

```typescript
if (!setting) return { allowed: true }
```

**Fail-open**. Als een admin per ongeluk de guardrails setting verwijdert, zijn er **geen** restrictions meer. Voor security zou fail-closed (`allowed: false`) veiliger zijn, of tenminste een warning log.

### 5. Per-user allowlist is comma-separated string

Moeilijk te parsen, geen nesting, geen escaping. Als een model ID ooit een komma bevat, breekt dit.

### 6. Month start berekening per call

```typescript
const monthStart = new Date()
monthStart.setDate(1)
monthStart.setHours(0, 0, 0, 0)
```

Bij elke check wordt dit opnieuw berekend. Nauwelijks merkbare performance hit, maar kan worden gecached of als helper gefactoreerd.

### 7. Geen timezone aware

`setHours(0, 0, 0, 0)` is in server local time. Voor een workspace in NL maar server in UTC is "midnight" dus niet de user's midnight. Voor budget tracking niet kritiek maar wel onzuiver.

### 8. Geen rate limiting — alleen daily count

Je kunt 99 calls per dag doen en dan 1 call per uur verspreid over de overgebleven 23 uur. Geen burst protection. Een kwaadwillende user kan ook gewoon 100 calls in 1 seconde doen tot de teller bij 100 is.

## Admin UI sectie

De `GuardrailsSection` in `ai-provider-tab.tsx:1347-1666` beheert de guardrails config. Pseudo-structuur:

```
Guardrails Section
├── Model Allowlist (Admin) — checkbox lijst van enabled modellen
├── Model Allowlist (User)  — checkbox lijst, subset van admin allowlist
├── Global Monthly Budget   — number input USD
├── Per-user Monthly Budget — number input USD (default for all users)
├── Per-user Daily Requests — number input count
└── Save button → POST /api/admin/openrouter/guardrails
```

## File:line reference

| Item | File:line |
|---|---|
| `checkGuardrails` functie | `lib/openrouter-config.ts:79-177` |
| 6 checks sequentieel | `lib/openrouter-config.ts:108-173` |
| Fail-open bij ontbrekende setting | `lib/openrouter-config.ts:88` |
| aiEnabled check | `lib/openrouter-config.ts:109` |
| Role allowlist | `lib/openrouter-config.ts:112-119` |
| Per-user allowlist | `lib/openrouter-config.ts:122-127` |
| Global budget | `lib/openrouter-config.ts:130-143` |
| User budget | `lib/openrouter-config.ts:146-160` |
| Daily requests | `lib/openrouter-config.ts:163-174` |
| Admin UI Guardrails section | `admin/ai-provider-tab.tsx:1347` |
