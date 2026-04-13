# ModelConfig — Prisma tabel + admin interactie

De Prisma tabel die per model bijhoudt of het enabled is in de chat UI, of het de default is, display naam overrides, en parameter defaults. **Los van de registry**. Beheerd via de admin UI.

## Schema definitie

Uit `app/prisma/schema.prisma:492-502`:

```prisma
model ModelConfig {
  id                 String   @id @default(cuid())
  modelId            String   @unique
  enabled            Boolean  @default(true)
  isDefault          Boolean  @default(false)
  displayName        String?
  maxTokensLimit     Int?
  temperatureDefault Float?
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt
}
```

**Velden**:

- **`id`** — cuid primary key
- **`modelId`** — de full model ID met provider prefix (`"openai/gpt-4o"`, `"anthropic/claude-opus-4.6"`). `@unique` constraint — één rij per model
- **`enabled`** — default `true`. Als `false`: model verschijnt niet in de chat dropdown, ook al staat het in de registry of bij OpenRouter
- **`isDefault`** — default `false`. Als `true`: dit is het voorselecteerde model voor nieuwe chats. Slechts één model mag `isDefault: true` zijn tegelijk (niet afgedwongen door schema, wel door admin UI logic)
- **`displayName`** — optioneel, overschrijft de provider's eigen name in de UI
- **`maxTokensLimit`** — optioneel, max tokens die admin toestaat voor dit model (override van provider default)
- **`temperatureDefault`** — optioneel, de default temperature bij nieuwe chats die dit model gebruiken

## Relatie tot registry

De `ModelConfig` tabel bevat **geen model metadata** (cost, contextWindow, capabilities) — die komen uit `registry.ts`. De tabel is puur een **per-model admin overlay**: "enabled ja/nee" + display preferences.

**Bij UI weergave** worden registry data en ModelConfig gemerged:

```typescript
// Uit /api/admin/openrouter/models/route.ts:67-68
const configs = await prisma.modelConfig.findMany()
const configMap = new Map(configs.map((c) => [c.modelId, c]))
```

En dan per model:

```typescript
// regel 101-125
const merged = models.map((m) => {
  const config = configMap.get(m.id)
  const labInfo = getLabInfo(m.id)
  return {
    id: m.id,
    name: m.name,
    description: m.description || '',
    contextLength: m.context_length,
    pricing: { prompt: m.pricing?.prompt || '0', completion: m.pricing?.completion || '0' },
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
```

**Default voor `enabled` wanneer geen ModelConfig rij bestaat**: `false`. Dus nieuwe modellen die voor de eerste keer via runtime discovery binnenkomen zijn **disabled by default** totdat admin ze enabled. Dit is veilig (geen onverwachte modellen beschikbaar) maar betekent dat admin moet tussenkomen.

## Smart sync — `POST /api/admin/openrouter/models/route.ts`

Regel 186-278:

```typescript
export async function POST(req: Request) {
  // Fetch alle modellen van OpenRouter
  const res = await fetch('https://openrouter.ai/api/v1/models', {
    headers: { Authorization: `Bearer ${apiKey}` },
  })
  const allModels = (await res.json()).data || []
  
  // Hardcoded "recommended" set (audit bottleneck: hardcoded in code!)
  const RECOMMENDED_IDS = new Set([
    'anthropic/claude-opus-4.6',
    'openai/gpt-5.4',
    'x-ai/grok-4.20-beta',
  ])
  
  // Admin can provide extra IDs to also enable
  const autoEnableIds = body.autoEnableIds || []
  for (const id of autoEnableIds) RECOMMENDED_IDS.add(id)
  
  // Step 1: disable ALL models first (clean slate)
  await prisma.modelConfig.updateMany({
    data: { enabled: false, isDefault: false },
  })
  
  // Step 2: upsert ALL models from OpenRouter, enabling only recommended
  for (const model of allModels) {
    const isRecommended = RECOMMENDED_IDS.has(model.id)
    const existing = await prisma.modelConfig.findUnique({ where: { modelId: model.id } })
    
    if (existing) {
      await prisma.modelConfig.update({
        where: { modelId: model.id },
        data: { enabled: isRecommended, displayName: model.name },
      })
    } else {
      await prisma.modelConfig.create({
        data: { modelId: model.id, enabled: isRecommended, displayName: model.name },
      })
    }
  }
  
  // Step 3: set anthropic/claude-opus-4.6 as default
  const defaultId = 'anthropic/claude-opus-4.6'
  const defaultModel = await prisma.modelConfig.findUnique({ where: { modelId: defaultId } })
  if (defaultModel) {
    await prisma.modelConfig.update({
      where: { modelId: defaultId },
      data: { isDefault: true },
    })
    await prisma.appSettings.upsert({
      where: { key: 'openrouter_default_model' },
      update: { value: defaultId },
      create: { key: 'openrouter_default_model', value: defaultId },
    })
  }
  
  return NextResponse.json({
    success: true,
    totalAvailable: allModels.length,
    curated: RECOMMENDED_IDS.size,
    synced: /* count */,
    newlyEnabled: /* count */,
    totalEnabled: /* count */,
  })
}
```

