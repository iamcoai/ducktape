# Target Architecture

De technische uitwerking van Chris's visie. Hoe zou COCREATORS er **concreet** uit zien als de target state werd bereikt?

## High-level architectuur

```
┌────────────────────────────────────────────────────────────┐
│   END USER (MKB ondernemer)                                 │
│                                                               │
│      ┌──────────────┐        ┌──────────────┐               │
│      │  Browser     │        │  (optional)  │               │
│      │  primary     │        │  Terminal    │               │
│      └──────┬───────┘        │  voor debug  │               │
│             │                └───────┬──────┘               │
└─────────────┼────────────────────────┼──────────────────────┘
              │                        │
              │ HTTP                   │ bash
              │ http://localhost:3000  │ cocreatie <cmd>
              │                        │
              ▼                        ▼
┌────────────────────────────────────────────────────────────┐
│   cocreatie (gateway proces)                                 │
│                                                               │
│   Eén Node.js proces, PM2 managed, launchd/systemd service  │
│                                                               │
│   Lagen (van buiten naar binnen):                           │
│                                                               │
│   ┌──────────────────────────────────────────────┐         │
│   │  HTTP server (Next.js)                        │         │
│   │  Port 3000                                    │         │
│   │                                                │         │
│   │  /api/chat/[id]/stream                        │         │
│   │  /api/admin/chat/stream  (NIEUW - from daemon)│         │
│   │  /api/admin/providers/*                        │         │
│   │  /api/cocreatie/doctor                        │         │
│   │  /api/cocreatie/onboard                       │         │
│   │  /api/cocreatie/update                        │         │
│   │  /api/cocreatie/models/*                      │         │
│   │  /api/cocreatie/status                         │         │
│   │                                                │         │
│   │  + Browser UI (Next.js pages)                 │         │
│   │  /dashboard /chat /admin /knowledge /...      │         │
│   └────────────────┬─────────────────────────────┘         │
│                    │                                          │
│                    ▼                                          │
│   ┌──────────────────────────────────────────────┐         │
│   │  CLI client (bin/cocreatie)                   │         │
│   │                                                │         │
│   │  Thin bash wrapper die HTTP calls doet naar   │         │
│   │  lokale gateway op 3000                       │         │
│   │                                                │         │
│   │  cocreatie doctor → curl /api/cocreatie/doctor│         │
│   │  cocreatie status → curl /api/cocreatie/status│         │
│   │  cocreatie (no args) → REPL die praat met    │         │
│   │    /api/admin/chat/stream                     │         │
│   └────────────────┬─────────────────────────────┘         │
│                    │                                          │
│                    ▼                                          │
│   ┌──────────────────────────────────────────────┐         │
│   │  Provider layer (shared code)                 │         │
│   │                                                │         │
│   │  lib/providers/                                │         │
│   │    registry.ts       14+ providers (incl.    │         │
│   │                       ollama voor self-hosted)│         │
│   │    auth-profiles.ts  Multi-cred rotation     │         │
│   │    streaming.ts      streamWithRetry         │         │
│   │    pi-ai-adapter.ts  Codex OAuth pad         │         │
│   │                                                │         │
│   │  lib/provider-routing.ts                       │         │
│   │    getModelForUser()                          │         │
│   │                                                │         │
│   │  lib/openrouter-config.ts                      │         │
│   │    checkGuardrails()                          │         │
│   │                                                │         │
│   │  lib/cost-registry.ts  (NIEUW - consolidated) │         │
│   │    calculateCost()                            │         │
│   └────────────────┬─────────────────────────────┘         │
│                    │                                          │
│                    ▼                                          │
│   ┌──────────────────────────────────────────────┐         │
│   │  Prisma client                                 │         │
│   │                                                │         │
│   │  Direct DB access voor alle paden             │         │
│   │  Geen meer shell-exec naar sqlite3 CLI         │         │
│   └────────────────┬─────────────────────────────┘         │
└────────────────────┼────────────────────────────────────────┘
                     │
                     ▼
┌────────────────────────────────────────────────────────────┐
│   SQLite / PostgreSQL                                        │
│                                                               │
│   Eén database, één schema, 116 Prisma models               │
│   Alle state (users, providers, models, chats, agents)      │
└────────────────────────────────────────────────────────────┘
                     │
                     │ HTTPS uitgaand
                     ▼
┌────────────────────────────────────────────────────────────┐
│   Externe AI providers                                      │
│                                                               │
│   Zelfde lijst als nu (OpenAI / Anthropic / Google /        │
│   OpenRouter / DeepSeek / Mistral / xAI / Together / ...)   │
│                                                               │
│   + NIEUW: Ollama / LM Studio / self-hosted via Ollama     │
│     provider in registry                                     │
└────────────────────────────────────────────────────────────┘
```

