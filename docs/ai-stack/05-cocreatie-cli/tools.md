# Daemon Tools (8)

De 8 tools die de Admin Chat daemon beschikbaar maakt voor de AI. Gedefinieerd in `server.js:243-252`, geïmplementeerd in `executeToolCall()` op regel 190-238.

## Tool definities (pi-ai format)

```javascript
// server.js:243-252
const TOOLS = [
  { name: 'read_file',   description: 'Read a file from the project',  parameters: { type: 'object', properties: { path: { type: 'string', description: 'File path relative to project root' } }, required: ['path'] } },
  { name: 'write_file',  description: 'Write content to a file',        parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } },
  { name: 'edit_file',   description: 'Replace a string in a file',     parameters: { type: 'object', properties: { path: { type: 'string' }, oldString: { type: 'string' }, newString: { type: 'string' } }, required: ['path', 'oldString', 'newString'] } },
  { name: 'bash',        description: 'Execute a bash command',         parameters: { type: 'object', properties: { command: { type: 'string' } }, required: ['command'] } },
  { name: 'glob_search', description: 'Find files by glob pattern',     parameters: { type: 'object', properties: { pattern: { type: 'string' } }, required: ['pattern'] } },
  { name: 'grep_search', description: 'Search code for a pattern',       parameters: { type: 'object', properties: { pattern: { type: 'string' }, path: { type: 'string' } }, required: ['pattern'] } },
  { name: 'listFiles',   description: 'List directory contents',         parameters: { type: 'object', properties: { path: { type: 'string' } } } },
  { name: 'dbQuery',     description: 'Query the SQLite database',      parameters: { type: 'object', properties: { query: { type: 'string', description: 'SQL query' } }, required: ['query'] } },
]
```

**Pi-ai tool format**: `parameters` wordt gebruikt (niet `inputSchema` zoals in Claude API of Vercel AI SDK). Dit is een pi-ai conventie.

## Per tool details

### 1. `read_file` (regel 195-199)

```javascript
case 'read_file': {
  const fullPath = path.resolve(COCREATORS_ROOT, input.path)
  const content = fs.readFileSync(fullPath, 'utf8')
  return content.length > 10000 ? content.slice(0, 10000) + '\n...[truncated]' : content
}
```

**Parameters**:
- `path: string` — relatief aan `COCREATORS_ROOT` (= `cocreators/app/`)

**Gedrag**:
- Leest file als UTF-8 text
- **Truncated bij 10000 chars** — grote files worden afgekapt
- Geen binary file support — zal crashen of garbled output geven

**Security**:
- `path.resolve(COCREATORS_ROOT, input.path)` — absolute path na resolve
- **Geen check dat resolved path binnen COCREATORS_ROOT blijft** — `../../etc/passwd` zou werken. Je kunt overal files lezen die de daemon user toegang toe heeft.

### 2. `write_file` (regel 200-206)

```javascript
case 'write_file': {
  const fullPath = path.resolve(COCREATORS_ROOT, input.path)
  const dir = path.dirname(fullPath)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(fullPath, input.content)
  return `Written: ${input.path} (${input.content.length} chars)`
}
```

**Parameters**:
- `path: string` — waar te schrijven
- `content: string` — wat te schrijven

**Gedrag**:
- `mkdir -p` parent folders als die niet bestaan
- Schrijft file met UTF-8 encoding
- **Overschrijft bestaande files zonder waarschuwing**

**Security**:
- **Zelfde path escape issue** als read_file. Kan overal schrijven waar de daemon user toegang toe heeft.
- Geen backup voor overschreven files
- Geen size limit — kan enorme files schrijven

### 3. `edit_file` (regel 207-213)

```javascript
case 'edit_file': {
  const fullPath = path.resolve(COCREATORS_ROOT, input.path)
  const content = fs.readFileSync(fullPath, 'utf8')
  if (!content.includes(input.oldString)) return `Error: string not found in ${input.path}`
  fs.writeFileSync(fullPath, content.replace(input.oldString, input.newString))
  return `Edited: ${input.path}`
}
```

**Parameters**:
- `path: string`
- `oldString: string` — precies te vervangen
- `newString: string` — vervanging

**Gedrag**:
- Leest file, check of `oldString` erin staat
- Als niet: error return
- Anders: `.replace(oldString, newString)` — **alleen eerste occurrence**
- Schrijft terug

**Claude Code parity**: dit is de bekende "exact string match replace" pattern. Werkt goed voor kleine edits, onbetrouwbaar voor repetitieve strings.

**Bug risico**: als `oldString` meerdere keren in de file staat, wordt alleen de eerste vervangen. Als de AI verwacht alle te vervangen, breekt dat.

### 4. `bash` (regel 214-217)

