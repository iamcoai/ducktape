> **DEPRECATED (2026-04-10):** De daemon is verwijderd in de unified engine migratie. Admin Chat functionaliteit is geïntegreerd in het unified chat endpoint (`POST /api/chat/[id]/stream`) met tools, @mention character routing, en per-agent policy scopes. Zie CLAUDE.md "Chat Interface — Unified Engine". De `cocreatie-cli/server.js` file is verwijderd.

# `server.js` — Admin Chat Daemon Deep Dive (ARCHIVED)

813 regels Node.js. Draaide als PM2 process `cocreatie-daemon` op port 18800.

Zie ook `../04-chat-paths/admin-chat-daemon.md` voor de chat pipeline beschrijving. Deze file focust op de **interne structuur** van de file zelf.

## File layout (regels 1-813)

```
1-31     Imports + Express/Socket.IO setup + constanten
33-51    decrypt() helper (AES-256-GCM, duplicaat van lib/encryption.ts)
53-87    getProviderConnection() — shell out naar sqlite3 CLI
89-163   createPiAiModel(conn) — hardcoded switch voor 3 providers
165-189  preToolUseHook / postToolUseHook — logging placeholders
190-238  executeToolCall(name, input) — 8 tools switch
240-252  TOOLS array — pi-ai tool definitions
254-265  queryDb(sql) — extra sqlite3 shell helper
267-310  buildPlatformContext() — live DB snapshot
312-405  SYSTEM_PROMPT_BASE — master system prompt (Nederlands)
406-413  parseSlashCommand(message) — /command detector
415-574  executeSlashCommand(name, args) — 27 slash command switch
576-785  io.on('connection') handler — Socket.IO message loop
787-798  HTTP endpoints — /api/cocreatie/health, /api/cocreatie/commands
800-813  server.listen() + graceful shutdown
```

## Imports (regel 1-31)

```javascript
import express from 'express'
import cors from 'cors'
import http from 'http'
import { Server as SocketServer } from 'socket.io'
import { streamSimple } from '@mariozechner/pi-ai'
import crypto from 'crypto'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'
import { execSync } from 'child_process'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const PORT = process.env.DAEMON_PORT || 18800
const COCREATORS_ROOT = process.env.COCREATORS_ROOT || path.join(__dirname, '..', 'app')

const app = express()
const server = http.createServer(app)
const io = new SocketServer(server, { cors: { origin: '*' }, pingTimeout: 120000 })
app.use(cors())
app.use(express.json())
```

**Observaties**:

1. **ES modules** (`import`) — package.json heeft `"type": "module"`
2. **`COCREATORS_ROOT`** — pad naar `cocreators/app/` waar de SQLite DB zit
3. **`PORT = 18800`** — hardcoded default, overridable via `DAEMON_PORT` env var
4. **`cors: { origin: '*' }`** — accepteert verbindingen van elke origin. Dit is veilig voor een localhost-only daemon, maar zou niet moeten in production exposed op het internet
5. **`pingTimeout: 120000`** — Socket.IO ping timeout 2 minuten. Voor lange tool loops die slow running kunnen zijn
6. **Geen authentication middleware** — elke connectie die port 18800 bereikt wordt geaccepteerd

## Constanten + globals

```javascript
// Tool loop limits (regel ~669)
const COMPACT_TOKEN_THRESHOLD = 8000
const COMPACT_PRESERVE_RECENT = 4
const maxIterations = 10

// Tool aliases (regel ~191)
const TOOL_ALIASES = {
  'Read': 'read_file',
  'Write': 'write_file',
  'Edit': 'edit_file',
  'Bash': 'bash',
  'Glob': 'glob_search',
  'Grep': 'grep_search',
  'LS': 'listFiles',
  // etc
}
```

De `TOOL_ALIASES` zijn omdat pi-ai soms verschillende namen gebruikt voor dezelfde tools (Claude Code conventions vs pi-ai conventions). De daemon accepteert beide.

## SYSTEM_PROMPT_BASE (regel 316-405)

De master system prompt is in Nederlands en geeft de AI context over:

- Identiteit: "You are Admin Chat, de AI workspace assistent van het COCREATORS platform"
- Filesystem access: projectroot path
- Framework: Next.js 15 + TypeScript + Tailwind + Prisma SQLite
- Web server: http://localhost:3000

Plus **concrete COCREATORS acties met SQL templates**:

```markdown
### Agents beheren
- **Overzicht**: dbQuery → `SELECT id, name, role, status, task FROM Agent ORDER BY name`
- **Status pauzeren**: dbQuery → `UPDATE Agent SET status = 'PAUSED' WHERE name = '[naam]'`
- **Status hervatten**: dbQuery → `UPDATE Agent SET status = 'IDLE' WHERE name = '[naam]'`
- **Agent aanmaken**: bash → `curl -s -X POST http://localhost:3000/api/agents -H "Content-Type: application/json" -d '{"name":"...","role":"...","task":"..."}'`
- **Agent taak uitvoeren**: bash → `curl -s -X POST http://localhost:3000/api/agents/[id]/execute -H "Content-Type: application/json" -d '{"task":"..."}'`