## Kern verschillen met huidige staat

### 1. Eén proces (niet twee)

**Nu**: `cocreators-web` + `cocreatie-daemon` als aparte PM2 processen.

**Target**: één proces, `cocreatie` (hernoemd van cocreators-web), draait op port 3000. Daemon verdwijnt.

**Implicaties**:
- Delete `cocreatie-cli/server.js`
- Move admin chat logic naar `/api/admin/chat/stream/route.ts`
- Update `ecosystem.config.js` naar één app

### 2. CLI als thin HTTP client

**Nu**: `bin/cocreatie` doet alles direct (pm2 calls, shell commands) en delegeert AI naar externe `claude` CLI.

**Target**: `bin/cocreatie` is een thin wrapper die **HTTP calls doet** naar de gateway:

```bash
#!/bin/bash
# bin/cocreatie (redesigned)

GATEWAY_URL="${COCREATIE_GATEWAY:-http://localhost:3000}"

case "${1:-}" in
  doctor)
    curl -s "$GATEWAY_URL/api/cocreatie/doctor" | jq .
    ;;
  status)
    curl -s "$GATEWAY_URL/api/cocreatie/status" | format_status
    ;;
  update)
    curl -s -X POST "$GATEWAY_URL/api/cocreatie/update"
    ;;
  models)
    shift
    curl -s "$GATEWAY_URL/api/cocreatie/models/$1"
    ;;
  "")
    # Interactive REPL mode
    exec node lib/cli/repl.js
    ;;
  *)
    # One-shot prompt
    exec node lib/cli/prompt.js "$@"
    ;;
esac
```

**Implicaties**:
- Installer blijft bestaan maar wordt onderdeel van een broader bootstrap
- `lib/cli/repl.js` en `lib/cli/prompt.js` zijn nieuwe kleine files
- Geen dependency op externe `claude` binary meer

### 3. Alle admin functionaliteit via HTTP API

**Nu**: `/api/admin/*` routes bestaan voor veel dingen, maar tool-achtige operaties (bash, file edit) leven in de daemon.

**Target**: nieuwe routes onder `/api/cocreatie/*`:

| Route | Methode | Doel |
|---|---|---|
| `/api/cocreatie/doctor` | GET | Health checks met fix suggesties |
| `/api/cocreatie/status` | GET | PM2 + ports + providers summary |
| `/api/cocreatie/update` | POST | Git pull + build + reload (van bin/cocreatie verplaatst) |
| `/api/cocreatie/backup` | POST | DB snapshot |
| `/api/cocreatie/reset` | POST | Wipe DB (met confirm) |
| `/api/cocreatie/models` | GET | List alle modellen (gecombineerd runtime + registry) |
| `/api/cocreatie/models/scan` | POST | Runtime discovery over alle providers |
| `/api/cocreatie/models/set` | POST | Default model wijzigen |
| `/api/cocreatie/models/fallbacks` | POST | Cross-model fallback chain |
| `/api/cocreatie/providers` | GET/POST | Connect/test/disconnect providers |
| `/api/cocreatie/onboard` | POST | Interactive onboarding voor CLI users |

Alle bestaande `/api/admin/*` routes blijven (voor de huidige admin UI). De nieuwe `/api/cocreatie/*` routes zijn specifiek voor CLI + Admin Chat usage.

### 4. Admin Chat als natural language wrapper

**Nu**: Admin Chat praat met daemon. Tool calls zijn hardcoded naar de daemon's 8 tools.

**Target**: Admin Chat praat met `/api/admin/chat/stream` (Next.js). De AI heeft toegang tot **gateway API calls** als tools:

```typescript
// Pseudo tools voor Admin Chat AI
const adminTools = [
  {
    name: 'call_doctor',
    description: 'Run health checks on the COCREATORS installation',
    parameters: {},
    handler: async () => fetch('/api/cocreatie/doctor').then(r => r.json())
  },
  {
    name: 'connect_provider',
    description: 'Start OAuth or API key flow for a provider',
    parameters: { provider: 'string' },
    handler: async ({ provider }) => {
      // Return a redirect URL for the user to click
      return { action: 'redirect', url: `/api/auth/provider/${provider}/authorize` }
    }
  },
  {
    name: 'query_db',
    description: 'Query the database (SELECT only, via safe wrapper)',
    parameters: { query: 'string' },
    handler: async ({ query }) => {
      // Use Prisma raw with parameter binding
      return prisma.$queryRawUnsafe(query)  // Met safety checks
    }
  },
  // ... meer tools
]
```

