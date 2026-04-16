# Structurele Breuklijnen

De fundamentele architectuur keuzes die COCREATORS's AI stack minder agnostic maken dan hij zou kunnen zijn. Geen specifieke code bugs — dit zijn **ontwerp keuzes** die uitgegroeid zijn tot technische schuld.

## Breuklijn 1: Daemon en Web gescheiden codebases

### Het probleem

`cocreatie-cli/server.js` (813 regels) is een **volledig losstaande** Node.js applicatie die de `app/src/lib/*` code **niet importeert**. Het heeft eigen implementaties van:

- Credential lookup (shell exec naar sqlite3 CLI in plaats van Prisma)
- Decrypt (eigen AES-256-GCM in server.js:38-51, duplicaat)
- Provider routing (eigen switch in server.js:93-163 met 3 providers)
- Model configuratie (hardcoded per provider)
- Pi-ai integration (eigen streamSimple calls)

### Historische context

Het pattern komt uit **OpenClaw**: een Node.js CLI die via een aparte daemon met de frontend praat. Toen COCREATORS geport werd uit OpenClaw, is de daemon meegenomen zonder te integreren met de Next.js web layer.

### Impact

Elke wijziging moet **twee plaatsen** updaten:
- Nieuwe provider → registry.ts + server.js switch
- Encryption update → lib/encryption.ts + server.js:38-51
- Credential lookup verbetering → auth-profiles.ts + server.js:57-87

In de praktijk gebeurt dit **niet** — de daemon blijft achter. De drift tussen web (19 providers) en daemon (3 providers) is bewijs.

### Symptomen

- Admin chat werkt alleen met 3 van de 14 providers
- Admin chat gebruikt **geen** OAuth refresh (stagnate bij expired token)
- Admin chat usage **niet** in UsageLog (onzichtbaar voor budget tracking)
- Admin chat heeft **geen** cooldowns (hammered een rate-limited provider opnieuw en opnieuw)
- Admin chat heeft **geen** guardrails check (omzeilt per-user allowlists en budgets)

### Oplossingen

**Optie A: Verhuis daemon naar Next.js API routes**
Plaats de tool loop + pi-ai logic in `/api/admin/chat/stream/route.ts`. Delete `server.js`. Eén codebase, één Prisma client, één encryption.

**Effort**: 1-2 dagen. Moet uitgezocht worden of Next.js API streaming goed werkt voor lange tool loops (timeouts).

**Optie B: Shared library via npm workspace**
Create `packages/ai-core/` met de provider logic. Beide `app/` en `cocreatie-cli/` consumen dit. Daemon blijft aparte proces voor tool isolation.

**Effort**: 3-5 dagen. Complex: Prisma generation voor twee packages, workspace setup.

**Optie C: Daemon wordt dunne proxy**
Daemon roept Next.js API calls aan voor AI logic, maar behoudt lokale tool execution. Dus:
```
Browser → daemon → HTTP POST naar web app /api/admin/chat/internal → provider routing → response → daemon streamt naar browser
```

**Effort**: 2-3 dagen. Middelweg.

### Aanbeveling

**Optie A** past het best bij Chris's vision van "cocreatie-cli is de gateway, alles via de browser". Elimineer de daemon, verhuis alles naar de web stack.

## Breuklijn 2: Twee pi-ai integraties

### Het probleem

pi-ai wordt op **twee plekken** gebruikt, met verschillende doelen:

1. **`lib/providers/pi-ai-adapter.ts`** (208 regels)
   - Gebruikt voor OpenAI Codex OAuth pad
   - Vertaalt pi-ai events naar Vercel AI Data Stream format
   - Eén specifieke use case: Codex via chatgpt.com/backend-api

2. **`cocreatie-cli/server.js`** (813 regels)
   - Gebruikt pi-ai als **primary** AI library voor de daemon
   - Ondersteunt 3 providers via pi-ai
   - Tool loop, slash commands, etc.