### Taken beheren (Kanban)
- **Alle openstaande taken**: dbQuery → `SELECT kt.title, kt.status, kt.priority, kc.name as kolom FROM KanbanTask kt JOIN KanbanColumn kc ON kt.columnId = kc.id ORDER BY kt.createdAt DESC LIMIT 20`
- **Taken per project**: dbQuery → ...
```

Dit is een **crucial detail**: de system prompt leert de AI hoe hij COCREATORS-specifieke acties moet uitvoeren. Zonder deze prompt zou de AI niet weten dat hij via `bash curl` agents kan executen of via `dbQuery UPDATE` statussen kan wijzigen.

**Gevolg**: de daemon is effectief **COCREATORS‑specifieke Admin Chat**, niet een generieke AI tool. De prompt hardcodet domeinkennis.

## Graceful shutdown

Aan het einde (regel ~800):

```javascript
server.listen(PORT, () => {
  console.log(`[admin-chat] Server listening on port ${PORT}`)
})

process.on('SIGTERM', () => {
  console.log('[admin-chat] SIGTERM received, shutting down gracefully')
  server.close(() => {
    console.log('[admin-chat] Server closed')
    process.exit(0)
  })
})
```

PM2 stuurt SIGTERM bij `pm2 reload cocreatie-daemon`. De handler geeft open Socket.IO connecties een kans om af te ronden voordat het proces sluit. `kill_timeout: 10000` in `ecosystem.config.js:48` geeft 10 seconden voor deze graceful shutdown.

## HTTP endpoints (regel 787-798)

```javascript
app.get('/api/cocreatie/health', (_req, res) => {
  res.json({ status: 'ok', port: PORT })
})

app.get('/api/cocreatie/commands', (_req, res) => {
  const commands = Array.from(COMMAND_REGISTRY.entries()).map(([name, def]) => ({
    name,
    description: def.description,
    category: def.category,
  }))
  res.json({ commands })
})
```

**`/health`**: simpele liveness check. Gebruikt door `cocreatie /status` (bash wrapper) en door de frontend voor connection indicator.

**`/commands`**: returns de slash command catalog. De frontend (`cocreatie-chat.tsx`) kan dit gebruiken voor autocomplete — maar in de huidige implementatie heeft de frontend een **lokale kopie** van de commands (`SLASH_COMMANDS` array in `cocreatie-chat.tsx:10-39`) die uit sync kan raken.

## Wat NIET in de daemon staat

- **Geen `app.use('/api/chat', ...)`** — chat messages gaan alleen via Socket.IO, niet HTTP
- **Geen Prisma client** — alle DB access via `execSync('sqlite3 ...')`
- **Geen auth middleware** — elke connectie is vertrouwd
- **Geen rate limiting** — onbegrensde message throughput
- **Geen request logging** — alleen console.log stdout naar PM2 log
- **Geen metrics** — geen prometheus/datadog instrumentatie
- **Geen healthcheck op providers** — weet niet of de verbonden providers werken

## Bug: SQL injection in `dbQuery` tool

```javascript
case 'dbQuery': {
  const dbPath = path.join(COCREATORS_ROOT, 'prisma', 'dev.db')
  return execSync(`sqlite3 -json "${dbPath}" "${input.query.replace(/"/g, '\\"')}"`, 
    { encoding: 'utf8', timeout: 10000 }) || '[]'
}
```

**Het probleem**: de `input.query` komt van de AI (tool call argument). De daemon escape't alleen `"` → `\"`. Maar bash interpret meerdere metacharacters:

- `` ` `` command substitution
- `$(...)` command substitution
- `$VAR` variable expansion
- `\` escape (kan verwarring geven met de quote escape)

**Exploit voorbeeld**:
```javascript
// AI calls tool:
{ tool: 'dbQuery', input: { query: 'SELECT 1; DROP TABLE User; --' } }
```

De daemon escape't de `"` maar niet de rest → bash execvd met een shell command dat SQL execut + DROP TABLE.

**Of erger**:
```javascript
{ tool: 'dbQuery', input: { query: 'SELECT 1 $(rm -rf /) --' } }
```

Command substitution ontsnapt uit de SQL context en voert `rm -rf /` uit op de host.

**Mitigerend feit**: de AI zelf genereert deze tool calls, en voor een legitieme admin chat doet de AI dit niet met opzet. Maar een jailbreak (kwaadwillend prompt) zou dit kunnen triggeren. **Dit is een echte security bug** die gefixt moet worden voordat de daemon naar production gaat.