**Voordelen**:
- Alle tool calls gaan door Next.js = auth + guardrails + UsageLog
- Admin Chat ↔ gateway is via zelfde HTTP API als browser UI
- Niet meer "daemon omzeilt alles"

### 5. Plugin SDK voor providers

**Nu**: nieuwe provider = edit 10 files.

**Target**: plugin SDK met hooks:

```typescript
// lib/providers/plugins/ollama.ts
import { registerProvider } from '../plugin-sdk'

registerProvider({
  id: 'ollama',
  
  registerInRegistry: () => ({
    id: 'ollama',
    name: 'Ollama',
    group: 'local',
    authMethods: ['api-key'],
    baseUrl: 'http://localhost:11434/v1',
    apiType: 'openai-completions',
    models: [], // Runtime discovery
  }),
  
  discoverModels: async (credential) => {
    // Ollama specific: /api/tags instead of /v1/models
    const res = await fetch(`${credential.baseUrl}/api/tags`)
    const data = await res.json()
    return data.models.map(parseOllamaModel)
  },
  
  createModelFactory: () => (credential, modelName) => {
    return createOpenAI({ 
      apiKey: credential.apiKey || 'ollama-local',
      baseURL: credential.metadata?.baseUrl || 'http://localhost:11434/v1' 
    })(modelName)
  },
  
  calculateCost: (tokens, model) => {
    // Ollama is local, no cost
    return 0
  },
})
```

Nieuwe provider = één file, geen core code changes.

### 6. Runtime model discovery voor alle providers

**Nu**: alleen OpenRouter.

**Target**: generic discovery via plugin SDK hook `discoverModels`. In-memory cache per provider met TTL.

```typescript
// lib/providers/discovery.ts
const discoveryCache = new Map<string, { models: Model[], timestamp: number }>()
const TTL = 5 * 60 * 1000

export async function getAllDiscoveredModels(userId: string): Promise<Model[]> {
  const results: Model[] = []
  
  for (const provider of getAllProviders()) {
    const cached = discoveryCache.get(provider.id)
    if (cached && Date.now() - cached.timestamp < TTL) {
      results.push(...cached.models)
      continue
    }
    
    // Use plugin's discoverModels hook als het bestaat
    const plugin = getPlugin(provider.id)
    if (plugin?.discoverModels) {
      const credentials = await resolveProviderCredentialOrder(userId, provider.id)
      if (credentials.length === 0) continue
      
      const cred = await getDecryptedCredential(credentials[0].id)
      if (!cred) continue
      
      try {
        const models = await plugin.discoverModels(cred)
        discoveryCache.set(provider.id, { models, timestamp: Date.now() })
        results.push(...models)
      } catch {
        // Fall back to static registry
        results.push(...provider.models)
      }
    } else {
      // No discovery plugin: use static registry
      results.push(...provider.models)
    }
  }
  
  return results
}
```

### 7. Geconsolideerde pricing

**Nu**: 3 gedupliceerde pricing tables.

**Target**: één `lib/cost-registry.ts`:

```typescript
export function calculateCost(
  modelId: string,
  tokens: { input: number; output: number; cacheRead?: number; cacheWrite?: number }
): number {
  const { providerId, modelName } = parseModelId(modelId)
  
  // Plugin hook first
  const plugin = getPlugin(providerId)
  if (plugin?.calculateCost) {
    return plugin.calculateCost(tokens, modelName)
  }
  
  // Registry fallback
  const model = getModelDefinition(providerId, modelName)
  if (!model?.cost) {
    console.warn(`Unknown model cost: ${modelId}`)
    return (tokens.input + tokens.output) * 0.000003 // Sonnet-ish rate
  }
  
  return (
    tokens.input * (model.cost.input / 1_000_000) +
    tokens.output * (model.cost.output / 1_000_000) +
    (tokens.cacheRead ?? 0) * ((model.cost.cacheRead ?? 0) / 1_000_000) +
    (tokens.cacheWrite ?? 0) * ((model.cost.cacheWrite ?? 0) / 1_000_000)
  )
}
```

Alle callers (heartbeat-service, agent execute, wiki maintainer, chat stream) gebruiken deze helper.

### 8. Installatie als één command

**Nu**: handmatige git clone + manuele installer run + manuele npm link.

**Target**:
```bash
curl -fsSL https://install.cocreators.ai | bash
```