Beide gebruiken `@mariozechner/pi-ai@0.64.0` (zelfde versie) maar op totaal andere manieren.

### Impact

- Pi-ai update → beide codebases moeten mee testen
- Nieuwe pi-ai features beschikbaar alleen in één of de andere
- Pi-ai quirks worden dubbel opgelost

### Oplossingen

Als Breuklijn 1 wordt opgelost (daemon verhuist naar Next.js), kan pi-ai-adapter de **enige** pi-ai integration worden. Alle Codex OAuth en eventueel andere pi-ai routes gaan door één file.

## Breuklijn 3: Gedupliceerde pricing tables

Zie bottleneck #1. Drie tables voor dezelfde modellen, met subtiele verschillen in eenheden en fallback rates.

**Historische context**: elke nieuwe file die cost moest berekenen, schreef een eigen tabel omdat niemand wist dat er al een was. Geen centrale `getCostForModel()` helper geschreven.

**Aanpak**: centraliseer in `lib/cost-registry.ts` (zie bottleneck #1 fix).

## Breuklijn 4: Geen plugin systeem voor providers

### Het probleem

Om een nieuwe provider toe te voegen aan COCREATORS moet een developer:

1. Edit `registry.ts` — voeg `ProviderDefinition` toe
2. Edit `provider-routing.ts:66-79` — voeg case toe aan apiType switch (als nieuwe apiType)
3. Edit `streaming.ts:38-54` — zelfde switch in een andere file
4. Edit `cocreatie-cli/server.js:93-149` — voeg case toe aan daemon switch
5. Edit `heartbeat-service.ts:128-135` — voeg pricing row toe
6. Edit `agents/[id]/execute/route.ts:132-143` — zelfde pricing row
7. Edit `authorize/route.ts:11` — add to `VALID_PROVIDERS` als OAuth
8. Test in /setup flow
9. Test in admin/ai-provider-tab
10. Test in daemon

**10 files te editen voor één provider**. Verward? Ja.

### Vergelijking met OpenClaw

OpenClaw heeft een plugin SDK met 23 hooks:
- `auth[].run` / `auth[].runNonInteractive`
- `wizard.setup`
- `catalog`
- `resolveDynamicModel`
- `normalizeResolvedModel`
- `capabilities`
- `wrapStreamFn`
- `formatApiKey`
- `refreshOAuth`
- `augmentModelCatalog`
- ... etc

Een provider is een **plugin** dat zijn eigen behavior registreert via deze hooks. Nieuwe provider = nieuwe plugin file, geen edits aan core code.

### Impact in COCREATORS

- Elke provider toevoegen is werk
- Dus er worden weinig providers toegevoegd
- Dus de ecosystem blijft klein (14 providers)
- Dus MKB klanten hebben beperkte keuze

### Oplossingen

**Interne plugin registry**:

```typescript
// lib/providers/plugin-sdk.ts
export interface ProviderPlugin {
  id: string
  registerInRegistry(): ProviderDefinition
  createModelFactory(): ModelFactory
  configurePricing(): PricingEntries
  setupOAuth?(): OAuthHandler
  // ... etc
}

export function registerProvider(plugin: ProviderPlugin) {
  // Add to registry
  // Register factory
  // Register pricing
  // Optionally register OAuth handler
}
```

Dan providers per file:
```typescript
// lib/providers/plugins/ollama.ts
import { registerProvider } from '../plugin-sdk'

registerProvider({
  id: 'ollama',
  registerInRegistry: () => ({
    id: 'ollama',
    baseUrl: 'http://localhost:11434',
    apiType: 'openai-completions',
    // ...
  }),
  // ...
})
```

**Effort**: 1-2 weken. Grote refactor maar zorgt voor future-proof provider extensibility.

## Breuklijn 5: Schema-level defaults op specifieke providers

Zie bottleneck #7. `ChatSession.model @default("openai/gpt-4o")` en `Agent.model @default("openai/gpt-4o")` in het Prisma schema zelf.

**Historische context**: OpenAI was waarschijnlijk de eerste/primaire provider bij COCREATORS's ontwikkeling. Defaults werden gezet op het toen logische keuze.

**Impact**: elke nieuwe chat sessie en agent start met OpenAI, ongeacht gebruikers configuratie. In Anthropic-only workspace: elke eerste chat faalt.

**Aanpak**: verplaats default resolution naar application code.

## Breuklijn 6: Geen runtime model discovery voor directe providers

### Het probleem

`/api/admin/openrouter/models/route.ts` heeft runtime discovery voor **OpenRouter** — het haalt de model lijst op van `openrouter.ai/api/v1/models` met een 5-min TTL cache.

Voor directe providers (OpenAI, Anthropic, Google, etc.) is er **geen** vergelijkbare fetcher. De 58 modellen in `registry.ts` zijn hardcoded.

### Impact

- Nieuwe Anthropic model (bv. `claude-opus-4.7`) verschijnt pas na een code push
- Admins weten niet of een model bestaat totdat hij in de UI staat
- Model metadata (context window, cost, capabilities) is gefrozen op de release van COCREATORS code

### Vergelijking

**Open-WebUI** fetcht `/v1/models` van elke ingestelde provider bij elke UI load (met cache). Nieuwe modellen verschijnen automatisch.

**OpenClaw** heeft `augmentModelCatalog` hook per provider die kan runtime discovery doen.

**COCREATORS**: alleen OpenRouter.

### Oplossingen

Generaliseer het OpenRouter fetcher pattern:

```typescript
// lib/providers/discovery.ts
export async function discoverProviderModels(providerId: string): Promise<ModelDefinition[]> {
  const provider = getProvider(providerId)
  if (!provider) return []
  
  // Get credentials
  const credentials = await resolveProviderCredentialOrder('system', providerId)
  if (credentials.length === 0) return []
  
  const cred = await getDecryptedCredential(credentials[0].id)
  if (!cred) return []
  
  // Provider-specific discovery endpoint
  const endpoint = provider.modelsEndpoint || `${provider.baseUrl}/models`
  const res = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${cred.apiKey}` }
  })
  
  if (!res.ok) return []
  const data = await res.json()
  
  // Provider-specific parser
  return parseModelList(provider.apiType, data)
}
```

Met een parser per apiType die het response format naar `ModelDefinition[]` mapt.

**Effort**: 1-2 dagen. Middelgroot.

## Breuklijn 7: Geen self-hosted / Ollama support

### Het probleem

COCREATORS's registry heeft geen Ollama, LM Studio, vLLM, of generic local endpoint als first-class provider. Er is wel `custom-openai` en `custom-anthropic` maar die vereisen expliciete base URL invoer en zijn verstopt in de "Custom" group.

### Impact

- User met Ollama draaiend op hun Mac Mini kan niet makkelijk COCREATORS daarop richten
- Geen model discovery voor local instances
- Geen UI hint dat "Custom" voor Ollama gebruikt kan worden
- Geen load balancing tussen meerdere local instances

### Vergelijking

**Open-WebUI**: eerste klas Ollama support. Admin voegt `http://192.168.1.100:11434` toe in UI, discovery detecteert beschikbare modellen, load balancing tussen instances.

