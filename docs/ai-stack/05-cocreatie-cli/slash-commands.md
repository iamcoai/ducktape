# Daemon Slash Commands

27 slash commands geïmplementeerd in `server.js:406-574`. Deze zijn actief in de Admin Chat — typ `/help`, `/status`, etc. in de chat en ze worden uitgevoerd door de daemon zelf (niet door de AI).

## Hoe het werkt

`parseSlashCommand(message)` (regel 406) detecteert of een message met `/` begint en split in `{ name, args }`:

```javascript
function parseSlashCommand(message) {
  const trimmed = message.trim()
  if (!trimmed.startsWith('/')) return null
  const parts = trimmed.slice(1).split(' ')
  const name = (parts[0] || '').toLowerCase()
  const args = parts.slice(1).join(' ')
  return name ? { name, args } : null
}
```

Dan wordt `executeSlashCommand(name, args)` (regel 416) aangeroepen die een switch doet per command.

**Return values**:
- **String** — het command heeft een antwoord gegenereerd, wordt direct naar de frontend gestuurd zonder AI call
- **`null`** — pass-through naar de AI; het command wordt gewoon als tekst naar de AI gestuurd
- **`'__CLEAR_CONVERSATION__'`** — speciale sentinel die de frontend triggert om de conversation te clearen

## De 27 commands

### Core / info (2)

**`/help`** — regel 418-431
Toon alle beschikbare commands, gegroepeerd per category. Gebruikt de in-code `COMMAND_REGISTRY` Map voor de lijst.

**`/version`** — regel 432-433
```javascript
return '**COCREATORS Platform**\n- Version: 1.0.0\n- Daemon: Admin Chat (pi-ai)\n- Framework: Next.js 15 + Prisma'
```
Statische string. Geen DB query.

### Session management (6)

**`/clear`** — regel 434-435
```javascript
return '__CLEAR_CONVERSATION__'
```
Sentinel. De frontend (cocreatie-chat.tsx) herkent deze string en clear de messages state.

**`/session`** — stub of minimaal
**`/compact`** — stub
**`/export`** — stub
**`/resume`** — stub

Deze hebben placeholder implementaties of returnen null (pass-through).

### Monitoring (5)

**`/status`** — regel 436-449
```javascript
case 'status': {
  try {
    const agents = queryDb("SELECT name, status FROM Agent ORDER BY name LIMIT 20")
    const tasks = queryDb("SELECT status, COUNT(*) as count FROM KanbanTask GROUP BY status")
    const sessions = queryDb("SELECT COUNT(*) as count FROM ChatSession WHERE archivedAt IS NULL")
    const lines = ['## Platform Status\n']
    lines.push(`**Daemon:** Port ${PORT} ✓`)
    lines.push('**Web:** http://localhost:3000')
    if (agents.length > 0) { 
      lines.push('\n**Agents:**')
      for (const a of agents) lines.push(`  - ${a.name}: ${a.status || 'IDLE'}`)
    }
    if (tasks.length > 0) {
      lines.push('\n**Taken:**')
      for (const t of tasks) lines.push(`  - ${t.status}: ${t.count}`)
    }
    if (sessions.length > 0) lines.push(`\n**Chat sessies:** ${sessions[0].count} actief`)
    return lines.join('\n')
  } catch (e) { return `Status fout: ${e.message}` }
}
```

Output voorbeeld:
```
## Platform Status

**Daemon:** Port 18800 ✓
**Web:** http://localhost:3000

**Agents:**
  - Wiki Maintainer: IDLE
  - CTO Agent: RUNNING

**Taken:**
  - TODO: 12
  - IN_PROGRESS: 3
  - DONE: 45

**Chat sessies:** 7 actief
```

**`/stats`** — regel 450-464
Dashboard statistieken. UNION query over Agent, KanbanTask, Project, KnowledgeFile, User, ChatSession counts.

**`/cost`** — regel 465-475
```javascript
case 'cost': {
  try {
    const today = queryDb("SELECT model, SUM(inputTokens) as input, SUM(outputTokens) as output, SUM(cost) as cost FROM UsageLog WHERE date(createdAt) = date('now') GROUP BY model ORDER BY cost DESC")
    const lines = ['## Token Kosten\n']
    if (today.length > 0) {
      lines.push('**Vandaag:**')
      for (const r of today) lines.push(`  - ${r.model}: ${r.input || 0}→${r.output || 0} tokens ($${Number(r.cost || 0).toFixed(4)})`)
    } else { lines.push('**Vandaag:** geen gebruik geregistreerd') }
    return lines.join('\n')
  } catch (e) { return `Cost fout: ${e.message}` }
}
```

Reads `UsageLog` voor vandaag, grouped by model.

**Let op**: dit rapporteert **alleen de web chat usage** (die naar UsageLog schrijft). Admin chat zelf schrijft niets naar UsageLog. Dus `/cost` toont nooit de daemon's eigen kosten — alleen wat via de web gebeurt.

**`/usage`** — regel 476-484
Alle-tijden usage statistieken per model. Zelfde concern over daemon-usage niet getrackt.