Dit script:
1. Detecteer OS + architectuur
2. Install Node.js als niet aanwezig (via Homebrew of apt)
3. Clone / download COCREATORS naar `~/cocreators/` (of `/opt/cocreators/`)
4. Run full `installer.sh` flow
5. Register launchd (Mac) of systemd (Linux) service
6. Start service
7. Wait voor server ready
8. Open browser (of print URL)
9. Klaar

### 9. Launchd / systemd service persistence

**Nu**: `installer.sh` draait `pm2 start` + `pm2 save` maar registreert **geen** systeem service voor boot-persistent draaien.

**Target**: installer maakt een launchd plist (Mac) of systemd unit (Linux) die PM2 opstart bij boot + restart bij crash.

**Mac plist**: `~/Library/LaunchAgents/ai.cocreators.cocreatie.plist`
**Linux unit**: `/etc/systemd/system/cocreatie.service`

Na installatie draait COCREATORS **altijd**, ook na reboot.

## Kern files die wijzigen

| File | Wijziging |
|---|---|
| `cocreatie-cli/server.js` | **Delete** (verhuisd naar Next.js) |
| `cocreatie-cli/bin/cocreatie` | **Rewrite** naar thin HTTP client |
| `cocreatie-cli/bin/cocreatiecli` | **Delete** |
| `cocreatie-cli/claude-engine.js` | **Delete** (13 MB weg) |
| `cocreatie-cli/vendor/*` | **Delete** |
| `ecosystem.config.js` | **Simplify** naar één app |
| `lib/providers/*` | **Extend** met plugin SDK |
| `lib/cost-registry.ts` | **Nieuw** — consolidated pricing |
| `lib/cli/repl.ts` | **Nieuw** — CLI REPL voor interactieve mode |
| `lib/cli/prompt.ts` | **Nieuw** — CLI one-shot mode |
| `api/admin/chat/stream/route.ts` | **Nieuw** — admin chat endpoint (vervangt daemon) |
| `api/cocreatie/*/route.ts` | **Nieuw** — gateway API voor CLI + Admin Chat |
| `installer.sh` | **Extend** met service registry + npm link |
| `install.sh` | **Nieuw** — top-level `curl | bash` entry |
| `app/prisma/schema.prisma` | **Minor** — remove schema defaults, add Ollama fields? |

**Niet** wijzigen:
- Next.js web UI (blijft zoals is)
- Prisma models (grotendeels onveranderd)
- Provider registry structuur (extended, niet herbouwd)
- Auth profiles logic (werkt al goed)
- Admin UI tabs (blijven werken)

## Hoe de migratie zou kunnen gaan

**Niet nu implementeren** — Chris heeft "niks bouwen" gezegd. Maar als later geïmplementeerd:

**Fase 1: Foundation** (1-2 sprints)
- Consolideer pricing in `lib/cost-registry.ts`
- Verwijder hardcoded schema defaults
- Dynamize OAuth provider whitelist
- Support chat configureerbaar

**Fase 2: Daemon verhuizen** (2-3 sprints)
- Maak `/api/admin/chat/stream/route.ts` met tool loop
- Update `cocreatie-chat.tsx` om Next.js API te gebruiken i.p.v. Socket.IO
- Feature-flag de nieuwe route naast de oude daemon
- A/B test
- Verwijder daemon als nieuwe route bewezen is

**Fase 3: Plugin SDK + Ollama** (2-3 sprints)
- Design plugin SDK interface
- Port bestaande providers naar plugins
- Add Ollama als eerste nieuwe plugin
- Add runtime discovery voor alle plugins

**Fase 4: CLI rewrite** (1 sprint)
- Move tool logic naar Next.js API routes
- Rewrite `bin/cocreatie` als HTTP client
- Remove `bin/cocreatiecli` + `claude-engine.js`
- Build CLI REPL met `pi-agent-core`

**Fase 5: Installer polish** (1 sprint)
- `curl | bash` top-level script
- Launchd/systemd service registry
- Auto npm link + workspace bootstrap
- Full Docker image als alternatief

**Fase 6: Admin Chat natural language tools** (2+ sprints)
- Build tool catalog voor Admin Chat AI
- Test met verschillende MKB use cases
- Iterate op natural language UX

**Totaal**: ~12-18 sprints voor volledige target state. **Niet** realistisch in één keer. Maar incrementele fasen zijn elk waardevol op zichzelf.

## Cross-references

- Chris's visie quotes: `chris-vision.md`
- Concrete gaps die de implementatie zou dichten: `gaps.md`
- Huidige staat om vanaf te migreren: `../00-overview/`
- Audit bottlenecks overlap: `../09-audit/bottlenecks.md`
