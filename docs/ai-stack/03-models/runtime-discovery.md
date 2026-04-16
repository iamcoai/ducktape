# Runtime Model Discovery

Hoe COCREATORS modellen ophaalt van providers op runtime (in plaats van hardcoded). **Alleen geïmplementeerd voor OpenRouter**. Directe providers gebruiken hardcoded catalogs.

## De uitzondering: OpenRouter

`/api/admin/openrouter/models/route.ts` heeft twee functies:
- **GET** — fetcht `/v1/models` van OpenRouter, merged met ModelConfig DB, cacht 5 minuten
- **POST** — smart sync die ALL modellen ophaalt en de ModelConfig tabel herbouwt

### GET implementatie (regel 32-170)

```typescript
// In-memory cache
let modelsCache: { data: OpenRouterModel[]; timestamp: number } | null = null
const CACHE_TTL = 5 * 60 * 1000 // 5 minutes

export async function GET() {
  try {
    // Get API key uit DB of env
    let apiKey = process.env.OPENROUTER_API_KEY || ''
    const stored = await prisma.appSettings.findUnique({
      where: { key: 'openrouter_api_key' },
    })
    if (stored) {
      try { apiKey = decrypt(stored.value) } catch { /* use env */ }
    }
    
    // Cache check
    let models: OpenRouterModel[] = []
    const now = Date.now()
    
    if (modelsCache && now - modelsCache.timestamp < CACHE_TTL) {
      models = modelsCache.data
    } else if (apiKey) {
      try {
        const res = await fetch('https://openrouter.ai/api/v1/models', {
          headers: { Authorization: `Bearer ${apiKey}` },
        })
        if (res.ok) {
          const json = await res.json()
          models = json.data || []
          modelsCache = { data: models, timestamp: now }
        }
      } catch (e) {
        console.error('[Models Fetch]', e)
        if (modelsCache) models = modelsCache.data  // Stale cache fallback
      }
    }
    
    // Merge met local ModelConfig
    const configs = await prisma.modelConfig.findMany()
    const configMap = new Map(configs.map((c) => [c.modelId, c]))
    
    // Premium labs voor sort priority
    const PREMIUM_LABS = [
      { prefix: 'anthropic/', label: 'Anthropic', priority: 1 },
      { prefix: 'openai/', label: 'OpenAI', priority: 2 },
      { prefix: 'x-ai/', label: 'xAI (Grok)', priority: 3 },
      { prefix: 'google/', label: 'Google', priority: 4 },
      { prefix: 'mistralai/', label: 'Mistral', priority: 5 },
    ]
    
    function getLabInfo(modelId: string) {
      for (const lab of PREMIUM_LABS) {
        if (modelId.startsWith(lab.prefix)) {
          return { tier: 'premium' as const, lab: lab.label, priority: lab.priority }
        }
      }
      return { tier: 'open-source' as const, lab: modelId.split('/')[0], priority: 99 }
    }
    
    const RECOMMENDED = [
      'anthropic/claude-opus-4.6',
      'openai/gpt-5.4',
      'x-ai/grok-4.20-beta',
    ]
    const recommendedSet = new Set(RECOMMENDED)
    
    // Merge in model objects met lab/tier/recommended info + local config
    const merged = models.map((m) => {
      const config = configMap.get(m.id)
      const labInfo = getLabInfo(m.id)
      return {
        id: m.id,
        name: m.name,
        description: m.description || '',
        contextLength: m.context_length,
        pricing: {
          prompt: m.pricing?.prompt || '0',
          completion: m.pricing?.completion || '0',
        },
        maxCompletionTokens: m.top_provider?.max_completion_tokens || null,
        modality: m.architecture?.modality || 'text',
        tier: labInfo.tier,
        lab: labInfo.lab,
        labPriority: labInfo.priority,
        recommended: recommendedSet.has(m.id),
        enabled: config?.enabled ?? false,
        isDefault: config?.isDefault ?? false,
        displayName: config?.displayName ?? null,
        maxTokensLimit: config?.maxTokensLimit ?? null,
        temperatureDefault: config?.temperatureDefault ?? null,
      }
    })
    
    // Curation filter
    const curated = merged.filter((m) => {
      if (m.recommended) return true
      if (m.enabled) return true
      if (m.tier !== 'premium') return false
      if (m.id.includes(':free')) return false
      if (m.id.includes('/tts') || m.id.includes('/dall-e') || m.id.includes('-realtime')) return false
      if (m.id.includes('-audio') || m.id.includes('-image') || m.id.includes('/o1') || m.id.includes('/o3')) return false
      const outPrice = parseFloat(m.pricing.completion)
      if (isNaN(outPrice) || outPrice === 0) return false
      return true
    })
    
    // Sort: recommended first → default → enabled → premium by lab priority → rest
    curated.sort((a, b) => {
      if (a.recommended && !b.recommended) return -1
      if (!a.recommended && b.recommended) return 1
      if (a.isDefault && !b.isDefault) return -1
      if (!a.isDefault && b.isDefault) return 1
      if (a.enabled && !b.enabled) return -1
      if (!a.enabled && b.enabled) return 1
      if (a.tier === 'premium' && b.tier !== 'premium') return -1
      if (a.tier !== 'premium' && b.tier === 'premium') return 1
      if (a.labPriority !== b.labPriority) return a.labPriority - b.labPriority
      return a.name.localeCompare(b.name)
    })
    
    return NextResponse.json({
      models: curated,
      total: merged.length,
      shown: curated.length,
      enabled: merged.filter((m) => m.enabled).length,
    })
  } catch (error) {
    console.error('[OpenRouter Models]', error)
    return NextResponse.json({ error: 'Failed to fetch models' }, { status: 500 })
  }
}
```

