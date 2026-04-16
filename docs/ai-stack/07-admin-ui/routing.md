# RoutingSection

Regel 775-1099 in `ai-provider-tab.tsx` (~325 regels). Beheert de **OpenRouter routing configuration** — fallback models, provider order, ignore list, max price.

## Doel

Admin configureert hoe OpenRouter requests intern routeren:
- Welke providers binnen OpenRouter mogen gebruikt worden (`providerAllow`)
- Welke providers genegeerd moeten worden (`providerIgnore`)
- Fallback model chain voor wanneer primary faalt
- Data collection policy (privacy)
- Max price per token

**Let op**: dit is specifiek voor **OpenRouter** — het routeren binnen OpenRouter's infrastructuur. Voor directe providers heeft COCREATORS eigen routing (`provider-routing.ts`).

## Data source

`GET /api/admin/openrouter/routing` → returnt de `openrouter_routing_config` JSON uit `AppSettings`:

```typescript
{
  sort?: 'price' | 'throughput' | 'latency',
  providerOrder?: string[],     // bv. ['anthropic', 'openai']
  providerAllow?: string[],     // bv. ['anthropic', 'openai', 'google']
  providerIgnore?: string[],    // bv. ['azure', 'cohere']
  dataCollection?: 'allow' | 'deny',
  maxPrice?: { prompt: number, completion: number },
  fallbackModels?: string[],    // bv. ['openai/gpt-4o', 'google/gemini-2.5-flash']
}
```

## Backend helper

`getRoutingConfig()` in `lib/openrouter-config.ts:36-62`:

```typescript
export async function getRoutingConfig() {
  const setting = await prisma.appSettings.findUnique({
    where: { key: 'openrouter_routing_config' },
  })
  if (!setting) return null
  try {
    const config = JSON.parse(setting.value)
    // Build provider parameter voor OpenRouter
    const provider: Record<string, unknown> = {}
    if (config.sort) provider.sort = config.sort
    if (config.providerOrder?.length) provider.order = config.providerOrder
    if (config.providerAllow?.length) provider.only = config.providerAllow
    if (config.providerIgnore?.length) provider.ignore = config.providerIgnore
    if (config.dataCollection) provider.data_collection = config.dataCollection
    if (config.maxPrice) provider.max_price = config.maxPrice
    
    return {
      provider: Object.keys(provider).length > 0 ? provider : undefined,
      fallbackModels: config.fallbackModels || [],
    }
  } catch {
    return null
  }
}
```

De config wordt geparset en gemapt naar OpenRouter's `provider` parameter format (zie [OpenRouter provider routing docs](https://openrouter.ai/docs#provider-routing)).

## Bij chat call

In `/api/chat/[id]/stream/route.ts` (pseudo):

```typescript
const routing = await getRoutingConfig()
const openrouter = createOpenRouter({ apiKey })
const result = streamText({
  model: openrouter(modelId),
  messages,
  ...(routing?.provider && {
    experimental_providerMetadata: {
      openrouter: routing.provider
    }
  })
})
```

Via `experimental_providerMetadata` wordt de OpenRouter `provider` parameter meegegeven aan de call. OpenRouter gebruikt die om te bepalen welke backend provider te kiezen.

## UI elementen

### 1. Sort

```
Sort: [ Price ▾ ]
   Options: price / throughput / latency
```

Bepaalt hoe OpenRouter tussen providers kiest. Voor dezelfde model (bv. Claude Sonnet) zijn er vaak meerdere backends (direct Anthropic, AWS Bedrock, Google Vertex AI). De sort bepaalt welke eerst geprobeerd wordt.

### 2. Provider Allow

```
Allow only these providers: [ ]
  [+] Anthropic  [x]
  [+] OpenAI     [x]
  [+] Google     [x]
  [ Add provider ▾ ]
```

Als ingesteld: OpenRouter **alleen** deze providers gebruiken. Restricts de set volledig.

```typescript
const addProvider = () => {
  const providerName = prompt('Provider name?')
  if (providerName) {
    setConfig(prev => ({
      ...prev,
      providerAllow: [...(prev.providerAllow || []), providerName]
    }))
  }
}

const removeProvider = (p: string) => {
  setConfig(prev => ({
    ...prev,
    providerAllow: (prev.providerAllow || []).filter(x => x !== p)
  }))
}
```