**OpenClaw**: `openclaw onboard` heeft een Ollama optie in de provider picker. Auto-discovery.

**COCREATORS**: niks van dit alles zonder code change.

### Oplossingen

Voeg Ollama toe aan `registry.ts`:

```typescript
{
  id: "ollama",
  name: "Ollama",
  group: "popular",  // Of een nieuwe "local" group
  authMethods: ["api-key"],  // Ollama accept any key
  baseUrl: "http://localhost:11434/v1",  // OpenAI-compatible endpoint
  apiType: "openai-completions",
  keyEnvVar: "OLLAMA_API_KEY",
  models: [],  // Runtime discovery
},
```

Plus runtime discovery voor Ollama's `/api/tags` endpoint (het heeft een speciaal endpoint, niet `/v1/models`).

Plus admin UI hint: "Ollama? Gebruik dit"

**Effort**: 3-4 uur voor basic support. Meer voor load balancing en auto-discovery polish.

## Breuklijn 8: Onvolledige guardrails enforcement

### Het probleem

`checkGuardrails()` wordt aangeroepen in **sommige** chat paden:
- ✅ `/api/chat/[id]/stream/route.ts`
- ✅ `/api/agents/[id]/execute/route.ts`
- ❌ `cocreatie-cli/server.js` (daemon — geen check)
- ❌ `lib/wiki/maintainer.ts` (Wiki Maintainer — waarschijnlijk geen check)
- ❌ `lib/heartbeat-service.ts` (heartbeat runs — waarschijnlijk geen check)
- ❌ `lib/agent-dispatch.ts` (chat → agent delegation — onbekend)

