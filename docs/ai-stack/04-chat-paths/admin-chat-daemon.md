> **DEPRECATED (2026-04-10):** De daemon is verwijderd in de unified engine migratie. Admin Chat functionaliteit is geïntegreerd in het unified chat endpoint met tools + @mention character routing. Zie CLAUDE.md "Chat Interface — Unified Engine". De `cocreatie-cli/server.js` en `cocreatie-chat.tsx` files zijn verwijderd.

# Admin Chat Daemon — `cocreatie-cli/server.js` (ARCHIVED)

813 regels Node.js code. Was een Express + Socket.IO server die draaide als apart PM2 process op port 18800. De **enige** consumer was de browser `cocreatie-chat.tsx` component.

## Overzicht

```
Browser (cocreatie-chat.tsx)
  ↓ Socket.IO verbinding
  ws://localhost:18800
  ↓ Events: message, abort
cocreatie-cli/server.js
  ↓ getProviderConnection (sqlite3 shell out)
  ↓ createPiAiModel (hardcoded switch)
  ↓ executeSlashCommand (27 commands) OF pi-ai streamSimple (tool loop)
  ↓ Tool execution (8 tools inline)
  ↓ Events: text, tool_use, tool_result, done, error, aborted
Browser
```

## File structuur

Uit `server.js` met regels:

| Sectie | Regels | Doel |
|---|---|---|
| Imports en setup | 1-31 | Express, Socket.IO, pi-ai, crypto |
| `decrypt()` | 38-51 | AES-256-GCM decrypt duplicaat |
| `getProviderConnection()` | 57-87 | SQLite shell query, JWT parse voor Codex |
| `createPiAiModel()` | 93-163 | Hardcoded switch voor 3 providers |
| `preToolUseHook` / `postToolUseHook` | 165-189 | Tool logging placeholder |
| `executeToolCall()` | 190-238 | 8 tools inline |
| `TOOLS` array | 243-252 | pi-ai tool definitions |
| `queryDb()` | 258-265 | Extra sqlite3 shell helper |
| `buildPlatformContext()` | 267-310 | Live DB snapshot voor system prompt |
| `SYSTEM_PROMPT_BASE` | 316-405 | Master system prompt |
| `parseSlashCommand` / `executeSlashCommand` | 406-574 | 27 slash commands |
| `io.on('connection')` | 576-785 | Message handler met tool loop + compaction |
| Health + commands endpoints | 792-798 | HTTP GET endpoints |

Totaal 813 regels.

## `getProviderConnection()` — credentials lezen (regel 57-87)

```javascript
function getProviderConnection() {
  try {
    const dbPath = path.join(COCREATORS_ROOT, 'prisma', 'dev.db')
    if (!fs.existsSync(dbPath)) return null
    const result = execSync(
      `sqlite3 "${dbPath}" "SELECT provider, accessToken FROM ProviderConnection WHERE isActive = 1 LIMIT 1"`,
      { encoding: 'utf8', timeout: 5000 }
    ).trim()
    if (!result) return null
    const [provider, enc] = result.split('|')
    const apiKey = decrypt(enc)
    if (!apiKey) return null
    
    // For OpenAI Codex: extract account ID from JWT
    let accountId = null
    if (provider === 'openai') {
      try {
        const parts = apiKey.split('.')
        if (parts.length === 3) {
          const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString())
          accountId = payload?.['https://api.openai.com/auth']?.chatgpt_account_id || null
        }
      } catch { /* not a JWT */ }
    }
    
    return { provider, apiKey, accountId }
  } catch (e) {
    console.error('[admin-chat] DB read:', e.message)
    return null
  }
}
```

**Pijnpunten**:

1. **Shell out naar sqlite3 CLI** — bypast Prisma volledig. Alleen werkt voor SQLite, niet voor Postgres. In Docker Postgres mode valt de daemon terug op env vars.

2. **`LIMIT 1`** — neemt de **eerste** active connection, geen rotation, geen priority. Alle andere credentials worden genegeerd.

