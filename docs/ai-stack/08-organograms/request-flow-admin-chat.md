# Request Flow — Admin Chat

Sequence diagram van wat er gebeurt als een admin een bericht stuurt in de Admin Chat (die via de daemon gaat, niet via Next.js API routes).

```
Admin Browser            Next.js web (:3000)      Daemon (:18800)               External AI
(cocreatie-chat.tsx)                                  server.js
       │                         │                       │                           │
       │ [1] User typt bericht   │                       │                           │
       │ socket.emit('message',  │                       │                           │
       │   { content, chatId })  │                       │                           │
       │─────────────────────────┼──────────────────────▶│                           │
       │                         │                       │                           │
       │                         │                       │ [2] parseSlashCommand    │
       │                         │                       │                           │
       │                         │                       │ Is message "/status"?    │
       │                         │                       │                           │
       │                         │                       ├─ Ja: executeSlashCommand │
       │                         │                       │      → DB query          │
       │                         │                       │      → return result     │
       │                         │                       │   socket.emit('text')   │
       │                         │                       │   socket.emit('done')   │
       │                         │                       │   (BYPASS AI)            │
       │                         │                       │                           │
       │                         │                       ├─ Nee: door naar AI flow │
       │                         │                       │                           │
       │                         │                       │ [3] getProviderConnection│
       │                         │                       │                           │
       │                         │                       │ execSync('sqlite3 -json  │
       │                         │                       │   "SELECT provider,      │
       │                         │                       │    accessToken FROM      │
       │                         │                       │    ProviderConnection    │
       │                         │                       │    WHERE isActive = 1    │
       │                         │                       │    LIMIT 1"')            │
       │                         │                       │                           │
       │                         │                       │ decrypt(accessToken)     │
       │                         │                       │                           │
       │                         │                       │ Als geen connection →    │
       │                         │                       │   check env vars         │
       │                         │                       │   (ANTHROPIC_API_KEY)    │
       │                         │                       │                           │
       │                         │                       │ [4] createPiAiModel(conn)│
       │                         │                       │                           │
       │                         │                       │ switch conn.provider:    │
       │                         │                       │  'openai' →              │
       │                         │                       │    gpt-5.4 (Codex)       │
       │                         │                       │  'anthropic' →           │
       │                         │                       │    claude-sonnet-4       │
       │                         │                       │  'google' →              │
       │                         │                       │    gemini-2.5-flash      │
       │                         │                       │                           │
       │                         │                       │ (HARDCODED 3 providers)  │
       │                         │                       │ (HARDCODED 1 model each) │
       │                         │                       │                           │
       │                         │                       │ [5] buildPlatformContext │
       │                         │                       │                           │
       │                         │                       │ queryDb("SELECT * FROM   │
       │                         │                       │   Project WHERE status = │
       │                         │                       │   'ACTIVE' LIMIT 10")    │
       │                         │                       │ queryDb("SELECT * FROM   │
       │                         │                       │   Agent LIMIT 10")       │
       │                         │                       │ queryDb("SELECT * FROM   │
       │                         │                       │   AgentTask WHERE status │
       │                         │                       │   IN ('RUNNING')...")    │
       │                         │                       │                           │
       │                         │                       │ Compose systemPrompt:    │
       │                         │                       │  SYSTEM_PROMPT_BASE      │
       │                         │                       │  + "Platform Status      │
       │                         │                       │     (live):"             │
       │                         │                       │  + project list          │
       │                         │                       │  + agent list            │
       │                         │                       │  + etc.                  │
       │                         │                       │                           │
       │                         │                       │ [6] Build context        │
       │                         │                       │                           │
       │                         │                       │ context = {              │
       │                         │                       │   systemPrompt,          │
       │                         │                       │   messages: [            │
       │                         │                       │     { role: 'user',      │
       │                         │                       │       content: [...] }   │
       │                         │                       │   ],                     │
       │                         │                       │   tools: TOOLS  // 8     │
       │                         │                       │ }                        │
       │                         │                       │                           │
       │                         │                       │ [7] TOOL LOOP start      │
       │                         │                       │ iteration = 0            │
       │                         │                       │ maxIterations = 10       │
       │                         │                       │                           │
       │                         │                       │ while (iter < 10):       │
       │                         │                       │  iter++                  │
       │                         │                       │                           │
       │                         │                       │  Auto-compact als        │
       │                         │                       │  >8000 tokens context    │
       │                         │                       │                           │
       │                         │                       │  [8] streamSimple(       │
       │                         │                       │       piModel, context,  │
       │                         │                       │       { apiKey })        │
       │                         │                       │─────────────────────────▶│
       │                         │                       │                           │
       │                         │                       │                           │ pi-ai call
       │                         │                       │                           │ naar provider
       │                         │                       │                           │ endpoint
       │                         │                       │                           │
       │                         │                       │ [9] for await event      │
       │                         │                       │     of stream             │
       │                         │                       │                           │
       │                         │                       │  event.type ===          │
       │                         │                       │   'text_delta':          │
       │                         │                       │     socket.emit('text',  │
       │                         │                       │       { content,         │
       │                         │                       │         chatId })        │
       │◀─────────────────────────────────────────────────────                       │
       │ [10] React state update │                       │                           │
       │  bufferRef.current +=    │                       │                           │
       │    text                  │                       │                           │
       │  UI incremental render   │                       │                           │
       │                         │                       │                           │
       │                         │                       │  event.type ===          │
       │                         │                       │   'tool_use':            │
       │                         │                       │     toolCalls.push(event)│
       │                         │                       │     socket.emit(         │
       │                         │                       │       'tool_use',        │
       │                         │                       │       { name, input,     │
       │                         │                       │         id, chatId })    │
       │◀─────────────────────────────────────────────────────                       │
       │ [11] Tool call shown in  │                       │                           │
       │  UI with pending status  │                       │                           │
       │                         │                       │                           │
       │                         │                       │  event.type === 'done':  │
       │                         │                       │    break                 │
       │                         │                       │                           │
       │                         │                       │ [12] Tool executie       │
       │                         │                       │                           │
       │                         │                       │ if toolCalls.length > 0: │
       │                         │                       │  for call of toolCalls:  │
       │                         │                       │                           │
       │                         │                       │   preToolUseHook()       │
       │                         │                       │                           │
       │                         │                       │   result = execute       │
       │                         │                       │     ToolCall(call.name,  │
       │                         │                       │              call.input) │
       │                         │                       │                           │
       │                         │                       │   [execSync / fs read    │
       │                         │                       │    / Prisma dbQuery...]  │
       │                         │                       │                           │
       │                         │                       │   postToolUseHook()      │
       │                         │                       │                           │
       │                         │                       │   socket.emit(           │
       │                         │                       │     'tool_result',       │
       │                         │                       │     { tool_use_id,       │
       │                         │                       │       result, chatId })  │
       │◀─────────────────────────────────────────────────────                       │
       │ [13] Tool result shown   │                       │                           │
       │  in UI                   │                       │                           │
       │                         │                       │                           │
       │                         │                       │   context.messages.push( │
       │                         │                       │     tool result)         │
       │                         │                       │                           │
       │                         │                       │  continue  // loop weer  │
       │                         │                       │                           │
       │                         │                       │ ────── next iteration    │
       │                         │                       │ ────── met nieuwe context│
       │                         │                       │ ────── opnieuw streamSimple
       │                         │                       │                           │
       │                         │                       │ Als geen tools meer:     │
       │                         │                       │  break out while loop    │
       │                         │                       │                           │
       │                         │                       │ [14] socket.emit('done') │
       │◀─────────────────────────────────────────────────────                       │
       │ [15] Stream completed    │                       │                           │
       │  bufferRef.current       │                       │                           │
       │    pushed to messages    │                       │                           │
       │  bufferRef.current = null│                       │                           │
       │  Input enabled weer      │                       │                           │
```