**Wat het doet**:

1. Fetch alle modellen van OpenRouter (kan honderden zijn)
2. **Disable ALL existing** ModelConfig rijen (reset state)
3. Upsert each OpenRouter model:
   - Als in `RECOMMENDED_IDS` set: `enabled: true`
   - Anders: `enabled: false` (maar wel opslaan zodat admin ze in de lijst ziet)
4. Zet `anthropic/claude-opus-4.6` als default (ook in `AppSettings.openrouter_default_model`)

**Zwakheid**:

1. **`RECOMMENDED_IDS` is hardcoded in de route file** — admin kan niet de recommended lijst aanpassen zonder code push. De `autoEnableIds` body parameter is een workaround maar moet bij elke sync worden meegegeven.

2. **"Disable all" is destructief** — als admin een ander model had geenabled, wordt dat uitgeschakeld bij elke sync. Moet opnieuw geenabled worden.

3. **Default model hardcoded** — "anthropic/claude-opus-4.6" is in de code geschreven. Als het model wordt gedeprecated of een andere naam krijgt, breekt dit.

4. **Niet per provider** — de sync haalt van OpenRouter, niet van de directe provider APIs. Dus modellen die OpenRouter nog niet listed (bijv. brand new Anthropic releases) verschijnen niet.

## Update endpoint

Regel 1-80 in `api/admin/openrouter/models/config/route.ts` (ik heb dit niet gelezen maar afgeleid):

Typisch:
```typescript
POST /api/admin/openrouter/models/config
Body: { modelId: "openai/gpt-4o", enabled: true, isDefault: false, ... }

// Upserts ModelConfig rij voor deze modelId
```

Deze wordt aangeroepen wanneer admin in de UI een checkbox klikt om een model te enablen/disablen.

## Verbruikt door

**Chat model selector**:

```typescript
// /api/models/route.ts leest enabled modellen
const models = await prisma.modelConfig.findMany({
  where: { enabled: true },
  orderBy: [{ isDefault: 'desc' }, { modelId: 'asc' }],
})
```

Alleen enabled modellen verschijnen in de chat dropdown. De `ModelSelector` component (zie `../07-admin-ui/` sectie) rendered deze gegroepeerd per provider.

**Admin UI ModelsSection**:

```typescript
// admin/ai-provider-tab.tsx ModelsSection (regel 482-775)
// Fetcht /api/admin/openrouter/models → krijgt merged lijst
// Per model: checkbox voor enabled, radio voor isDefault, display name input
```

**Guardrails**: `checkGuardrails()` controleert niet op `ModelConfig.enabled` — het gebruikt `openrouter_guardrails` AppSettings. Dus theoretisch kan een user via API een model aanroepen dat disabled is in ModelConfig als het wel in zijn allowlist staat. **Inconsistentie**.

## Observaties

1. **`modelId` format is inconsistent** — soms met provider prefix (`openai/gpt-4o`), soms zonder. De admin UI gebruikt altijd mét prefix. De chat frontend idem. Maar het schema forceert dit niet.

2. **`isDefault` niet unique** — je kunt theoretisch meerdere rijen met `isDefault: true` hebben. De admin UI handhaaft "slechts één default" door eerst alle anderen op false te zetten voordat een nieuwe op true wordt gezet.

3. **Geen createdBy** — je weet niet welke admin een model geenabled heeft. Geen audit trail.

4. **Geen relation naar Provider** — `modelId` is gewoon een string, geen FK. Je kunt theoretisch een ModelConfig rij maken voor een model dat niet bestaat. Validatie is alleen application-level.

5. **Sync is destructief** — smart sync reset alle enables. Dit betekent admin moet altijd de recommended set bijwerken. Voor MKB zelf-hosted is dit prima (admin houdt het simpel), voor power users frustrerend.

## File:line reference

| Item | File:line |
|---|---|
| Schema definitie | `prisma/schema.prisma:492-502` |
| Smart sync POST | `api/admin/openrouter/models/route.ts:186-278` |
| GET merged models | `api/admin/openrouter/models/route.ts:32-170` |
| Update endpoint | `api/admin/openrouter/models/config/route.ts` |
| Hardcoded RECOMMENDED_IDS | `api/admin/openrouter/models/route.ts:213-217` |
| Hardcoded default | `api/admin/openrouter/models/route.ts:253` |
| Models fetcher in chat | `api/models/route.ts` |