3. **`split('|')`** — sqlite3 CLI output format met `|` als column separator. Broken als tokens `|` bevatten.

4. **JWT parse voor Codex** — specifieke code voor OpenAI's OAuth JWT format om het `chatgpt_account_id` te extracten. Dit is omdat pi-ai dit account ID nodig heeft voor Codex API calls.

5. **Stilzwijgend null terug bij errors** — als DB niet bestaat, als query faalt, als decrypt faalt: `return null`. De caller krijgt geen indicatie wat er mis ging.

## `createPiAiModel(conn)` — hardcoded switch (regel 93-163)

```javascript
function createPiAiModel(conn) {
  if (!conn) {
    // Fallback env vars
    if (process.env.ANTHROPIC_API_KEY) return {
      model: {
        id: 'claude-sonnet-4',
        name: 'Claude Sonnet 4',
        api: 'anthropic-messages',
        provider: 'anthropic',
        baseUrl: 'https://api.anthropic.com',
        reasoning: true,
        input: ['text', 'image'],
        cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
        contextWindow: 200000,
        maxTokens: 64000,
      },
      apiKey: process.env.ANTHROPIC_API_KEY,
      provider: 'anthropic',
    }
    if (process.env.OPENAI_API_KEY) return {
      /* similar for OpenAI */
    }
    return null
  }
  
  switch (conn.provider) {
    case 'openai':
      return {
        model: {
          id: 'gpt-5.4',
          name: 'GPT-5.4',
          api: 'openai-codex-responses',
          provider: 'openai-codex',
          baseUrl: 'https://chatgpt.com/backend-api',
          reasoning: false,
          input: ['text'],
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
          contextWindow: 128000,
          maxTokens: 16384,
        },
        apiKey: conn.apiKey,
        provider: 'openai',
        accountId: conn.accountId,
      }
    
    case 'anthropic':
      return {
        model: {
          id: 'claude-sonnet-4',
          api: 'anthropic-messages',
          baseUrl: 'https://api.anthropic.com',
          cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
          contextWindow: 200000,
          maxTokens: 64000,
          /* ... */
        },
        apiKey: conn.apiKey,
        provider: 'anthropic',
      }
    
    case 'google':
      return {
        model: {
          id: 'gemini-2.5-flash',
          api: 'google-generative-ai',
          cost: { input: 0.075, output: 0.3, cacheRead: 0, cacheWrite: 0 },
          contextWindow: 1048576,
          maxTokens: 8192,
          /* ... */
        },
        apiKey: conn.apiKey,
        provider: 'google',
      }
    
    default:
      return null
  }
}
```

**Kritische observaties**:

1. **Slechts 3 providers** — OpenAI Codex, Anthropic, Google. Geen Mistral, xAI, DeepSeek, OpenRouter, etc. Admin chat werkt dus alleen met deze 3.

2. **Één hardcoded model per provider**:
   - OpenAI → `gpt-5.4` (Codex)
   - Anthropic → `claude-sonnet-4`
   - Google → `gemini-2.5-flash`
   
   Admin kan **geen ander model kiezen** voor admin chat. Geen model selector.

3. **Cost hardcoded** — per model inline, afwijkend van de 3 andere pricing tables in de codebase. Nu zijn er **4** pricing bronnen in COCREATORS.

4. **Pi-ai Model object vereist alle velden** — mist er één → pi-ai crasht. Dit is de reden dat de objecten zo volledig zijn ingevuld.

5. **Env var fallback** — als geen connection: check `ANTHROPIC_API_KEY` en `OPENAI_API_KEY` env vars. Dit maakt local dev mogelijk zonder eerst OAuth te doen.

## 8 Tools (regel 190-252)

`executeToolCall()` dispatch:

```javascript
function executeToolCall(name, input) {
  const canonical = TOOL_ALIASES[name] ?? name
  try {
    switch (canonical) {
      case 'read_file': {
        const fullPath = path.resolve(COCREATORS_ROOT, input.path)
        const content = fs.readFileSync(fullPath, 'utf8')
        return content.length > 10000 ? content.slice(0, 10000) + '\n...[truncated]' : content
      }
      case 'write_file': {
        const fullPath = path.resolve(COCREATORS_ROOT, input.path)
        fs.writeFileSync(fullPath, input.content)
        return `Written: ${input.path} (${input.content.length} chars)`
      }
      case 'edit_file': {
        const content = fs.readFileSync(fullPath, 'utf8')
        if (!content.includes(input.oldString)) return `Error: string not found`
        fs.writeFileSync(fullPath, content.replace(input.oldString, input.newString))
        return `Edited: ${input.path}`
      }
      case 'bash': {
        return execSync(input.command, { cwd: COCREATORS_ROOT, encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024 })
      }
      case 'glob_search': {
        return execSync(`find . -path "./${input.pattern}" -type f | head -50`, { cwd: COCREATORS_ROOT, encoding: 'utf8' })
      }
      case 'grep_search': {
        return execSync(`grep -rn "${input.pattern}" "${target}" --include="*.ts" ...`)
      }
      case 'listFiles': {
        return execSync(`ls -la "${input.path || '.'}"`)
      }
      case 'dbQuery': {
        return execSync(`sqlite3 -json "${dbPath}" "${input.query}"`)
      }
    }
  } catch (e) {
    return `Error: ${e.message}`
  }
}
```

**Security observaties**:

1. **`bash`** — execute arbitrary shell commands. Geen sandbox, geen allowlist. De daemon draait als de user die hem start (admin).

2. **`write_file` / `edit_file`** — arbitrary file writes. Geen path restriction beyond `path.resolve(COCREATORS_ROOT, ...)` wat nog steeds escape toelaat via `../`.

3. **`dbQuery`** — direct SQL via shell. **SQL injection via `input.query.replace(/"/g, '\\"')`** — dit escape is ontoereikend. Een query met backslashes of andere shell metacharacters kan uitbreken.

4. **Geen approval flow** — de daemon executeert tools direct zonder te vragen. Dit is "trust the admin" model.

5. **Output truncation** — bij 10KB files of 5KB bash output. Voorkomt dat de daemon teveel data teruggeeft in één tool result.

## 27 Slash Commands (regel 406-574)

`parseSlashCommand` detecteert `/` prefix, `executeSlashCommand` dispatch:

```javascript
function executeSlashCommand(name, args) {
  switch (name) {
    case 'help':      // Toon alle commands
    case 'version':   // COCREATORS + daemon versie
    case 'clear':     // Return __CLEAR_CONVERSATION__ sentinel
    case 'status':    // DB query: agents, tasks, sessions
    case 'stats':     // DB counts: users, projects, tasks, etc.
    case 'cost':      // DB aggregate: UsageLog per model today
    case 'usage':     // DB aggregate: UsageLog all-time per model
    case 'agents':    // DB SELECT: list agents met status
    case 'tasks':     // DB SELECT: kanban tasks met filter
    case 'memory':    // ?
    case 'skills':    // ?
    case 'session':   // ?
    case 'compact':   // ?
    case 'export':    // ?
    case 'resume':    // ?
    case 'commit':    // ?
    case 'diff':      // ?
    case 'branch':    // ?
    case 'model':     // ← stub: returns null, pass-through to AI
    case 'config':    // ?
    case 'permissions': // ?
    case 'mcp':       // ?
    case 'plugin':    // ?
    case 'init':      // ?
    case 'onboarding':  // ← stub: returns null
    case 'plan':      // ← stub: returns null
    case 'review':    // ← stub: returns null
    case 'doctor':    // ?
    default:
      return null   // Pass through to AI
  }
}
```

**Functioneel geïmplementeerd (met DB queries)**: `/help`, `/version`, `/clear`, `/status`, `/stats`, `/cost`, `/usage`, `/agents`, `/tasks`

**Stubs (return null → pass through)**: `/model`, `/onboarding`, `/plan`, `/review`, mogelijk meer.