### Waarom dit relatief geavanceerd is

Deze route doet meer dan puur "fetch from API":

1. **TTL cache in memory** — 5 minuten. Voorkomt dat admin UI elke refresh het volledige OpenRouter models endpoint aanroept (kan traag zijn).

2. **Stale cache fallback** — als de fetch faalt (network error, OpenRouter down), wordt de oude cache gebruikt in plaats van te crashen.

3. **Merge met local config** — elk model wordt verrijkt met ModelConfig velden (`enabled`, `isDefault`, `displayName`, etc.).

4. **Tier classification** — premium labs (Anthropic, OpenAI, xAI, Google, Mistral) worden herkend via prefix match en gesorteerd voorop.

5. **Curation filter** — filtert "niche" modellen eruit:
   - Skip `:free` variants
   - Skip TTS / DALL-E / realtime / audio / image models
   - Skip o1/o3 reasoning models
   - Skip modellen met price 0 (gratis tiers, minder betrouwbaar)
   - Behalve als admin ze expliciet enabled heeft of ze in de recommended lijst staan

6. **Smart sort** — recommended → default → enabled → premium → lab priority → alphabetical. Dit zorgt dat de UI de meest relevante modellen boven toont.

## Waarom het niet voor directe providers werkt

De implementatie is **specifiek voor OpenRouter**:
- Fetcht `openrouter.ai/api/v1/models` — Anthropic/OpenAI/Google directe API's hebben hun eigen `/v1/models` endpoints met andere response formats
- Cache is één instantie — zou moeten splitsen per provider
- Pricing parse verwacht OpenRouter format (`pricing.prompt`, `pricing.completion`) — directe providers gebruiken verschillende formats

**Om dit voor Anthropic te doen** zou je een tweede fetcher moeten schrijven die:
```typescript
GET https://api.anthropic.com/v1/models
Authorization: x-api-key ${apiKey}
```
En de response parsen naar COCREATORS's interne ModelDefinition format. Niet complex, maar moet per provider apart.

**Gap**: voor de 13 directe providers (niet OpenRouter) wordt de `registry.ts` hardcoded lijst gebruikt. Nieuwe modellen verschijnen pas na een code push.

## De 5-minuten cache gedrag

```typescript
let modelsCache: { data: OpenRouterModel[]; timestamp: number } | null = null
const CACHE_TTL = 5 * 60 * 1000
```

**Scope**: in-memory per Next.js process. In Docker met meerdere instances: elke instance heeft eigen cache. Bij PM2 reload: cache wordt cleared.

**Geen expliciete invalidation** — alleen TTL. Als admin een POST smart sync doet wordt de cache **wel** bijgewerkt (regel 207: `modelsCache = { data: allModels, timestamp: Date.now() }`).

**Geen stale-while-revalidate** — een fetch die binnen TTL komt krijgt oude data en wacht tot TTL verloopt voor de volgende fetch. Voor model lijsten is dit acceptabel (ze wijzigen zelden).

## Wanneer dit aangeroepen wordt

| Caller | Scenario |
|---|---|
| Admin `/admin` AI Provider tab → Models sectie | User opent de models sectie — eerste fetch triggered cache fill |
| Admin "Refresh" button in Models sectie | Forceert cache bypass → nieuwe fetch |
| Admin "Smart Sync" button | POST → clean slate rebuild van ModelConfig |
| Chat model selector | Niet direct — die gebruikt `/api/models` die alleen enabled modellen uit ModelConfig leest |

Merk op: **chat users krijgen de runtime-discovered lijst niet direct**. Ze zien alleen modellen die admin heeft enabled. Dus als OpenRouter morgen 10 nieuwe Claude modellen uitbrengt, verschijnen ze pas in de chat UI als admin een smart sync doet + enabled erop drukt.

## File:line reference

| Item | File:line |
|---|---|
| `modelsCache` declaratie | `api/admin/openrouter/models/route.ts:6-7` |
| `CACHE_TTL` constante | `api/admin/openrouter/models/route.ts:7` |
| GET handler | `api/admin/openrouter/models/route.ts:32-170` |
| OpenRouter fetch | `api/admin/openrouter/models/route.ts:51-54` |
| Cache hit/miss logic | `api/admin/openrouter/models/route.ts:47-64` |
| Merge met ModelConfig | `api/admin/openrouter/models/route.ts:67-68, 101-125` |
| Premium labs hardcoded | `api/admin/openrouter/models/route.ts:71-77` |
| Recommended set hardcoded | `api/admin/openrouter/models/route.ts:89-94` |
| Curation filter | `api/admin/openrouter/models/route.ts:129-141` |
| Smart sort | `api/admin/openrouter/models/route.ts:144-155` |
| POST smart sync | `api/admin/openrouter/models/route.ts:186-278` |
| Smart sync cache update | `api/admin/openrouter/models/route.ts:207` |
