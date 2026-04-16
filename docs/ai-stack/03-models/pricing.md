# Pricing Tables — De 3 Gedupliceerde Bronnen

Een van de meest specifieke audit findings (bottleneck #1): COCREATORS heeft **drie verschillende pricing tables** voor dezelfde modellen, in verschillende files, die uit sync kunnen raken.

## Bron 1: `registry.ts` ModelDefinition cost objects

Elke `ModelDefinition` in `registry.ts` heeft een `cost` veld:

```typescript
interface ModelDefinition {
  id: string
  name: string
  // ...
  cost: {
    input: number       // Per 1M tokens (typisch in USD)
    output: number
    cacheRead?: number
    cacheWrite?: number
  }
}
```

Voorbeeld (pseudo, de echte getallen staan in registry.ts model arrays):
```typescript
const ANTHROPIC_MODELS: ModelDefinition[] = [
  {
    id: "claude-opus-4",
    name: "Claude Opus 4",
    cost: { input: 15, output: 75, cacheRead: 1.5, cacheWrite: 18.75 },
    // ...
  },
  // ...
]
```

**Gebruik**: wordt meegestuurd met model metadata naar het admin UI en gebruikt in sommige places voor cost tracking. Maar de werkelijke cost estimate bij chat calls en agent execute gaat door andere tables.

## Bron 2: `heartbeat-service.ts` COST_RATES

Uit `app/src/lib/heartbeat-service.ts:128-135`:

```typescript
const COST_RATES: Record<string, number> = {
  'openai/gpt-4o': 0.000005,
  'openai/gpt-4o-mini': 0.00000015,
  'anthropic/claude-sonnet-4': 0.000003,
  'anthropic/claude-3.5-haiku': 0.0000008,
  'google/gemini-2.0-flash-001': 0.0000001,
  'meta-llama/llama-3.1-70b-instruct': 0.0000009,
}
```

**Gebruik**: door de heartbeat service wanneer agents via heartbeats draaien. Berekent cost per token uit totaal tokens × rate.

**Kenmerken**:
- Slechts 6 modellen in de table
- Cost per token (niet per 1M tokens zoals registry.ts)
- Hardcoded in code
- Geen fallback voor unknown modellen → 0 cost

## Bron 3: `agents/[id]/execute/route.ts` estimateAgentCost

Uit `app/src/app/api/agents/[id]/execute/route.ts:132-143`:

```typescript
function estimateAgentCost(model: string, tokens: number): number {
  const rates: Record<string, number> = {
    'openai/gpt-4o': 0.000005,
    'openai/gpt-4o-mini': 0.00000015,
    'anthropic/claude-sonnet-4': 0.000003,
    'anthropic/claude-3.5-haiku': 0.0000008,
    'google/gemini-2.0-flash-001': 0.0000001,
    'meta-llama/llama-3.1-70b-instruct': 0.0000009,
  }
  const rate = rates[model] ?? 0.000003
  return parseFloat((tokens * rate).toFixed(6))
}
```

**Gebruik**: door de agent execute route wanneer een agent ad-hoc wordt gedraaid (niet via heartbeat).

**Kenmerken**:
- **Identieke 6 modellen** als heartbeat-service.ts
- **Identieke rate getallen**
- **Identieke logica** (tokens × rate)
- **Fallback van 0.000003** (Claude Sonnet rate) voor unknown modellen
- Letterlijk copy-paste van de heartbeat table

## Het probleem

**Wanneer ze divergeren**:

1. **Scenario A**: Anthropic verlaagt de prijs van Claude Sonnet.
   - Developer update `registry.ts` cost object
   - Vergeet heartbeat-service.ts en agent execute te updaten
   - Resultaat: heartbeat + agent execute rapporteren nog oude (hogere) cost terwijl de admin UI de nieuwe (lagere) cost toont
   - UsageLog.cost is incorrect → budget tracking is incorrect → guardrails triggeren verkeerd

2. **Scenario B**: Nieuwe model `anthropic/claude-opus-4.7` wordt geadd.
   - Developer voegt toe aan `registry.ts` en `ModelConfig` enabled
   - Maar vergeet heartbeat en execute tables
   - Nieuwe model wordt gebruikt door agents, tokens worden gelogd
   - Cost berekening valt terug op default 0.000003 (Claude Sonnet rate)
   - Als het echte Claude Opus 4.7 tarief hoger is: **onderrapportage** → budget wordt overschreden voordat guardrails triggeren
   - Als lager: overrapportage → users worden onterecht geblokkeerd

3. **Scenario C**: Google verlaagt Gemini Flash naar $0.00000005 per token.
   - `registry.ts` updated
   - `heartbeat-service.ts` en `execute/route.ts` nog op $0.0000001 per token
   - Cost tracking claimt users 2× zoveel gebruiken dan echt
   - Per-user budget triggert veel eerder dan verwacht

## Waarom zijn er 3 tables?

Waarschijnlijke historie (niet geverifieerd):

1. **Registry.ts cost** — toegevoegd voor UI weergave van model prijzen
2. **heartbeat-service.ts COST_RATES** — toegevoegd toen de heartbeat service werd gebouwd, waarschijnlijk omdat niemand wist dat de registry al costs had
3. **agents/[id]/execute/route.ts** — letterlijk gekopieerd uit heartbeat-service.ts door iemand die tokens wilde tracken in de agent execute route

Het pattern is: elke nieuwe file die cost moest berekenen, schreef een eigen table in plaats van de bestaande te hergebruiken. Er is nooit een centrale `getCostForModel(model, tokens)` helper geschreven.

## Correcte oplossing (niet geïmplementeerd)

Eén bron van waarheid:

```typescript
// app/src/lib/cost-registry.ts (bestaat niet)

import { getModelDefinition, parseModelId } from './providers/registry'

/**
 * Calculate cost for a given model and token usage.
 * Reads from the single source of truth: registry.ts ModelDefinition cost object.
 */
export function calculateCost(
  modelId: string,
  tokens: { input: number; output: number; cacheRead?: number; cacheWrite?: number }
): number {
  const { providerId, modelName } = parseModelId(modelId)
  const model = getModelDefinition(providerId, modelName)
  
  if (!model?.cost) {
    console.warn(`[cost-registry] Unknown model: ${modelId}, using fallback rate`)
    return (tokens.input + tokens.output) * 0.000003 / 1_000_000
  }
  
  // Costs in registry are per 1M tokens
  const inputCost = tokens.input * (model.cost.input / 1_000_000)
  const outputCost = tokens.output * (model.cost.output / 1_000_000)
  const cacheReadCost = (tokens.cacheRead ?? 0) * ((model.cost.cacheRead ?? 0) / 1_000_000)
  const cacheWriteCost = (tokens.cacheWrite ?? 0) * ((model.cost.cacheWrite ?? 0) / 1_000_000)
  
  return inputCost + outputCost + cacheReadCost + cacheWriteCost
}
```

Met deze helper zouden alle 3 de plekken:

```typescript
// heartbeat-service.ts
const cost = calculateCost(agent.model, { input: inputTokens, output: outputTokens })

// agent execute route
const cost = calculateCost(agent.model, { input: promptTokens, output: completionTokens })

// Elke andere plek die cost wil berekenen
```

Eén update aan `registry.ts` propageert naar overal. Audit bottleneck #1 opgelost.

## Unit mismatch probleem

Let op: er is ook een **eenheid verschil** tussen de tables:

- **registry.ts `cost`**: per 1M tokens (bijvoorbeeld `input: 15` = $15 per 1M tokens = $0.000015 per token)
- **heartbeat-service.ts `COST_RATES`**: per token direct (bijvoorbeeld `'openai/gpt-4o': 0.000005` = $5 per 1M tokens ÷ 10⁶ = $0.000005 per token)

Als iemand de tables wil consolideren, moet de eenheid geharmoniseerd worden. Beide formats zijn valid, maar inconsistent is gevaarlijk.

## UsageLog — waar de cost landt

Cost tracking gaat naar de `UsageLog` Prisma tabel:

```prisma
model UsageLog {
  id              String   @id @default(cuid())
  userId          String
  model           String
  tokens          Int      @default(0)
  promptTokens    Int?
  completionTokens Int?
  cost            Float    @default(0)
  endpoint        String
  agentId         String?
  latencyMs       Int?
  createdAt       DateTime @default(now())
  user            User     @relation(fields: [userId], references: [id])
  agent           Agent?   @relation(fields: [agentId], references: [id])
  
  @@index([userId, createdAt])
  @@index([createdAt])
  @@index([agentId])
}
```

De `cost` veld wordt berekend door welke van de 3 tables gebruikt wordt in de specifieke context:
- Chat stream (`/api/chat/[id]/stream`) → geen cost berekening? (niet geverifieerd in audit, zou kunnen afhangen van welke implementatie actief is)
- Agent execute → `estimateAgentCost()` uit de execute route
- Heartbeat → `COST_RATES` uit heartbeat-service

**Dus cost is niet alleen gedupliceerd, het is ook niet consistent toegepast**. Zie `guardrails.md` voor hoe budget checks hierop draaien.

## Audit bevinding samenvatting

Uit `../09-audit/bottlenecks.md` bottleneck #1:

> **#1 Pricing dup (HOOG risico)**
> 3 gedupliceerde cost tables: `heartbeat-service.ts:128`, `agents/[id]/execute:133`, `registry.ts` cost objects.
> 
> **Impact**: prijs updates kunnen uit sync raken. Budget tracking wordt incorrect. Users worden verkeerd geblokkeerd of onterecht doorgelaten. **Dit is de enige bottleneck die direct geld kost bij foute berekening**.
> 
> **Fix**: centraliseer in `lib/cost-registry.ts`, één source of truth, lees uit `providers/registry.ts`.

## File:line reference

| Item | File:line |
|---|---|
| Registry cost objects | `lib/providers/registry.ts` (in elke MODELS array) |
| heartbeat COST_RATES | `lib/heartbeat-service.ts:128-135` |
| estimateAgentCost functie | `api/agents/[id]/execute/route.ts:132-143` |
| Fallback rate | `api/agents/[id]/execute/route.ts:141` |
| UsageLog schema | `prisma/schema.prisma` (zoek `model UsageLog`) |