Commands die `null` returnen worden doorgegeven aan de AI als normale tekst. Dus `/plan` typen geeft de AI context "de user typte /plan" en de AI reageert als ze de command begreep — maar er wordt geen echte plan logic uitgevoerd.

## `buildPlatformContext()` — live system prompt (regel 267-310)

Bij elke message wordt een live snapshot van de platform state in de system prompt geïnjecteerd:

```javascript
function buildPlatformContext() {
  try {
    const projects = queryDb("SELECT name, status FROM Project WHERE status = 'ACTIVE' ORDER BY name LIMIT 10")
    const agents = queryDb("SELECT name, status FROM Agent ORDER BY name LIMIT 10")
    const activeTasks = queryDb("SELECT a.name as agent, at.status, at.task FROM AgentTask at JOIN Agent a ON a.id = at.agentId WHERE at.status IN ('RUNNING', 'QUEUED') ORDER BY at.createdAt DESC LIMIT 5")
    const knowledgeStats = queryDb("SELECT category, COUNT(*) as count FROM KnowledgeFile WHERE type = 'file' GROUP BY category ORDER BY count DESC LIMIT 8")
    const users = queryDb("SELECT role, COUNT(*) as count FROM User GROUP BY role")
    
    const lines = ['## Platform Status (live)']
    if (projects.length > 0) lines.push(`**Projecten (actief):** ${projects.map(p => p.name).join(', ')}`)
    if (agents.length > 0) lines.push(`**Agents:** ${agents.map(a => `${a.name} (${a.status || 'IDLE'})`).join(', ')}`)
    if (activeTasks.length > 0) lines.push(`**Actieve taken:** ${activeTasks.map(t => `${t.agent}: ${t.task?.slice(0, 60)}`).join(' | ')}`)
    if (knowledgeStats.length > 0) lines.push(`**Knowledge Base:** ${knowledgeStats.length} categorieën`)
    if (users.length > 0) lines.push(`**Gebruikers:** ${users.map(u => `${u.role}: ${u.count}`).join(', ')}`)
    
    return lines.join('\n')
  } catch (e) {
    return ''
  }
}
```

Het resultaat wordt geconcateneerd aan `SYSTEM_PROMPT_BASE`:

```javascript
const platformContext = buildPlatformContext()
const systemPrompt = platformContext
  ? `${SYSTEM_PROMPT_BASE}\n\n${platformContext}`
  : SYSTEM_PROMPT_BASE
```

**Gevolg**: de AI ziet bij elke message:
```
Je bent Admin Chat ...
Framework: Next.js 15 ...

## Platform Status (live)
**Projecten (actief):** Acme Zonnedak, Support Kwaliteit, ...
**Agents:** Wiki Maintainer (IDLE), CTO Agent (RUNNING), ...
**Actieve taken:** CTO Agent: Integration fix voor ...
**Knowledge Base:** 12 categorieën
**Gebruikers:** ADMIN: 1, USER: 3
```

Dit geeft de AI **echte live context** — niet afhankelijk van hardcoded hints. Een krachtige feature, maar ook een constant overhead per request (5 DB queries).

## Connection handler met tool loop (regel 576-785)

De kern van de daemon: de Socket.IO `connection` handler die per message de tool loop runt:

```javascript
io.on('connection', (socket) => {
  let aborted = false
  
  socket.on('message', async (data) => {
    const { content, chatId } = data
    aborted = false
    
    // Check slash command
    const parsed = parseSlashCommand(content)
    if (parsed) {
      const cmdResult = executeSlashCommand(parsed.name, parsed.args)
      if (cmdResult !== null) {
        socket.emit('text', { content: cmdResult, chatId })
        socket.emit('done', { chatId })
        return
      }
    }
    
    // Get provider + model
    const conn = getProviderConnection()
    const config = createPiAiModel(conn)
    if (!config) {
      socket.emit('error', { error: 'No AI provider configured.', chatId })
      return
    }
    
    // Build context
    const platformContext = buildPlatformContext()
    const systemPrompt = platformContext ? `${SYSTEM_PROMPT_BASE}\n\n${platformContext}` : SYSTEM_PROMPT_BASE
    
    const context = {
      systemPrompt,
      messages: [{ role: 'user', content: [{ type: 'text', text: content }] }],
      tools: TOOLS,
    }
    
    // Tool loop — max 10 iterations
    let iteration = 0
    const maxIterations = 10
    const COMPACT_TOKEN_THRESHOLD = 8000
    const COMPACT_PRESERVE_RECENT = 4
    
    while (iteration < maxIterations && !aborted) {
      iteration++
      
      // Auto-compact context als het te groot wordt
      if (context.messages.length > COMPACT_PRESERVE_RECENT && 
          estimateDaemonTokens(context.messages) >= COMPACT_TOKEN_THRESHOLD) {
        context.messages = compactDaemonContext(context.messages)
      }
      
      // Stream from pi-ai
      const stream = streamSimple(config.model, context, {
        apiKey: config.apiKey,
        ...(config.accountId && { accountId: config.accountId }),
      })
      
      let assistantText = ''
      let toolCalls = []
      
      for await (const event of stream) {
        if (aborted) break
        
        if (event.type === 'text_delta') {
          assistantText += event.delta
          socket.emit('text', { content: event.delta, chatId })
        } else if (event.type === 'tool_use') {
          toolCalls.push(event)
          socket.emit('tool_use', { name: event.name, input: event.input, id: event.id, chatId })
        } else if (event.type === 'done') {
          break
        }
      }
      
      // Als er tool calls waren: execute ze en loop opnieuw
      if (toolCalls.length > 0) {
        const toolResults = []
        for (const call of toolCalls) {
          preToolUseHook(call.name, call.input)
          const result = executeToolCall(call.name, call.input)
          postToolUseHook(call.name, call.input, result, false)
          socket.emit('tool_result', { tool_use_id: call.id, result, chatId })
          toolResults.push({ type: 'tool_result', tool_use_id: call.id, content: result })
        }
        
        // Push assistant + tool results naar context voor volgende iteration
        context.messages.push({ role: 'assistant', content: [/* text + tool_use blocks */] })
        context.messages.push({ role: 'toolResult', content: toolResults })
        continue
      }
      
      // Geen tool calls → done
      break
    }
    
    socket.emit('done', { chatId })
  })
  
  socket.on('abort', () => { aborted = true })
  socket.on('disconnect', () => console.log(`[admin-chat] Disconnected`))
})
```

**Key features**:

1. **Slash command detection eerst** — als message met `/` begint en bekend command is: execute en return zonder AI call

2. **Provider check** — als geen connection en geen env var: error direct

3. **Platform context injectie** — verse DB snapshot bij elke message

4. **Tool loop max 10 iteraties** — voorkomt runaway loops waar AI steeds nieuwe tools wil callen

5. **Auto-compaction bij >8000 tokens** — behoudt laatste 4 messages + summary van oudere. Port uit `claw-code-main`.

6. **Abort support** — user kan mid-stream een socket event sturen om te stoppen

7. **pi-ai streaming events vertaald naar Socket.IO events** — `text_delta` → `text`, `tool_use` → `tool_use`, etc.

## Compaction logic