**Correcte oplossing**: gebruik Prisma client (`prisma.$queryRawUnsafe(input.query)`) met parameter binding, of minstens een proper SQL parser + escape.

## Token accounting probleem

De daemon heeft geen `UsageLog` INSERT. Bij elke `streamSimple` call gaat er token usage door pi-ai events, maar niemand schrijft het naar de DB:

```javascript
for await (const event of stream) {
  if (event.type === 'text_delta') {
    socket.emit('text', ...)
  } else if (event.type === 'done') {
    // event.message?.usage bevat tokens, maar wordt NIET naar DB geschreven
    break
  }
}
```

**Gevolg**:
- Admin chat usage is **niet zichtbaar** in `/admin` Usage section (die leest uit `UsageLog`)
- Admin chat **omzeilt budget** checks (want budget check gebruikt `UsageLog` aggregate)
- Cost is **onbekend** voor admin chat sessies

Fix zou zijn: na elke `done` event een `INSERT INTO UsageLog` doen. Nog steeds via sqlite3 shell (geen Prisma in de daemon) of via een Prisma client toevoegen.

## Provider reconnection

De daemon leest de provider connection **bij elke message** opnieuw:

```javascript
socket.on('message', async (data) => {
  // ...
  const conn = getProviderConnection()
  const config = createPiAiModel(conn)
  // ...
})
```

**Voordeel**: als admin in de browser `/admin` tab een nieuwe provider connect, werkt de volgende daemon message al met de nieuwe config. Geen restart nodig.

**Nadeel**: `execSync('sqlite3 -json ...')` per message is een extra proces spawn + DB read. Voor snelle chats merk je het niet, maar het is niet optimaal.

## Socket events protocol

**Client → Server**:
- `message` — `{ content: string, chatId: string }` — nieuwe user message
- `abort` — (geen data) — abort current stream

**Server → Client**:
- `text` — `{ content: string, chatId: string }` — text delta
- `tool_use` — `{ name, input, id, chatId }` — AI wil een tool callen
- `tool_result` — `{ tool_use_id, result, chatId }` — resultaat van tool execution
- `done` — `{ chatId }` — message klaar
- `error` — `{ error: string, chatId }` — error
- `aborted` — `{ chatId }` — acknowledgement van abort

Deze mapping gebeurt in de message handler in `io.on('connection')` (regel 576-785) waarbij pi-ai native events (`text_delta`, `tool_use`, `done`, `error`) worden omgezet naar deze Socket.IO events.

## Waarom deze file bestaat

Historische context: de daemon is een **snelle port uit OpenClaw's pattern** van "een apart proces dat pi-ai runt met tools en een WebSocket expose". Dit pattern werkt goed voor standalone CLI apps (zoals OpenClaw zelf). Voor COCREATORS als geïntegreerde web app is het minder logisch — de web app kan dezelfde tools in Next.js API routes uitvoeren met veel minder complexiteit.

Zie `../11-vision/target-architecture.md` voor hoe dit zou moeten eindigen (verplaatsen naar Next.js API routes).

## File:line reference

Compleet uit mijn scan + bekende info:

| Sectie | Regels |
|---|---|
| Imports + setup | 1-31 |
| `decrypt()` | 38-51 |
| `getProviderConnection()` | 57-87 |
| `createPiAiModel()` env fallback | 93-103 |
| `createPiAiModel()` provider switch | 104-149 |
| `preToolUseHook` | 165-176 |
| `postToolUseHook` | 178-189 |
| `TOOL_ALIASES` | ~191 |
| `executeToolCall()` switch | 193-236 |
| `TOOLS` array (pi-ai format) | 243-252 |
| `queryDb()` helper | 258-265 |
| `buildPlatformContext()` | 267-310 |
| `SYSTEM_PROMPT_BASE` | 316-405 |
| `parseSlashCommand()` | 406-413 |
| `executeSlashCommand()` | 415-574 |
| `io.on('connection')` | 576 |
| Message handler body | 580-783 |
| Slash command detection | 586-596 |
| Provider lookup per message | 598-603 |
| Platform context injection | 610-613 |
| Tool loop while | 669 |
| Auto-compact check | 673-678 |
| Pi-ai streamSimple call | ~685 |
| Stream event loop | ~690-750 |
| Tool execution | ~760 |
| `socket.on('abort')` | 784 |
| `socket.on('disconnect')` | 785 |
| `/api/cocreatie/health` | 792 |
| `/api/cocreatie/commands` | 797 |
| `server.listen()` + shutdown | ~800-813 |

## Cross-references

- Chat flow door de daemon: `../04-chat-paths/admin-chat-daemon.md`
- Slash commands detail: `slash-commands.md`
- Tools detail: `tools.md`
- PM2 setup: `ecosystem-config.md`
- Audit impact: `../09-audit/bottlenecks.md` #2