**`/doctor`** — implementatie onbekend, waarschijnlijk stub of roept `/api/cocreatie/health` aan

### Agents + tasks (2+)

**`/agents`** — regel 485-493
```javascript
case 'agents': {
  try {
    const agents = queryDb("SELECT id, name, role, status, task FROM Agent ORDER BY name")
    if (agents.length === 0) return 'Geen agents geconfigureerd. Ga naar /agents in het dashboard.'
    const lines = ['## Agents\n']
    for (const a of agents) {
      const task = a.task ? ` — _${a.task.slice(0, 80)}_` : ''
      lines.push(`**${a.name}** (${a.role}) — ${a.status || 'IDLE'}${task}`)
    }
    return lines.join('\n')
  } catch (e) { return `Agents fout: ${e.message}` }
}
```

**`/tasks`** — regel 494-506
```javascript
case 'tasks': {
  try {
    const filter = args.trim()
    const sql = filter
      ? `SELECT kt.title, kt.status, kt.priority, kc.name as column_name FROM KanbanTask kt JOIN KanbanColumn kc ON kt.columnId = kc.id WHERE kt.title LIKE '%${filter.replace(/'/g, "''")}%' ORDER BY kt.createdAt DESC LIMIT 20`
      : "SELECT kt.title, kt.status, kt.priority, kc.name as column_name FROM KanbanTask kt JOIN KanbanColumn kc ON kt.columnId = kc.id ORDER BY kt.createdAt DESC LIMIT 20"
    // ... etc
  }
}
```

**SQL injection concern**: `filter.replace(/'/g, "''")` escape alleen single quotes. Geen `\` escape, geen other metacharacters. Voor een admin chat scenario is dit acceptabel (trust de admin), maar niet robuust.

### Stubs (passthrough to AI) (7+)

**`/plan`** — regel ?
**`/review`** — regel ?
**`/memory`** — regel ?
**`/skills`** — regel ?
**`/model`** — regel ?
**`/config`** — regel ?
**`/permissions`** — regel ?
**`/mcp`** — regel ?
**`/plugin`** — regel ?
**`/init`** — regel ?
**`/onboarding`** — regel ?

Deze returnen `null` → pass-through naar de AI. De AI ziet gewoon "user typte /onboarding" en reageert als ze de command begreep. Maar **de daemon doet niks**.

**Gevolg**: admin typt `/onboarding` verwachtend dat de daemon een onboarding flow start. In plaats daarvan krijg je de AI's interpretatie ("Wat wil je onboarding? Wie? Waarvoor?"). Verwarrend.

### Git commands (3)

**`/commit`** — regel ?
**`/diff`** — regel ?
**`/branch`** — regel ?

Vermoedelijk delegaten naar `bash git ...` via de tool. Niet geverifieerd in deze sessie.

## Frontend command registry duplicatie

`app/src/components/chat/cocreatie-chat.tsx:10-39` heeft een **lokale kopie** van de command lijst:

```typescript
const SLASH_COMMANDS = [
  { name: 'help',        description: 'Toon alle beschikbare commands',          category: 'core' },
  { name: 'status',      description: 'Platform status (agents, taken, server)', category: 'monitor' },
  { name: 'stats',       description: 'Dashboard statistieken in chat',          category: 'monitor' },
  { name: 'cost',        description: 'Token kosten per model/dag',              category: 'monitor' },
  { name: 'usage',       description: 'Gebruik statistieken',                    category: 'monitor' },
  { name: 'doctor',      description: 'Health check van hele platform',          category: 'monitor' },
  { name: 'agents',      description: 'Lijst agents + status',                   category: 'agent' },
  { name: 'tasks',       description: 'Lijst taken per agent/project',           category: 'agent' },
  { name: 'plan',        description: 'Laat de AI een plan maken',               category: 'agent' },
  { name: 'review',      description: 'Code review op recente wijzigingen',      category: 'agent' },
  { name: 'memory',      description: 'Agent geheugen bekijken',                 category: 'agent' },
  { name: 'skills',      description: 'Lijst beschikbare skills',                category: 'agent' },
  { name: 'session',     description: 'Sessie info (tokens, duur, model)',       category: 'session' },
  { name: 'clear',       description: 'Wis de conversatie',                      category: 'session' },
  { name: 'compact',     description: 'Comprimeer conversatie (bespaar tokens)', category: 'session' },
  { name: 'export',      description: 'Exporteer chat als JSON',                 category: 'session' },
  { name: 'resume',      description: 'Hervat vorige sessie',                    category: 'session' },
  { name: 'commit',      description: 'Git commit met message',                  category: 'git' },
  { name: 'diff',        description: 'Toon git diff',                           category: 'git' },
  { name: 'branch',      description: 'Wissel of maak git branch',              category: 'git' },
  { name: 'model',       description: 'Wissel AI model',                        category: 'config' },
  { name: 'config',      description: 'Platform configuratie',                   category: 'config' },
  { name: 'permissions', description: 'Toon tool permissions',                   category: 'security' },
  { name: 'mcp',         description: 'Beheer MCP servers',                      category: 'mcp' },
  { name: 'plugin',      description: 'Beheer plugins',                         category: 'plugin' },
  { name: 'init',        description: 'Project initialisatie',                   category: 'setup' },
  { name: 'onboarding',  description: 'Start onboarding wizard',                 category: 'setup' },
  { name: 'version',     description: 'COCREATORS versie informatie',               category: 'info' },
] as const
```

Dit is **28 commands** in de frontend. De daemon backend implementeert er wellicht minder (of sommige als stubs). **De lijst is dus niet 1:1 in sync**.

**Doel van de lokale kopie**: frontend autocomplete. Wanneer user `/` typt verschijnt er een dropdown met alle commands. Dit moet snel zijn zonder naar de daemon te hoeven.

**Alternatief**: de daemon heeft een `/api/cocreatie/commands` HTTP endpoint (server.js:797) die de backend command registry exposed. De frontend zou dit kunnen fetchen en cachen. Niet gedaan — verdubbelde lijst.

## Categorization

Uit de frontend registry:

| Category | Commands |
|---|---|
| `core` | help |
| `monitor` | status, stats, cost, usage, doctor |
| `agent` | agents, tasks, plan, review, memory, skills |
| `session` | session, clear, compact, export, resume |
| `git` | commit, diff, branch |
| `config` | model, config |
| `security` | permissions |
| `mcp` | mcp |
| `plugin` | plugin |
| `setup` | init, onboarding |
| `info` | version |

**28 commands verdeeld over 11 categorieën.**

## Wat werkt echt

Op basis van de code die ik wel heb gelezen + patronen:

**Functioneel** (DB queries + string output):
- `/help` ✅
- `/version` ✅ (static string)
- `/clear` ✅ (sentinel)
- `/status` ✅
- `/stats` ✅
- `/cost` ✅
- `/usage` ✅
- `/agents` ✅
- `/tasks` ✅ (met filter arg)

**Stubs / pass-through naar AI**:
- `/plan` — AI genereert plan text
- `/review` — AI bekijkt recent changes
- `/memory` — AI reflecteert op memory
- `/skills` — AI lijst skills
- `/session` — AI zegt iets over de sessie
- `/compact` — AI suggereert compactering
- `/export` — AI biedt export
- `/resume` — AI hervat context
- `/model` — AI praat over modellen (zou model wisselen moeten doen)
- `/config` — AI praat over config
- `/permissions` — AI praat over permissions
- `/mcp` — AI praat over MCP
- `/plugin` — AI praat over plugins
- `/init` — AI praat over init
- `/onboarding` — AI praat over onboarding
- `/doctor` — onbekend, mogelijk stub

**Git commands** — waarschijnlijk delegeren naar `bash git` tool calls:
- `/commit`
- `/diff`
- `/branch`

## De gap tussen belofte en implementatie

De frontend toont 28 commands in de autocomplete. De backend implementeert misschien 10 functioneel. De rest is stub of pass-through.

**User expectation**: `/model openai/gpt-4o` zou de model wisselen.
**Reality**: command wordt als text naar AI gestuurd. AI reageert "Begrepen, ik wissel naar gpt-4o" maar doet niks.

Dit is **misleidend gedrag** — de commands zijn beloofd in de UI maar niet geïmplementeerd in de backend.

## COMMAND_REGISTRY Map in server.js

Er lijkt ook een `COMMAND_REGISTRY` Map te bestaan in server.js die gebruikt wordt voor `/help` en `/api/cocreatie/commands` output. Deze Map is de backend ground truth, maar ik heb de exacte initialisatie niet gezien in deze sessie. Waarschijnlijk near-identical aan de frontend kopie maar lastige sync.

## File:line reference

| Item | File:line |
|---|---|
| `parseSlashCommand` | `server.js:406-413` |
| `executeSlashCommand` switch | `server.js:415-574` |
| `/help` | `server.js:418-431` |
| `/version` | `server.js:432-433` |
| `/clear` | `server.js:434-435` |
| `/status` | `server.js:436-449` |
| `/stats` | `server.js:450-464` |
| `/cost` | `server.js:465-475` |
| `/usage` | `server.js:476-484` |
| `/agents` | `server.js:485-493` |
| `/tasks` | `server.js:494-506` |
| Stubs (rest van cases) | `server.js:507-573` (geen individuele regels bekend) |
| Slash command check in message handler | `server.js:586-596` |
| Frontend SLASH_COMMANDS array | `cocreatie-chat.tsx:10-39` |
| `/api/cocreatie/commands` HTTP | `server.js:797` |

## Roadmap observatie

Als de daemon wordt geconsolideerd (zie `../11-vision/`), zouden deze slash commands:
1. In de Next.js API route moeten leven
2. Echte DB queries moeten draaien via Prisma
3. Echte actions moeten doen (`/model` → update ChatSession.model, `/onboarding` → redirect naar /setup)
4. Frontend en backend registry moeten synced zijn via één bron van waarheid
