# GuardrailsSection

Regel 1347-1666 in `ai-provider-tab.tsx` (~320 regels). Beheert de **veiligheids + access control regels** die AI calls blokkeren of toestaan.

## Doel

Admin configureert:
- Welke modellen admin mogen gebruiken (modelAllowlistAdmin)
- Welke modellen normale users mogen gebruiken (modelAllowlistUser)
- Globaal maandelijks budget (USD)
- Per-user maandelijks budget (USD)
- Per-user dagelijks request limit (count)

Deze config wordt door `checkGuardrails()` in `lib/openrouter-config.ts:79-177` gecontroleerd bij elke chat call.

Zie `../03-models/guardrails.md` voor de backend logic.

## Data source

`GET /api/admin/openrouter/guardrails` returnt de `AppSettings["openrouter_guardrails"]` JSON:

```typescript
interface GuardrailsConfig {
  modelAllowlistAdmin?: string[]      // bv. ['*'] of ['openai/gpt-4o', ...]
  modelAllowlistUser?: string[]       // bv. ['anthropic/claude-haiku', ...]
  globalMonthlyBudget?: number        // USD
  perUserMonthlyBudget?: number       // USD
  perUserDailyRequests?: number       // count
}
```

## UI layout

```
┌─────────────────────────────────────────────────────────────┐
│  Guardrails                                     [Save]      │
│                                                               │
│  ── Model Access ────────────────────────────────           │
│                                                               │
│  Admin allowlist:                                            │
│   Use wildcard: (•) Allow all models                        │
│                 ( ) Restrict to specific models             │
│                                                               │
│  User allowlist:                                             │
│   [✓] anthropic/claude-opus-4.6                              │
│   [✓] anthropic/claude-haiku-3.5                             │
│   [✓] openai/gpt-5.4                                         │
│   [ ] openai/gpt-4o                                           │
│   [ ] google/gemini-2.5-pro                                  │
│   [ ] x-ai/grok-4.20-beta                                    │
│   ...                                                          │
│                                                               │
│  ── Budget ──────────────────────────────────────            │
│                                                               │
│  Global monthly budget:       [ $1000      ] USD            │
│                                Max spend aller users combined│
│                                                               │
│  Per-user monthly budget:     [ $50        ] USD            │
│                                Default voor alle users       │
│                                                               │
│  ── Rate Limits ─────────────────────────────────           │
│                                                               │
│  Per-user daily requests:     [ 100        ] calls          │
│                                Max calls per user per dag    │
│                                                               │
│  [ Save Configuration ]                                      │
└─────────────────────────────────────────────────────────────┘
```

## Save flow

```typescript
const handleSave = async () => {
  await fetch('/api/admin/openrouter/guardrails', {
    method: 'POST',
    body: JSON.stringify(config)
  })
  toast.success('Guardrails updated')
}
```

POST naar backend → update de JSON in `AppSettings["openrouter_guardrails"]`.

## Model allowlist UI patterns

**Admin allowlist** is meestal simpel: `['*']` (alles toegestaan). Meeste setups zetten dit zo.

**User allowlist** is waar de echte configuratie gebeurt. UI pattern:

```typescript
const [enabledModels, setEnabledModels] = useState<ModelData[]>([])  // Uit ModelsSection
const [userAllowed, setUserAllowed] = useState<Set<string>>(new Set())

// Bij load:
useEffect(() => {
  fetch('/api/admin/openrouter/models')
    .then(r => r.json())
    .then(data => setEnabledModels(data.models.filter(m => m.enabled)))
}, [])

useEffect(() => {
  fetch('/api/admin/openrouter/guardrails')
    .then(r => r.json())
    .then(config => setUserAllowed(new Set(config.modelAllowlistUser || [])))
}, [])

const toggle = (modelId: string) => {
  setUserAllowed(prev => {
    const next = new Set(prev)
    if (next.has(modelId)) next.delete(modelId)
    else next.add(modelId)
    return next
  })
}
```

## Budget inputs

Number inputs met validation:

```typescript
<Input
  type="number"
  min="0"
  step="10"
  value={config.globalMonthlyBudget || ''}
  onChange={e => setConfig(prev => ({
    ...prev,
    globalMonthlyBudget: e.target.value ? parseFloat(e.target.value) : undefined
  }))}
  placeholder="No limit"
/>
```

Empty value → `undefined` → no check in `checkGuardrails()`. Non-empty → enforce.

## Wildcard pattern

Admin allowlist kan `'*'` zijn:

```typescript
if (allowlist.includes('*')) {
  // Allow everything
}
```

UI toont dit als radio button "Allow all" of een speciale "*" checkbox.

## Observaties

### Sterke punten

✅ **Alle guardrail velden** — allowlist, budget, limit
✅ **Per-role different config** — admin vs user allowlists
✅ **Wildcard support** — easy "allow everything"
✅ **JSON storage** — flexibele schema evolution

### Zwakke punten

❌ **Geen validation** — negative budgets, non-existent model IDs gaan door
❌ **Geen preview van effect** — "if I save this, wie wordt geblokkeerd?"
❌ **Per-user overrides** — moet in UserAccessSection, niet hier
❌ **Geen notification threshold** — "waarschuw bij 80% van budget"
❌ **Fail-open bij corrupt JSON** — als de JSON niet valid is, `checkGuardrails` returnt `allowed: true` → geen enforcement
❌ **Geen audit trail** — admin ziet niet wie de laatste wijziging heeft gedaan

### Gaps met audit bottlenecks

1. **Cost accuracy** — budget tracking hangt af van `UsageLog.cost` accuracy, die niet consistent is (zie audit bottleneck #1)
2. **Daemon omzeilt alles** — admin chat via daemon skipt guardrails volledig
3. **Rate limit is simple count** — geen burst protection, geen time-window based

## Config JSON voorbeeld

```json
{
  "modelAllowlistAdmin": ["*"],
  "modelAllowlistUser": [
    "anthropic/claude-opus-4.6",
    "anthropic/claude-haiku-3.5",
    "openai/gpt-5.4",
    "openai/gpt-4o-mini",
    "google/gemini-2.5-flash"
  ],
  "globalMonthlyBudget": 1000,
  "perUserMonthlyBudget": 50,
  "perUserDailyRequests": 100
}
```

Gemakkelijk handmatig te editen als admin in Prisma Studio (bv. via `cocreatie /db-studio`).

## File:line reference

| Item | File:line |
|---|---|
| `GuardrailsSection` component | `ai-provider-tab.tsx:1347-1666` |
| `checkGuardrails` backend | `lib/openrouter-config.ts:79-177` |
| AppSettings key | `openrouter_guardrails` |
| GET endpoint | `api/admin/openrouter/guardrails/route.ts` |
| POST endpoint | `api/admin/openrouter/guardrails/route.ts` |