### Impact

Users kunnen hun budget / allowlist omzeilen door het juiste pad te kiezen:
- Admin Chat daemon → omzeilt alles
- Via agent execute in de chat → gaat door guardrails
- Via heartbeat geplande agent run → omzeilt (waarschijnlijk)

**Budget tracking is dus onvolledig**: als guardrails kloppen maar niet alle paden gaan er doorheen, kan een user zijn budget overschrijden via een omzeild pad.

### Oplossingen

**Maak `checkGuardrails` mandatory** via een centrale wrapper:

```typescript
// lib/providers/guarded-stream.ts
export async function guardedStreamText(params: {
  userId: string
  model: string
  messages: Message[]
  // ...
}) {
  // Enforce guardrails
  const check = await checkGuardrails(params.userId, params.model)
  if (!check.allowed) throw new Error(check.reason)
  
  // Call actual streaming
  const { model } = await getModelForUser(params.userId, params.model)
  const result = streamText({ model, messages: params.messages, ... })
  
  // Track usage in onFinish
  // ...
  
  return result
}
```

Elke chat pad **moet** deze helper gebruiken. Direct `streamText` aanroepen zonder guardrails wordt door code review geblokkeerd.

**Effort**: 1-2 dagen refactor.

## Samenvatting

De 8 breuklijnen zijn niet **code bugs**, het zijn **ontwerp keuzes** die in de loop van de tijd hebben opgestapeld. Ze hangen samen:

- Breuklijn 1 (daemon split) veroorzaakt Breuklijn 3 (gedupliceerde pricing)
- Breuklijn 4 (geen plugin SDK) maakt Breuklijn 6 (geen runtime discovery) moeilijker te fixen
- Breuklijn 8 (onvolledige guardrails) gekoppeld aan Breuklijn 1 (daemon omzeilt)

**Één breuklijn fixen** heeft vaak ripple effects naar anderen:
- Breuklijn 1 oplossen (daemon unification) lost ook Breuklijn 3 en 8 gedeeltelijk op
- Breuklijn 4 (plugin SDK) zou Breuklijn 6 en 7 natuurlijk oplossen

**De volgorde waarin te fixen**:
1. **Pricing dedup** (Breuklijn 3) — quick win, hoogste ROI
2. **Daemon unificatie** (Breuklijn 1) — lost 3 breuklijnen in één keer op
3. **Plugin SDK** (Breuklijn 4) — fundament voor de rest
4. **Self-hosted support** (Breuklijn 7) — build on plugin SDK
5. **Runtime discovery** (Breuklijn 6) — idem
6. **Schema defaults** (Breuklijn 5) — cleanup
7. **Guardrails enforcement** (Breuklijn 8) — cleanup

## Cross-references

- Specifieke fixes per bottleneck: `bottlenecks.md`
- Vergelijking met OpenClaw's plugin SDK: `../10-references/openclaw.md`
- Vergelijking met Open-WebUI's aanpak: `../10-references/openwebui.md`
- Target architecture: `../11-vision/target-architecture.md`