## Stap voor stap

### [1] User message via Socket.IO
Frontend `cocreatie-chat.tsx` gebruikt `socket.emit('message', { content, chatId })` om het bericht naar de daemon te sturen. Geen HTTP, geen Next.js API.

### [2] Slash command detection
`parseSlashCommand` check of het bericht begint met `/`. Zo ja: `executeSlashCommand` doet de DB query en returnt een string. Daemon emit `'text'` + `'done'` events direct, **zonder** AI call. Dit is de snelle pad voor `/status`, `/cost`, etc.

### [3] Provider resolution
`getProviderConnection()` via `execSync('sqlite3 ...')`. Leest de **eerste** actieve connection. Fallback naar env vars als geen connection.

### [4] Create pi-ai model config
Hardcoded switch op `conn.provider` → één model per provider. **Geen model keuze mogelijk** door de user.

### [5] Platform context
5 DB queries voor live snapshot. Wordt aan system prompt gevoegd.

### [6] Build pi-ai context
```typescript
{
  systemPrompt: SYSTEM_PROMPT_BASE + '\n\n' + platformContext,
  messages: [{ role: 'user', content: [{ type: 'text', text: userMessage }] }],
  tools: TOOLS  // 8 tools
}
```

### [7] Tool loop start
`while (iteration < 10 && !aborted)`. Max 10 iteraties. Token budget check → auto-compact als > 8000 tokens.

