# ModelsSection

Regel 482-774 in `ai-provider-tab.tsx` (~290 regels). Het grootste stuk van de admin tab. Beheert de **model catalog** — welke modellen zijn beschikbaar, welke zijn enabled voor chat, wat is de default.

## Doel

Admin bekijkt alle beschikbare modellen (van OpenRouter + directe providers) en bepaalt welke enabled zijn voor gebruikers om te selecteren in de chat dropdown.

## Data source

`GET /api/admin/openrouter/models` — de runtime discovery endpoint met 5-min TTL cache (zie `../03-models/runtime-discovery.md`).

Returnt:
```typescript
{
  models: Array<{
    id: string
    name: string
    description: string
    contextLength: number
    pricing: { prompt: string; completion: string }
    maxCompletionTokens: number | null
    modality: string
    tier: 'premium' | 'open-source'
    lab: string
    labPriority: number
    recommended: boolean
    enabled: boolean
    isDefault: boolean
    displayName: string | null
    maxTokensLimit: number | null
    temperatureDefault: number | null
  }>,
  total: number,    // Totaal aantal van OpenRouter
  shown: number,    // Na curation filter
  enabled: number,  // Aantal currently enabled
}
```

## State

```typescript
const [models, setModels] = useState<ModelData[]>([])
const [loading, setLoading] = useState(true)
const [syncing, setSyncing] = useState(false)
const [filter, setFilter] = useState<'all' | 'enabled' | 'recommended'>('all')
const [searchQuery, setSearchQuery] = useState('')
```

## `formatPrice` helper — regel 588

```typescript
const formatPrice = (priceStr: string) => {
  const num = parseFloat(priceStr)
  if (isNaN(num) || num === 0) return '—'
  // Convert from per-token to per-1M-tokens for display
  return `$${(num * 1_000_000).toFixed(2)} / 1M`
}
```

**Belangrijk**: OpenRouter returnt pricing als per-token (bv. `"0.000015"` = $15 per 1M). De formatter vermenigvuldigt met 1_000_000 voor user-vriendelijke display `"$15.00 / 1M"`.

## UI layout

```
┌────────────────────────────────────────────────────────────────┐
│  Models                                                    [Sync]│
│                                                                   │
│  Filter: [ All ▾ ] Search: [ search modellen...        ]       │
│                                                                   │
│  ─── Recommended ─────────────────────────────────────          │
│  ⭐ [✓] anthropic/claude-opus-4.6    Claude Opus 4.6           │
│         Anthropic • $15/1M in • $75/1M out • 200K ctx          │
│         [Default] Display: "Claude Opus"  Max tokens: 8192      │
│                                                                   │
│  ⭐ [✓] openai/gpt-5.4                GPT-5.4                  │
│         OpenAI • $5/1M in • $15/1M out • 128K ctx              │
│                                                                   │
│  ⭐ [ ] x-ai/grok-4.20-beta           Grok 4.20                 │
│         xAI • $3/1M in • $15/1M out • 128K ctx                 │
│                                                                   │
│  ─── Premium ────────────────────────────────────────            │
│  [✓] anthropic/claude-sonnet-4        Claude Sonnet 4           │
│         Anthropic • $3/1M in • $15/1M out                       │
│                                                                   │
│  [ ] google/gemini-2.5-pro            Gemini 2.5 Pro            │
│         Google • $1.25/1M in • $5/1M out                        │
│                                                                   │
│  ... (meer)                                                       │
└────────────────────────────────────────────────────────────────┘
```

## Acties

### Toggle enable/disable

```typescript
const toggleModel = async (modelId: string, enabled: boolean) => {
  // Optimistic update
  setModels(prev => prev.map(m => m.id === modelId ? { ...m, enabled } : m))
  try {
    await fetch('/api/admin/openrouter/models/config', {
      method: 'POST',
      body: JSON.stringify({ modelId, enabled })
    })
    toast.success(enabled ? 'Model enabled' : 'Model disabled')
  } catch (err) {
    // Revert
    setModels(prev => prev.map(m => m.id === modelId ? { ...m, enabled: !enabled } : m))
    toast.error(err.message)
  }
}
```

Optimistic update pattern — UI updated eerst, dan API call, revert bij failure.

### Set default

```typescript
const setDefault = async (modelId: string) => {
  setModels(prev => prev.map(m => ({
    ...m,
    isDefault: m.id === modelId
  })))
  try {
    await fetch('/api/admin/openrouter/models/config', {
      method: 'POST',
      body: JSON.stringify({ modelId, isDefault: true })
    })
    // Ook AppSettings update
    toast.success('Default model gewijzigd')
  } catch (err) {
    // Revert
    toast.error(err.message)
  }
}
```

**Enforcement**: server-side zorgt dat slechts één model `isDefault: true` heeft. De UI logic zet lokaal eerst alle andere op false.

### Smart Sync