```javascript
function estimateDaemonTokens(messages) {
  return messages.reduce((sum, m) => {
    const text = Array.isArray(m.content)
      ? m.content.map(b => b.text ?? JSON.stringify(b)).join(' ')
      : String(m.content ?? '')
    return sum + Math.floor(text.length / 4) + 1
  }, 0)
}

function compactDaemonContext(messages) {
  if (messages.length <= COMPACT_PRESERVE_RECENT) return messages
  const keepFrom = messages.length - COMPACT_PRESERVE_RECENT
  const removed = messages.slice(0, keepFrom)
  const preserved = messages.slice(keepFrom)
  
  const userMsgs = removed.filter(m => m.role === 'user').length
  const assistantMsgs = removed.filter(m => m.role === 'assistant').length
  const toolMsgs = removed.filter(m => m.role === 'toolResult').length
  
  const summaryLines = [
    'This session is being continued from earlier context. Summary of compacted messages:',
    `- Scope: ${removed.length} messages compacted (user=${userMsgs}, assistant=${assistantMsgs}, tool=${toolMsgs}).`,
  ]
  
  // Extract laatste 3 user requests voor context
  const recentRequests = removed
    .filter(m => m.role === 'user')
    .slice(-3)
    .map(m => /* extract text */)
  
  if (recentRequests.length > 0) {
    summaryLines.push('- Recent user requests:')
    recentRequests.forEach(r => summaryLines.push(`  - ${r}`))
  }
  
  return [
    { role: 'user', content: [{ type: 'text', text: summaryLines.join('\n') }] },
    ...preserved,
  ]
}
```

**Token estimate**: `chars / 4` heuristic + 1 per message. Grof maar voldoende voor de threshold check.

**Compact strategie**: behoud de laatste 4 messages volledig, vervang oudere door één summary message met stats + laatste 3 user requests. Dit voorkomt dat de tool loop context explodeert in meerdere iterations.

## Health + commands endpoints

Regel 792-798:

```javascript
app.get('/api/cocreatie/health', (_req, res) => {
  res.json({ status: 'ok', port: PORT })
})

app.get('/api/cocreatie/commands', (_req, res) => {
  // Return the command catalog voor frontend autocomplete
  res.json(COMMAND_REGISTRY)
})
```

De `/health` endpoint wordt gebruikt door `cocreatie /status` in de bash wrapper en door de frontend connection status indicator (groene/rode bolletje).

## Wat de daemon NIET doet

❌ **Geen Prisma** — shell out naar sqlite3 CLI
❌ **Geen multi-credential rotation** — eerste active connection only
❌ **Geen OAuth refresh** — als een OAuth token expired is, faalt de call
❌ **Geen guardrails** — alle calls gaan door, geen budget/allowlist check
❌ **Geen UsageLog schrijven** — cost tracking is afwezig (geen INSERT INTO UsageLog)
❌ **Geen authentication** — trust dat port 18800 alleen door admin wordt bereikt
❌ **Geen rate limiting** — admin kan unlimited messages sturen
❌ **Geen gedeelde code met web app provider routing** — volledig losse codebase
❌ **Geen Ollama / andere self-hosted providers** — alleen OpenAI/Anthropic/Google hardcoded

## Bekende issues

Zie `../09-audit/bottlenecks.md` bottleneck #2 voor de volledige impact.

De daemon is een **snelle port uit OpenClaw** die nooit volwassen werd. Ideale toestand: deze code samenvoegen met de web provider routing zodat er één implementatie is.

## File:line reference

Uitgebreide lijst van alle functies in `cocreatie-cli/server.js`:

| Functie/sectie | Regels |
|---|---|
| Imports + setup | 1-31 |
| `decrypt` | 38-51 |
| `getProviderConnection` | 57-87 |
| `createPiAiModel` | 93-149 (switch) |
| `createPiAiModel` env fallback | 93-103 |
| `preToolUseHook` | 165-176 |
| `postToolUseHook` | 178-189 |
| `executeToolCall` | 190-238 |
| `TOOLS` array (pi-ai format) | 243-252 |
| `queryDb` helper | 258-265 |
| `buildPlatformContext` | 267-310 |
| `SYSTEM_PROMPT_BASE` | 316-405 |
| `parseSlashCommand` | 406-413 |
| `executeSlashCommand` | 415-574 |
| `io.on('connection')` | 576 |
| Message handler | 580-783 |
| Slash command check | 586-596 |
| Provider lookup | 598-603 |
| Platform context | 609-613 |
| Tool loop while | 669 |
| Auto-compact check | 673-678 |
| Stream event dispatch | 690-750 (approx) |
| Abort handling | 784-785 |
| `/api/cocreatie/health` | 792 |
| `/api/cocreatie/commands` | 797 |