Functions op regel 833-848. Gebruiken `prompt()` voor input — basic browser prompt, geen dialog.

### 3. Provider Ignore

```
Ignore these providers: [ ]
  [x] azure
  [x] deepinfra
  [ Add to ignore ▾ ]
```

Omgekeerde van allow: blacklist. Als een provider in `providerIgnore` staat, OpenRouter probeert hem nooit.

```typescript
const addIgnore = () => { /* prompt + add */ }
const removeIgnore = (p: string) => { /* filter out */ }
```

Functions op regel 850-864.

### 4. Fallback models

```
Fallback chain:
  1. openai/gpt-4o            [X]
  2. google/gemini-2.5-flash  [X]
  3. anthropic/claude-sonnet  [X]
  [+ Add fallback]
```

```typescript
const addFallback = () => {
  const modelId = prompt('Model ID (provider/model)?')
  if (modelId) {
    setConfig(prev => ({
      ...prev,
      fallbackModels: [...(prev.fallbackModels || []), modelId]
    }))
  }
}

const removeFallback = (model: string) => {
  setConfig(prev => ({
    ...prev,
    fallbackModels: (prev.fallbackModels || []).filter(x => x !== model)
  }))
}
```

Functions op regel 816-832.

**Let op**: deze fallback chain is specifiek voor **OpenRouter's eigen fallback systeem**. OpenRouter accepteert een `models` array in de request body en probeert ze op volgorde. Dit is **anders** dan COCREATORS's eigen `streamWithRetry` fallback (die cross-model fallback door COCREATORS zelf doet).

**Gevolg**: COCREATORS heeft dus **twee fallback chains**:
1. **OpenRouter internal**: alleen werkt als je via OpenRouter gaat
2. **COCREATORS internal (streamWithRetry)**: werkt voor directe providers, niet veel gebruikt

Deze twee zijn **niet synced**. Admin kan per ongeluk verschillende fallbacks configureren.

### 5. Data Collection

```
Data collection: ( ) Allow  (•) Deny
```

OpenRouter's privacy setting. Als `deny`: OpenRouter slaat geen request/response data op. Voor GDPR compliance.

### 6. Max Price

```
Max price:
  Prompt:     [ $15 ] / 1M tokens
  Completion: [ $75 ] / 1M tokens
```

Hardcap op kosten. OpenRouter faalt requests die boven deze limieten zouden zijn. Safety net.

## Save flow

```typescript
const handleSave = async () => {
  await fetch('/api/admin/openrouter/routing', {
    method: 'POST',
    body: JSON.stringify(config)
  })
  toast.success('Routing config saved')
}
```

POST naar backend → update `AppSettings["openrouter_routing_config"]` JSON.

## Observaties

### Sterke punten

✅ **Alle OpenRouter routing params** — sort, allow, ignore, data, max price, fallback
✅ **JSON config in één AppSettings row** — simpel schema
✅ **Experimental provider metadata pattern** — netjes via Vercel AI SDK

### Zwakke punten

❌ **`prompt()` voor input** — basic browser prompt, niet mooi. Zou modal moeten zijn
❌ **Geen validation** — admin kan typos maken die stilzwijgend falen
❌ **Geen autocomplete** — user moet provider namen uit hun hoofd weten
❌ **OpenRouter-specific** — admin begrijpt mogelijk niet dat deze routing alleen voor OpenRouter-gerouteerde calls telt
❌ **Dubbele fallback chains** — COCREATORS internal en OpenRouter internal zijn niet synced
❌ **Geen preview van effect** — admin ziet niet hoe een call gerouteerd zou worden met deze config

## Gebruikers

| Caller | Gebruikt config voor |
|---|---|
| `/api/chat/[id]/stream` | OpenRouter calls (fallback pad) |
| `streamWithRetry` | OpenRouter calls |
| `/api/admin/openrouter/models` GET | Test dat config werkt |

## File:line reference

| Item | File:line |
|---|---|
| `RoutingSection` component | `ai-provider-tab.tsx:775-1099` |
| `addFallback` | `:816-824` |
| `removeFallback` | `:826-832` |
| `addProvider` | `:833-842` |
| `removeProvider` | `:843-849` |
| `addIgnore` | `:850-858` |
| `removeIgnore` | `:860-864` |
| `getRoutingConfig` helper | `lib/openrouter-config.ts:36-62` |
| AppSettings key | `openrouter_routing_config` |