```javascript
case 'bash': {
  const output = execSync(input.command, { cwd: COCREATORS_ROOT, encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024 })
  return output.length > 5000 ? output.slice(0, 5000) + '\n...[truncated]' : output || '(no output)'
}
```

**Parameters**:
- `command: string` — arbitrary bash command

**Gedrag**:
- `execSync` in COCREATORS_ROOT cwd
- 30 seconde timeout
- 1 MB max stdout buffer
- Truncated bij 5000 chars in response

**Security**:
- **Volledig arbitrary shell execution**. Geen allowlist, geen sandbox.
- Run als de daemon user (in local dev: je eigen user). Kan alles wat je zelf kunt.
- **Je kunt het filesystem wipen** (`rm -rf ~`), **git history flashen** (`git push --force`), **processen killen** (`pkill -9 -u $USER`)
- De mitigatie is trust: "alleen de admin praat met de daemon". Als dat trust breekt (jailbreak, exposed port), is de schade onbegrensd.

### 5. `glob_search` (regel 218-220)

```javascript
case 'glob_search': {
  return execSync(`find . -path "./${input.pattern}" -type f | head -50`, { cwd: COCREATORS_ROOT, encoding: 'utf8', timeout: 10000 }) || 'No files found'
}
```

**Parameters**:
- `pattern: string` — glob pattern

**Gedrag**:
- Delegeert naar `find` via shell
- Max 50 results
- 10 seconde timeout

**Issue**: shell injection via pattern. `input.pattern = "../* -exec rm {} \\; -print"` zou `find` commands kunnen injecteren. Geen escaping.

### 6. `grep_search` (regel 221-224)

```javascript
case 'grep_search': {
  const target = input.path || 'src/'
  return execSync(`grep -rn "${input.pattern.replace(/"/g, '\\"')}" "${target}" --include="*.ts" --include="*.tsx" --include="*.js" | head -30`, { cwd: COCREATORS_ROOT, encoding: 'utf8', timeout: 10000 }) || 'No matches'
}
```

**Parameters**:
- `pattern: string` — text to search
- `path?: string` — directory (default `src/`)

**Gedrag**:
- Delegeert naar `grep -rn` via shell
- Max 30 results
- Alleen `.ts`, `.tsx`, `.js` files
- 10 seconde timeout
- **Escape alleen `"`** — zelfde injection concern als dbQuery

### 7. `listFiles` (regel 225-227)

```javascript
case 'listFiles': {
  return execSync(`ls -la "${input.path || '.'}"`, { cwd: COCREATORS_ROOT, encoding: 'utf8', timeout: 5000 })
}
```

**Parameters**:
- `path?: string` — directory (default current)

**Gedrag**:
- `ls -la` via shell
- 5 seconde timeout

**Issue**: shell injection via path. `input.path = "/; rm -rf /"`.

### 8. `dbQuery` (regel 228-231)

```javascript
case 'dbQuery': {
  const dbPath = path.join(COCREATORS_ROOT, 'prisma', 'dev.db')
  return execSync(`sqlite3 -json "${dbPath}" "${input.query.replace(/"/g, '\\"')}"`, { encoding: 'utf8', timeout: 10000 }) || '[]'
}
```

**Parameters**:
- `query: string` — SQL query

**Gedrag**:
- Delegeert naar `sqlite3 -json` via shell
- 10 seconde timeout
- Return empty JSON array als geen results

**Issues (reeds eerder genoemd)**:
- Shell injection via query (alleen `"` escaped)
- Alleen SQLite, breekt met Postgres
- Geen type validation, geen parameter binding

## Tool loop pattern

In de Socket.IO message handler (regel 576+):

```javascript
// Pseudo code:
let iteration = 0
const maxIterations = 10

while (iteration < maxIterations && !aborted) {
  iteration++
  
  const stream = streamSimple(config.model, context, { apiKey: config.apiKey })
  let toolCalls = []
  
  for await (const event of stream) {
    if (event.type === 'text_delta') {
      socket.emit('text', { content: event.delta, chatId })
    } else if (event.type === 'tool_use') {
      toolCalls.push(event)
      socket.emit('tool_use', { name: event.name, input: event.input, id: event.id, chatId })
    } else if (event.type === 'done') break
  }
  
  if (toolCalls.length > 0) {
    // Execute tools
    for (const call of toolCalls) {
      preToolUseHook(call.name, call.input)
      const result = executeToolCall(call.name, call.input)
      postToolUseHook(call.name, call.input, result, false)
      socket.emit('tool_result', { tool_use_id: call.id, result, chatId })
      context.messages.push(/* tool result */)
    }
    continue  // Loop weer met nieuwe context
  }
  
  break  // Geen meer tools nodig
}
```

