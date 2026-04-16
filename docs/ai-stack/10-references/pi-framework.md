# pi-framework

De NPM library stack van Mario "badlogic" Zechner die de onderliggende infrastructuur biedt voor OpenClaw (en voor COCREATORS's pi-ai adapter).

## De 4 packages

Uit OpenClaw's `package.json`:

```json
"@mariozechner/pi-ai": "0.64.0",
"@mariozechner/pi-agent-core": "0.64.0",
"@mariozechner/pi-coding-agent": "0.64.0",
"@mariozechner/pi-tui": "0.64.0",
```

| Package | Versie bij audit | Rol | COCREATORS gebruikt? |
|---|---|---|---|
| `@mariozechner/pi-ai` | 0.64.0 | Transport abstractie + streaming | ✅ ja |
| `@mariozechner/pi-agent-core` | 0.64.0 / 0.66.0 latest | Agent loop + state management | ❌ nee |
| `@mariozechner/pi-coding-agent` | 0.64.0 | CLI coding agent (Claude Code-achtig) | ❌ nee |
| `@mariozechner/pi-tui` | 0.64.0 | Terminal UI componenten | ❌ nee |

## Laag-voor-laag

```
┌──────────────────────────────────────┐
│   Applicatie (OpenClaw of COCREATORS)   │
└─────────────────┬────────────────────┘
                  │
                  │ Optioneel
                  ▼
┌──────────────────────────────────────┐
│   @mariozechner/pi-tui                │
│   Terminal UI (REPL, progress bars,  │
│   keyboard handling)                  │
│                                         │
│   Gebruikt door OpenClaw TUI mode    │
│   COCREATORS gebruikt dit NIET          │
└──────────────────────────────────────┘

┌──────────────────────────────────────┐
│   @mariozechner/pi-coding-agent       │
│   CLI coding agent (Claude Code      │
│   style). Read/Write/Edit/Bash tools.│
│                                         │
│   COCREATORS gebruikt dit NIET          │
│   (de bundled claude-engine.js doet   │
│    iets vergelijkbaars)              │
└──────────────────────────────────────┘

┌──────────────────────────────────────┐
│   @mariozechner/pi-agent-core         │
│   Agent runtime:                      │
│   - Agent loop (while not done)       │
│   - State management                   │
│   - Tool dispatching                   │
│   - Attachment support                 │
│                                         │
│   Exports: agent, agent-loop, proxy,  │
│            types                        │
│                                         │
│   COCREATORS gebruikt dit NIET          │
└──────────────────────────────────────┘

┌──────────────────────────────────────┐
│   @mariozechner/pi-ai (base)          │
│   Low-level LLM streaming:            │
│   - streamSimple() primary API        │
│   - Transport abstractie per provider │
│   - OpenAI / Anthropic / Google /    │
│     Codex responses                   │
│                                         │
│   COCREATORS gebruikt DIT:               │
│   - cocreatie-cli/server.js:16        │
│   - app/src/lib/providers/            │
│     pi-ai-adapter.ts:4                │
└──────────────────────────────────────┘
```

## `pi-ai` — wat COCREATORS gebruikt

De low-level library. 246 KB unpacked. Tiny deps (alleen zichzelf).

**Primary export**: `streamSimple(model, context, { apiKey })`. Accepteert een pi-ai Model object + Context + options, returnt een async iterator van events.

**Event types**:
```typescript
type PiAiEvent =
  | { type: 'text_delta', delta: string }
  | { type: 'tool_use', name: string, input: any, id: string }
  | { type: 'tool_result', tool_use_id: string, result: string }
  | { type: 'done', message?: { usage?: { input: number, output: number } } }
  | { type: 'error', error: string }
```

**Model object** (verplichte velden):
```typescript
interface Model {
  id: string
  name: string
  api: 'openai-completions' | 'openai-responses' | 'openai-codex-responses' 
       | 'anthropic-messages' | 'google-generative-ai' | ...
  provider: string
  baseUrl: string
  reasoning: boolean
  input: Array<'text' | 'image' | 'audio'>
  cost: {
    input: number
    output: number
    cacheRead: number
    cacheWrite: number
  }
  contextWindow: number
  maxTokens: number
}
```

**Alle velden verplicht**. Missend `cost` veld → crash bij streamSimple call. Dit is waarom COCREATORS's `createCodexModel()` en `server.js createPiAiModel()` altijd een complete object returnen.

### Transport keuze

Per `api` field heeft pi-ai een andere transport:

- `openai-completions` → OpenAI /v1/chat/completions
- `openai-responses` → OpenAI /v1/responses (nieuwere API)
- `openai-codex-responses` → chatgpt.com/backend-api (Codex)
- `anthropic-messages` → Anthropic /v1/messages
- `google-generative-ai` → Google generativelanguage.googleapis.com

**Pi-ai doet de provider-specifieke wire format vertaling**. Caller hoeft zich geen zorgen te maken over OpenAI vs Anthropic message format verschillen.

### COCREATORS's gebruik 1: `pi-ai-adapter.ts`

```typescript
// Alleen voor OpenAI Codex OAuth
import { streamSimple } from "@mariozechner/pi-ai"

export function streamCodexResponse(params) {
  const piModel = createCodexModel(params.model)
  const stream = streamSimple(piModel, context, { apiKey: params.apiKey })
  
  // Translate to Vercel AI Data Stream format
  for await (const event of stream) {
    if (event.type === 'text_delta') emit `0:${JSON.stringify(event.delta)}\n`
    if (event.type === 'done') emit `d:{...}\n`
  }
}
```

**Waarom**: chatgpt.com/backend-api werkt niet met `@ai-sdk/openai`. Pi-ai heeft wel een `openai-codex-responses` transport die het werkt.

### COCREATORS's gebruik 2: `cocreatie-cli/server.js`

```javascript
import { streamSimple } from '@mariozechner/pi-ai'

const piModel = createPiAiModel(conn)
const stream = streamSimple(config.model, context, { apiKey: config.apiKey })

for await (const event of stream) {
  // Tool loop, text emit, etc.
}
```

**Waarom**: de daemon gebruikt pi-ai als primary AI library voor **alle** 3 providers, niet alleen Codex.

**Kritiek**: de daemon's `createPiAiModel` switch bouwt handmatig Model objecten voor elke provider, terwijl de web-side `pi-ai-adapter.ts` dit alleen voor Codex doet. **Dubbele model config logic**.

## `pi-agent-core` — wat COCREATORS NIET gebruikt

246 KB unpacked (eerder vermeld in sessie). Bevat:
- `agent.js` / `agent.d.ts`
- `agent-loop.js` / `agent-loop.d.ts`
- `proxy.js` / `proxy.d.ts`
- `types.js` / `types.d.ts`
- `index.js`

**Wat het biedt**: "general-purpose agent with transport abstraction, state management, and attachment support" — per npm description.

In de praktijk:
- Wraps `pi-ai` met een higher-level agent loop (while not done: send, get response, handle tools, repeat)
- State management voor messages history
- Attachment support voor images/files
- Tool dispatching

**Waarom COCREATORS het niet gebruikt**: onze tool loop is handmatig geïmplementeerd in `cocreatie-cli/server.js` (die die logic zelf heeft). Voor de web-side is er geen tool loop (pure text streaming).

**Kans**: als COCREATORS ooit een eigen CLI REPL wil bouwen zonder dependency op externe `claude` binary, zou `pi-agent-core` een goede foundation zijn.

**Nadeel**: net als pi-ai, vereist dat je pi-ai Model objecten bouwt die exact de juiste shape hebben. Tight coupling met pi-ai.

## `pi-coding-agent` — wat COCREATORS NIET gebruikt

Claude Code-achtige CLI. Gebruikt `pi-agent-core` + `pi-tui` voor een interactieve terminal agent met 40+ tools.

**Waarom COCREATORS het niet gebruikt**: COCREATORS's bundled `claude-engine.js` (13 MB) doet iets vergelijkbaars — een fork van Claude Code met eigen tools. Er is dus al een alternatief.

**Als we pi-coding-agent zouden gebruiken**: zou kunnen vervangen worden voor `claude-engine.js`. Smaller bundle (~2 MB), actively maintained, zelfde transport layer als de rest van pi-framework.

## `pi-tui` — wat COCREATORS NIET gebruikt

Terminal UI library. Wordt door pi-coding-agent gebruikt voor de interactive TUI mode.

Features:
- Input prompts
- Progress bars
- Multi-line editors
- Color support
- Keyboard shortcuts

**COCREATORS heeft dit niet nodig** omdat de primary interface de browser is. De CLI delegateert naar externe `claude` binary voor interactieve modus.

## Versie compat

- COCREATORS heeft `@mariozechner/pi-ai ^0.64.0`
- OpenClaw (bij audit) had `0.64.0` exact voor alle 4 packages
- Latest versie bij audit: `pi-agent-core 0.66.0` (5 uur geleden gepubliceerd op 9 april 2026)

**Update frequency**: pi-framework updates **meerdere keren per dag**. 209 versies op npm voor pi-agent-core alleen. Zeer actief project.

**Compatibility**: je moet alle 4 packages op dezelfde versie houden omdat ze intern elkaar importeren. Als je pi-ai naar 0.66 upgradet maar pi-agent-core op 0.64 laat, breekt het.

**COCREATORS's huidige lock**: `pi-ai ^0.64.0` caret range. Zou kunnen ranger `0.64 - 0.99`. Voor de stabiliteit is het beter om exact te pinnen (`0.64.0`) en expliciet te upgraden.

## pi-framework vs eigen adapter

Waarom niet gewoon `@ai-sdk/openai` + `@ai-sdk/anthropic` gebruiken (Vercel AI SDK)?

**Vercel AI SDK beperking**: werkt niet met `chatgpt.com/backend-api` (Codex OAuth). Zie `../01-provider-layer/pi-ai-adapter.md`.

**pi-ai sterke punt**: heeft een `openai-codex-responses` transport die de backend-api kan spreken.

Dus COCREATORS gebruikt:
- **Vercel AI SDK** voor normale providers (OpenAI API key, Anthropic, Google, OpenRouter, etc.)
- **pi-ai** alleen voor OpenAI Codex OAuth pad

**Het daemon** gebruikt pi-ai voor alle 3 providers omdat het historisch geport is uit OpenClaw (die ook pi-ai voor alles gebruikt).

## Zou COCREATORS meer pi-framework moeten gebruiken?

**Pro's**:
- Consistent transport layer (één adapter voor alle providers)
- Codex OAuth werkt automatisch
- Ongoing updates van badlogic
- Geen dubbele model factory logic

**Con's**:
- Afhankelijk van een single-maintainer project
- Pi-ai Model objecten zijn strict (verplichte velden)
- Vercel AI SDK is een meer volwassen ecosysteem
- Next.js + Vercel AI SDK is natively geïntegreerd (streaming response, useChat hook)

**Mijn advies**: **blijf bij Vercel AI SDK als primary**, pi-ai als secondary voor Codex-specifieke use cases. Dit is wat COCREATORS nu doet.

**Wel aanbevolen**: consolideer de pi-ai gebruik. Nu zijn er **twee** plekken (`pi-ai-adapter.ts` + `server.js`). Na daemon unificatie zou er **één** plek moeten zijn (`pi-ai-adapter.ts`).

## Als we pi-agent-core zouden gebruiken

Scenario: COCREATORS bouwt een eigen CLI REPL (in plaats van delegeren naar externe `claude` binary).

```typescript
// app/src/cli/repl.ts
import { createAgent } from '@mariozechner/pi-agent-core'
import { createCodexModel } from '@/lib/providers/pi-ai-adapter'

const agent = createAgent({
  model: createCodexModel('gpt-4o'),
  apiKey: getApiKey(),
  tools: [readFileTool, writeFileTool, bashTool],
})

for await (const event of agent.chat('Hallo')) {
  // Handle events
}
```

**Voordeel**: geen externe `claude` dependency. Self-contained CLI.
**Nadeel**: je moet zelf de REPL input/output handling bouwen (of pi-tui gebruiken).

Dit zou **Breuklijn** "cocreatie delegeert naar externe claude CLI" oplossen. Niet geprioriteerd in huidige audit.

## Risks van pi-framework dependency

1. **Single maintainer** — Mario Zechner (badlogic). Als hij stopt met onderhouden, geen upstream fixes meer.
2. **Fast changing** — 0.x version range suggereert nog niet stable. Breaking changes mogelijk tussen minor versies.
3. **Niet official Anthropic / OpenAI** — third-party wrapper. Kan breken als providers hun API wijzigen voordat pi-ai updates.
4. **Geen TypeScript strict mode** — types zijn `any`-heavy op sommige plekken. Run-time safety not guaranteed.

**Mitigations**:
- Pin exact version (`0.64.0` niet `^0.64.0`)
- Test grondig voor upgrades
- Vendor a fallback implementation voor kritieke paden (pi-ai-adapter.ts is relatief klein, kan vervangen worden door eigen code als nodig)

## Cross-references

- Hoe COCREATORS pi-ai gebruikt in de web app: `../01-provider-layer/pi-ai-adapter.md`
- Hoe de daemon pi-ai gebruikt: `../05-cocreatie-cli/server-daemon.md`
- OpenClaw als volledige pi-framework consumer: `openclaw.md`
- De duplicatie van pi-ai integratie: `../09-audit/breuklijnen.md` Breuklijn 2