### [8] Pi-ai streamSimple call
Native pi-ai library call naar de provider endpoint. Streaming response.

### [9] Event dispatch
Per event type:
- `text_delta` → Socket.IO `text` event
- `tool_use` → Socket.IO `tool_use` event + collect in toolCalls array
- `done` → break out of event loop

### [10-11] Frontend ontvangt stream
`cocreatie-chat.tsx` handler updated state:
- `text` event → append aan bufferRef
- `tool_use` event → add to toolCalls display state

### [12] Tool execution
Na done event: executeer alle toolCalls via `executeToolCall(name, input)`. Dispatch op name → read_file / bash / dbQuery / etc. Resultaten emit terug als `tool_result` events.

### [13] Frontend toont tool result
Onder de tool call display komt het resultaat te staan (truncated bij 5-10KB).

### [14] Volgende iteratie
Tool results worden in context.messages gepushed. Pi-ai krijgt die in volgende `streamSimple` call. AI kan weer reageren (met text of nieuwe tools).

### [15] Loop klaar
Als één iteration geen tools meer heeft: break. Daemon emit `'done'`. Frontend pushed buffer naar messages state, enables input.

## Belangrijke verschillen met user chat flow

| Aspect | User Chat (web) | Admin Chat (daemon) |
|---|---|---|
| **Transport** | HTTP POST + Vercel Data Stream | Socket.IO WebSocket events |
| **Proces** | Next.js API route | Aparte Node daemon |
| **Auth** | NextAuth session | **Geen expliciete auth** (trust) |
| **Guardrails** | `checkGuardrails()` | **Skipped** |
| **Knowledge injection** | Ja, via `queryKnowledgeForAgent` | **Nee** (platform context in system prompt wel) |
| **Tools** | **Nee** (text only) | 8 tools (read/write/bash/dbQuery/...) |
| **Provider routing** | `getModelForUser()` (14 providers) | `createPiAiModel()` (3 hardcoded) |
| **Credential chain** | Multi-credential rotation + cooldowns | Eerste active |
| **OpenAI pad** | dual (api.openai.com OR chatgpt.com) | Alleen chatgpt.com (Codex) |
| **UsageLog** | Ja, na stream | **Nee** (niet geschreven) |
| **Tool loop** | N/A | Max 10 iteraties |
| **Session compaction** | N/A | Auto @ 8000 tokens |
| **Error recovery** | Credential rotation + OpenRouter fallback | Crash (geen fallback) |

## Cross-references

- Daemon internals: `../05-cocreatie-cli/server-daemon.md`
- Waarom twee paden: `../04-chat-paths/divergence.md`
- Tools lijst: `../05-cocreatie-cli/tools.md`
- Slash commands: `../05-cocreatie-cli/slash-commands.md`
- Audit impact van de splitsing: `../09-audit/bottlenecks.md` #2