**Max 10 iteraties**: voorkomt runaway loops waar de AI steeds nieuwe tools wil callen. In de praktijk stopt de AI meestal bij 1-3 iteraties.

**Tool calls parallel**: binnen één iteratie kan de AI meerdere tools aanroepen. Die worden **sequentieel** geëxecuteerd in een for loop. Geen Promise.all, geen parallel execution.

## Pre/post hooks

```javascript
function preToolUseHook(canonical, input) {
  console.log(`[admin-chat] Tool use: ${canonical}`, JSON.stringify(input).slice(0, 200))
}

function postToolUseHook(canonical, _input, _output, isError) {
  console.log(`[admin-chat] Tool ${isError ? 'error' : 'result'}: ${canonical}`)
}
```

**Beperkt**: alleen console logging, geen permission check, geen audit trail naar DB. In tegenstelling tot Claude Code's hook systeem dat veel krachtiger is.

**Gemiste kansen**:
- Geen per-tool permission policy
- Geen approval flow voor risky tools (bash, write_file)
- Geen undo capability
- Geen tool usage metrics

## Tool aliases (regel ~191)

```javascript
const TOOL_ALIASES = {
  'Read': 'read_file',
  'Write': 'write_file',
  'Edit': 'edit_file',
  'Bash': 'bash',
  'Glob': 'glob_search',
  'Grep': 'grep_search',
  'LS': 'listFiles',
  // ...
}
```

Pi-ai soms returnt tool namen in Claude Code conventie (`Read`, `Bash`), soms in snake_case (`read_file`, `bash`). De aliases map accepteert beide.

## Response size limits

| Tool | Limit | Truncation bericht |
|---|---|---|
| `read_file` | 10000 chars | `'\n...[truncated]'` |
| `bash` | 5000 chars | `'\n...[truncated]'` |
| `glob_search` | 50 results (via `head -50`) | — |
| `grep_search` | 30 results (via `head -30`) | — |
| `listFiles` | geen expliciete limit | — |
| `dbQuery` | geen expliciete limit | — |
| `write_file` | n.v.t. (input gelimiteerd door tool params) | — |
| `edit_file` | n.v.t. | — |

**Reden**: voorkom dat een tool result de AI context volblaast. Maar `dbQuery` kan theoretisch een 100MB result dump als je SELECT * FROM grote_tabel doet. De 1MB `maxBuffer` van execSync zou dat catchen.

## Vergelijking met Claude Code's tools

Claude Code (de echte CLI, v2.1.87 die gebundeled is als `claude-engine.js`) heeft **veel meer** tools:
- 40+ tools vs 8
- Task management tools (TaskCreate, TaskUpdate)
- Notebook tools (Jupyter)
- MCP protocol tools
- Plugin tools
- Approval flows
- Session memory
- etc.

De daemon heeft een **minimale subset** — net genoeg om admin chat functies te dekken (lees/schrijf files, run shell, query DB). Voor een full "admin AI that can do anything" zou je naar Claude Code moeten.

## Hoe de AI de tools gebruikt

Bij een message zoals "maak een nieuwe agent voor emails":

1. AI krijgt `TOOLS` array in context
2. AI plant: "ik moet een Agent rij maken in de DB, met de juiste velden"
3. AI roept `dbQuery` tool aan: `{ query: "INSERT INTO Agent (name, role, systemPrompt, model) VALUES ('Email Agent', 'specialist', '...', 'openai/gpt-4o')" }`
4. Daemon executeert, returnt "1 row inserted"
5. AI reageert: "Email Agent aangemaakt"

**Of** de AI kiest een web API call via `bash`:
```
bash: curl -X POST http://localhost:3000/api/agents -H "Content-Type: application/json" -d '{...}'
```

Dit pad gaat door de web app, dus wel guardrails + Prisma + UsageLog. Maar het is aan de AI om deze keuze te maken — geen enforcement dat de AI niet direct SQL doet.

**Gevolg**: admin chat acties zijn **niet auditeerbaar** omdat de AI zowel direct SQL kan doen (via dbQuery) als web API calls (via bash curl), en alleen de laatste logt UsageLog.

## File:line reference

| Tool | Regels |
|---|---|
| `TOOLS` array | 243-252 |
| `TOOL_ALIASES` | ~191 |
| `executeToolCall` switch | 190-238 |
| `read_file` | 195-199 |
| `write_file` | 200-206 |
| `edit_file` | 207-213 |
| `bash` | 214-217 |
| `glob_search` | 218-220 |
| `grep_search` | 221-224 |
| `listFiles` | 225-227 |
| `dbQuery` | 228-231 |
| `preToolUseHook` | 165-176 |
| `postToolUseHook` | 178-189 |
| Tool loop in message handler | `io.on('connection')` `while (iteration < 10)` |