```typescript
const handleSync = async () => {
  setSyncing(true)
  try {
    const res = await fetch('/api/admin/openrouter/models', {
      method: 'POST',
      body: JSON.stringify({ autoEnableIds: [] })
    })
    const data = await res.json()
    toast.success(`Synced ${data.synced} models, ${data.newlyEnabled} newly enabled`)
    await loadModels()  // Refresh
  } catch (err) {
    toast.error(err.message)
  } finally {
    setSyncing(false)
  }
}
```

**Effect**: triggert de `POST /api/admin/openrouter/models/route.ts` smart sync — wipe all, re-fetch van OpenRouter, enable alleen de hardcoded RECOMMENDED set.

**Waarschuwing**: dit is **destructief**. Admin verliest alle manual enables. De UI zou een confirm dialog moeten tonen maar doet dat vermoedelijk niet (niet geverifieerd in deze sessie).

### Display name edit

Per model kan admin een custom `displayName` zetten die het model's originele naam overschrijft in de chat UI.

```typescript
const updateDisplayName = async (modelId: string, displayName: string) => {
  await fetch('/api/admin/openrouter/models/config', {
    method: 'POST',
    body: JSON.stringify({ modelId, displayName })
  })
}
```

### Max tokens limit

Admin kan per model een `maxTokensLimit` zetten die de completion length beperkt.

```typescript
const updateMaxTokens = async (modelId: string, maxTokensLimit: number | null) => {
  await fetch('/api/admin/openrouter/models/config', {
    method: 'POST',
    body: JSON.stringify({ modelId, maxTokensLimit })
  })
}
```

**Use case**: voorkomen dat users per ongeluk een 100K token response genereren met een duur model.

### Temperature default

Per model een default temperature. Wordt gebruikt door chat routes als initial value.

## Filter en search

```typescript
const filteredModels = useMemo(() => {
  return models.filter(m => {
    if (filter === 'enabled' && !m.enabled) return false
    if (filter === 'recommended' && !m.recommended) return false
    if (searchQuery && !m.id.toLowerCase().includes(searchQuery.toLowerCase()) 
                    && !m.name.toLowerCase().includes(searchQuery.toLowerCase())) return false
    return true
  })
}, [models, filter, searchQuery])
```

3 filters: all / enabled / recommended. Plus text search op ID en name.

## Grouping in UI

Modellen worden getoond gegroepeerd:

1. **Recommended** — gemarkeerd met ⭐, altijd bovenaan
2. **Default** — het currently set default model (met "Default" badge)
3. **Enabled** — alle andere enabled modellen
4. **Premium** — disabled maar premium lab
5. **Open-source** — disabled, open-source labs (DeepSeek, Qwen, etc.)

De sorting is gebaseerd op `labPriority` uit de GET endpoint.

## Pricing berekening

De pricing display gebruikt `formatPrice()`:

```typescript
<div>
  {model.lab} • {formatPrice(model.pricing.prompt)} in • {formatPrice(model.pricing.completion)} out • {(model.contextLength / 1000).toFixed(0)}K ctx
</div>
```

**Bronnen van pricing**:
- Primary: `model.pricing.prompt` / `.completion` uit OpenRouter API response
- Formatter: per-token → per-1M tokens display
- **Let op**: deze waarden worden **niet** in de COCREATORS DB opgeslagen. Ze zijn alleen voor display. De actuele cost berekening voor billing gebruikt de 3 gedupliceerde tables (zie `../03-models/pricing.md` — audit bottleneck #1).

## Observaties

### Sterke punten

✅ **Runtime discovery** — up-to-date model lijst van OpenRouter
✅ **Display name override** — custom naming per model
✅ **Max tokens limit** — safety against runaway costs
✅ **Smart sync** — curated subset enablen in één klik
✅ **Optimistic updates** — responsive UI
✅ **Grouping** — recommended → premium → open-source ordering

### Zwakke punten

❌ **Geen confirm voor smart sync** — destructief zonder warning
❌ **Geen bulk enable/disable** — admin moet per model klikken
❌ **Geen per-provider view** — zou handig zijn om alleen Anthropic modellen te zien
❌ **Pricing niet consistent met backend** — display pricing komt van OpenRouter, billing pricing uit gedupliceerde hardcoded tables
❌ **Geen "test this model"** knop — admin kan model niet snel testen voor enablen
❌ **Geen usage per model** — zie UsageSection voor die data, niet inline hier

## File:line reference

| Item | File:line |
|---|---|
| `ModelsSection` component | `ai-provider-tab.tsx:482-774` |
| `formatPrice` helper | `:588` |
| State init | `:484+` |
| Load models fetch | `:500+` (approx) |
| Toggle enable handler | (regel niet exact bekend) |
| Smart sync handler | `:550+` (approx) |
| Filter logic | `:600+` (approx) |
| Render loop | `:650+` (approx) |
| Backend: runtime discovery | `api/admin/openrouter/models/route.ts:32-170` |
| Backend: smart sync | `api/admin/openrouter/models/route.ts:186-278` |
| Backend: per-model config | `api/admin/openrouter/models/config/route.ts` |
