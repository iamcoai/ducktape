/**
 * Command Registry — ported from claw-code-main/src/commands.py + execution_registry.py
 *
 * Pattern: MirroredCommand dataclass → TypeScript interface
 * Source:  claw-code-main/src/reference_data/commands_snapshot.json → 141 command names
 *          claw-code-main/src/execution_registry.py → ExecutionRegistry pattern
 *          claw-code-main/src/commands.py → CommandExecution, get_command, find_commands
 */

// ─── Types (from execution_registry.py MirroredCommand dataclass) ─────────────

export interface CommandDefinition {
  name: string
  sourceHint: string
  description: string
  category: CommandCategory
  handler: (args: string, ctx: CommandContext) => CommandResult | Promise<CommandResult>
  adminOnly?: boolean
}

export interface CommandContext {
  queryDb: (sql: string) => unknown[]
  projectRoot: string
  daemonPort: number
}

export interface CommandResult {
  handled: boolean
  message: string
  data?: unknown
}

export interface CommandExecution {
  name: string
  sourceHint: string
  args: string
  handled: boolean
  message: string
}

export type CommandCategory =
  | 'core'
  | 'monitor'
  | 'agent'
  | 'session'
  | 'git'
  | 'security'
  | 'mcp'
  | 'plugin'
  | 'config'
  | 'setup'
  | 'info'

// ─── Command Implementations ────────────────────────────────────────────────

function makeResult(message: string, data?: unknown): CommandResult {
  return { handled: true, message, data }
}

// core
const helpCommand: CommandDefinition = {
  name: 'help',
  sourceHint: 'commands/help/help.tsx',
  description: 'Toon alle beschikbare commands',
  category: 'core',
  handler: () => {
    const grouped = new Map<CommandCategory, CommandDefinition[]>()
    for (const cmd of COMMANDS) {
      if (!grouped.has(cmd.category)) grouped.set(cmd.category, [])
      grouped.get(cmd.category)!.push(cmd)
    }
    const lines: string[] = ['## Beschikbare Commands\n']
    for (const [cat, cmds] of grouped) {
      lines.push(`**${cat.toUpperCase()}**`)
      for (const c of cmds) lines.push(`  /${c.name} — ${c.description}`)
      lines.push('')
    }
    return makeResult(lines.join('\n'))
  },
}

const clearCommand: CommandDefinition = {
  name: 'clear',
  sourceHint: 'commands/clear/clear.ts',
  description: 'Wis de conversatie',
  category: 'session',
  handler: () => makeResult('__CLEAR_CONVERSATION__'),
}

const versionCommand: CommandDefinition = {
  name: 'version',
  sourceHint: 'commands/version.ts',
  description: 'COCREATORS versie informatie',
  category: 'info',
  handler: () => {
    return makeResult(
      '**COCREATORS Platform**\n' +
      '- Version: 1.0.0\n' +
      '- CLI Engine: Claude Code v2.1.87\n' +
      '- Daemon: Admin Chat (pi-ai)\n' +
      '- Framework: Next.js 15 + Prisma'
    )
  },
}

const exitCommand: CommandDefinition = {
  name: 'exit',
  sourceHint: 'commands/exit/exit.tsx',
  description: 'Sluit de Admin Chat',
  category: 'session',
  handler: () => makeResult('__EXIT__'),
}

// monitor
const statusCommand: CommandDefinition = {
  name: 'status',
  sourceHint: 'commands/status.ts',
  description: 'Platform status (agents, taken, server)',
  category: 'monitor',
  handler: (_args, ctx) => {
    const agents = ctx.queryDb("SELECT name, status FROM Agent ORDER BY name LIMIT 20") as Array<{name:string, status:string}>
    const tasks = ctx.queryDb("SELECT status, COUNT(*) as count FROM KanbanTask GROUP BY status") as Array<{status:string, count:number}>
    const sessions = ctx.queryDb("SELECT COUNT(*) as count FROM ChatSession WHERE archivedAt IS NULL") as Array<{count:number}>

    const lines = ['## Platform Status\n']
    lines.push(`**Daemon:** Port ${ctx.daemonPort} ✓`)
    lines.push(`**Web:** http://localhost:3000`)
    lines.push('')

    if (agents.length > 0) {
      lines.push('**Agents:**')
      for (const a of agents) lines.push(`  - ${a.name}: ${a.status || 'IDLE'}`)
    } else {
      lines.push('**Agents:** geen geconfigureerd')
    }

    if (tasks.length > 0) {
      lines.push('\n**Taken:**')
      for (const t of tasks) lines.push(`  - ${t.status}: ${t.count}`)
    }

    if (sessions.length > 0) {
      lines.push(`\n**Chat sessies:** ${sessions[0].count} actief`)
    }

    return makeResult(lines.join('\n'))
  },
}

const costCommand: CommandDefinition = {
  name: 'cost',
  sourceHint: 'commands/cost/cost.ts',
  description: 'Token kosten per model/dag',
  category: 'monitor',
  handler: (_args, ctx) => {
    const today = ctx.queryDb(
      "SELECT model, SUM(inputTokens) as input, SUM(outputTokens) as output, SUM(cost) as cost FROM UsageLog WHERE date(createdAt) = date('now') GROUP BY model ORDER BY cost DESC"
    ) as Array<{model:string, input:number, output:number, cost:number}>

    const week = ctx.queryDb(
      "SELECT SUM(cost) as total FROM UsageLog WHERE createdAt >= datetime('now', '-7 days')"
    ) as Array<{total:number}>

    const lines = ['## Token Kosten\n']

    if (today.length > 0) {
      lines.push('**Vandaag:**')
      for (const r of today) {
        const cost = Number(r.cost || 0).toFixed(4)
        lines.push(`  - ${r.model}: ${r.input}→${r.output} tokens ($${cost})`)
      }
    } else {
      lines.push('**Vandaag:** geen gebruik geregistreerd')
    }

    if (week.length > 0 && week[0].total) {
      lines.push(`\n**Afgelopen 7 dagen:** $${Number(week[0].total).toFixed(4)}`)
    }

    return makeResult(lines.join('\n'))
  },
}

const usageCommand: CommandDefinition = {
  name: 'usage',
  sourceHint: 'commands/extra-usage/extra-usage.tsx',
  description: 'Gebruik statistieken',
  category: 'monitor',
  handler: (_args, ctx) => {
    const stats = ctx.queryDb(
      "SELECT model, COUNT(*) as calls, SUM(inputTokens + outputTokens) as tokens FROM UsageLog GROUP BY model ORDER BY tokens DESC LIMIT 10"
    ) as Array<{model:string, calls:number, tokens:number}>

    const lines = ['## Gebruik Statistieken\n']
    if (stats.length > 0) {
      lines.push('| Model | Calls | Tokens |')
      lines.push('|-------|-------|--------|')
      for (const r of stats) {
        lines.push(`| ${r.model} | ${r.calls} | ${Number(r.tokens).toLocaleString()} |`)
      }
    } else {
      lines.push('Nog geen gebruik geregistreerd.')
    }

    return makeResult(lines.join('\n'))
  },
}

const statsCommand: CommandDefinition = {
  name: 'stats',
  sourceHint: 'commands/stats.ts',
  description: 'Dashboard statistieken in chat',
  category: 'monitor',
  handler: (_args, ctx) => {
    const counts = ctx.queryDb(
      "SELECT 'agents' as type, COUNT(*) as n FROM Agent UNION ALL " +
      "SELECT 'tasks', COUNT(*) FROM KanbanTask UNION ALL " +
      "SELECT 'projects', COUNT(*) FROM Project UNION ALL " +
      "SELECT 'knowledge', COUNT(*) FROM KnowledgeFile WHERE type = 'file' UNION ALL " +
      "SELECT 'users', COUNT(*) FROM User UNION ALL " +
      "SELECT 'chats', COUNT(*) FROM ChatSession WHERE archivedAt IS NULL"
    ) as Array<{type:string, n:number}>

    const lines = ['## Dashboard Stats\n']
    for (const r of counts) {
      lines.push(`**${r.type.charAt(0).toUpperCase() + r.type.slice(1)}:** ${r.n}`)
    }
    return makeResult(lines.join('\n'))
  },
}

const doctorCommand: CommandDefinition = {
  name: 'doctor',
  sourceHint: 'commands/doctor/doctor.tsx',
  description: 'Health check van hele platform',
  category: 'monitor',
  handler: (_args, ctx) => {
    const checks: Array<{name: string, ok: boolean, detail: string}> = []

    // DB check
    try {
      const r = ctx.queryDb("SELECT COUNT(*) as n FROM User") as Array<{n:number}>
      checks.push({ name: 'Database', ok: true, detail: `${r[0]?.n || 0} gebruikers` })
    } catch {
      checks.push({ name: 'Database', ok: false, detail: 'Niet bereikbaar' })
    }

    // Check knowledge
    try {
      const r = ctx.queryDb("SELECT COUNT(*) as n FROM KnowledgeFile WHERE type = 'file'") as Array<{n:number}>
      checks.push({ name: 'Knowledge Base', ok: true, detail: `${r[0]?.n || 0} documenten` })
    } catch {
      checks.push({ name: 'Knowledge Base', ok: false, detail: 'Fout' })
    }

    // Daemon port
    checks.push({ name: `Daemon (port ${ctx.daemonPort})`, ok: true, detail: 'Online' })

    const lines = ['## Platform Health Check\n']
    for (const c of checks) {
      lines.push(`${c.ok ? '✓' : '✗'} **${c.name}**: ${c.detail}`)
    }
    const allOk = checks.every(c => c.ok)
    lines.push(`\n**Resultaat:** ${allOk ? 'Alles OK' : 'Problemen gevonden'}`)

    return makeResult(lines.join('\n'))
  },
}

// agent
const agentsCommand: CommandDefinition = {
  name: 'agents',
  sourceHint: 'commands/agents/agents.tsx',
  description: 'Lijst agents + status',
  category: 'agent',
  handler: (_args, ctx) => {
    const agents = ctx.queryDb(
      "SELECT id, name, role, status, task FROM Agent ORDER BY name"
    ) as Array<{id:string, name:string, role:string, status:string, task:string}>

    if (agents.length === 0) return makeResult('Geen agents geconfigureerd. Ga naar /agents in het dashboard.')

    const lines = ['## Agents\n']
    for (const a of agents) {
      const task = a.task ? ` — _${a.task.slice(0, 80)}_` : ''
      lines.push(`**${a.name}** (${a.role}) — ${a.status || 'IDLE'}${task}`)
    }
    return makeResult(lines.join('\n'), agents)
  },
}

const tasksCommand: CommandDefinition = {
  name: 'tasks',
  sourceHint: 'commands/tasks.ts',
  description: 'Lijst taken per agent/project',
  category: 'agent',
  handler: (args, ctx) => {
    const filter = args.trim().replace(/[^a-zA-Z0-9\s\-_àáâãäåèéêëìíîïòóôõöùúûüñçÀÁÂÃÄÅÈÉÊËÌÍÎÏÒÓÔÕÖÙÚÛÜÑÇ]/g, '')
    const sql = filter
      ? `SELECT kt.title, kt.status, kt.priority, kc.name as column_name FROM KanbanTask kt JOIN KanbanColumn kc ON kt.columnId = kc.id WHERE kt.title LIKE '%${filter}%' ORDER BY kt.createdAt DESC LIMIT 20`
      : "SELECT kt.title, kt.status, kt.priority, kc.name as column_name FROM KanbanTask kt JOIN KanbanColumn kc ON kt.columnId = kc.id ORDER BY kt.createdAt DESC LIMIT 20"

    const tasks = ctx.queryDb(sql) as Array<{title:string, status:string, priority:string, column_name:string}>

    if (tasks.length === 0) return makeResult('Geen taken gevonden.')

    const lines = [filter ? `## Taken: "${filter}"\n` : '## Recente Taken\n']
    for (const t of tasks) {
      lines.push(`- **${t.title}** — ${t.status} | ${t.priority} | ${t.column_name}`)
    }
    return makeResult(lines.join('\n'), tasks)
  },
}

const memoryCommand: CommandDefinition = {
  name: 'memory',
  sourceHint: 'commands/memory/memory.tsx',
  description: 'Agent geheugen bekijken',
  category: 'agent',
  handler: (_args, _ctx) => {
    return makeResult(
      '## Agent Geheugen\n\n' +
      'Agent memory is opgeslagen in de CLAUDE.md bestanden per project directory.\n\n' +
      '**Locaties:**\n' +
      `- \`${_ctx.projectRoot}/cocreatie-cli/CLAUDE.md\` — Admin daemon context\n` +
      '- `.claude/` directory — Session-specifieke herinneringen\n\n' +
      'Gebruik de Admin Chat om geheugen te lezen/bijwerken via de readFile en writeFile tools.'
    )
  },
}

const skillsCommand: CommandDefinition = {
  name: 'skills',
  sourceHint: 'commands/skills.ts',
  description: 'Lijst beschikbare skills',
  category: 'agent',
  handler: () => {
    const lines = ['## Beschikbare Skills\n']
    lines.push('**Admin Chat Skills:**')
    lines.push('  - cocreators-development-workflow — 4-stappen methode')
    lines.push('  - cocreators-chat-architecture — Dual chat systeem')
    lines.push('  - cocreators-self-testing — Self-test procedures')
    lines.push('  - gstack-qa, gstack-browse, gstack-review, gstack-ship')
    lines.push('\nSkills staan in `.claude/skills/` en worden geladen door de CLI.')
    return makeResult(lines.join('\n'))
  },
}

// session
const sessionCommand: CommandDefinition = {
  name: 'session',
  sourceHint: 'commands/session.ts',
  description: 'Sessie info (tokens, duur, model)',
  category: 'session',
  handler: (_args, ctx) => {
    const latest = ctx.queryDb(
      "SELECT model, SUM(inputTokens) as input, SUM(outputTokens) as output FROM UsageLog WHERE date(createdAt) = date('now') GROUP BY model"
    ) as Array<{model:string, input:number, output:number}>

    const lines = ['## Sessie Info\n']
    lines.push(`**Daemon:** port ${ctx.daemonPort}`)
    if (latest.length > 0) {
      for (const r of latest) {
        lines.push(`**Model:** ${r.model}`)
        lines.push(`**Tokens vandaag:** ${Number(r.input).toLocaleString()} in + ${Number(r.output).toLocaleString()} out`)
      }
    }
    return makeResult(lines.join('\n'))
  },
}

const exportCommand: CommandDefinition = {
  name: 'export',
  sourceHint: 'commands/export/export.tsx',
  description: 'Exporteer chat als JSON',
  category: 'session',
  handler: () => makeResult('Gebruik de export knop in de chat sidebar om gesprekken te exporteren als JSON.'),
}

const resumeCommand: CommandDefinition = {
  name: 'resume',
  sourceHint: 'commands/resume.ts',
  description: 'Hervat vorige sessie',
  category: 'session',
  handler: (_args, ctx) => {
    const sessions = ctx.queryDb(
      "SELECT id, title, updatedAt FROM ChatSession WHERE archivedAt IS NULL ORDER BY updatedAt DESC LIMIT 5"
    ) as Array<{id:string, title:string, updatedAt:string}>

    if (sessions.length === 0) return makeResult('Geen vorige sessies gevonden.')

    const lines = ['## Recente Sessies\n']
    for (const s of sessions) {
      const date = new Date(s.updatedAt).toLocaleDateString('nl-NL')
      lines.push(`- **${s.title || 'Naamloos'}** (${date}) — ID: \`${s.id}\``)
    }
    lines.push('\nKlik op een sessie in de sidebar om verder te gaan.')
    return makeResult(lines.join('\n'))
  },
}

const compactCommand: CommandDefinition = {
  name: 'compact',
  sourceHint: 'commands/compact/compact.ts',
  description: 'Comprimeer conversatie (bespaar tokens)',
  category: 'session',
  handler: () => makeResult(
    'Session compaction is beschikbaar via de CLI: `cocreatie /compact`\n\n' +
    'Dit maakt automatisch een samenvatting van lange gesprekken om tokens te besparen.'
  ),
}

// git
const commitCommand: CommandDefinition = {
  name: 'commit',
  sourceHint: 'commands/commit.ts',
  description: 'Git commit met message',
  category: 'git',
  handler: (args) => {
    if (!args.trim()) return makeResult('Gebruik: /commit <message>\n\nVoorbeeld: `/commit fix: login bug opgelost`')
    return makeResult(`__GIT_COMMIT__:${args.trim()}`)
  },
}

const diffCommand: CommandDefinition = {
  name: 'diff',
  sourceHint: 'commands/diff/diff.tsx',
  description: 'Toon git diff',
  category: 'git',
  handler: () => makeResult('__GIT_DIFF__'),
}

const branchCommand: CommandDefinition = {
  name: 'branch',
  sourceHint: 'commands/branch/branch.ts',
  description: 'Wissel of maak git branch',
  category: 'git',
  handler: (args) => {
    if (!args.trim()) return makeResult('__GIT_BRANCH_LIST__')
    return makeResult(`__GIT_BRANCH_SWITCH__:${args.trim()}`)
  },
}

// config
const modelCommand: CommandDefinition = {
  name: 'model',
  sourceHint: 'commands/model/model.tsx',
  description: 'Wissel AI model',
  category: 'config',
  handler: (_args, ctx) => {
    const conn = ctx.queryDb(
      "SELECT provider, model FROM ProviderConnection WHERE isActive = 1 LIMIT 1"
    ) as Array<{provider:string, model:string}>

    const lines = ['## AI Model\n']
    if (conn.length > 0) {
      lines.push(`**Actief:** ${conn[0].provider}`)
      lines.push('\nWissel provider via het Admin dashboard → AI Provider.')
    } else {
      lines.push('Geen provider geconfigureerd. Ga naar /admin voor setup.')
    }
    return makeResult(lines.join('\n'))
  },
}

const configCommand: CommandDefinition = {
  name: 'config',
  sourceHint: 'commands/config/config.tsx',
  description: 'Platform configuratie',
  category: 'config',
  handler: (_args, ctx) => {
    const settings = ctx.queryDb("SELECT key, value FROM AppSettings LIMIT 20") as Array<{key:string, value:string}>
    const brand = ctx.queryDb("SELECT companyName, primaryColor FROM BrandConfig LIMIT 1") as Array<{companyName:string, primaryColor:string}>

    const lines = ['## Platform Configuratie\n']
    if (brand.length > 0) {
      lines.push(`**Bedrijf:** ${brand[0].companyName || 'Niet ingesteld'}`)
      if (brand[0].primaryColor) lines.push(`**Kleur:** ${brand[0].primaryColor}`)
    }
    if (settings.length > 0) {
      lines.push('\n**Instellingen:**')
      for (const s of settings) lines.push(`  - ${s.key}: ${s.value}`)
    }
    lines.push('\nWijzig configuratie via het Admin dashboard → Instellingen.')
    return makeResult(lines.join('\n'))
  },
}

// security
const permissionsCommand: CommandDefinition = {
  name: 'permissions',
  sourceHint: 'commands/permissions.ts',
  description: 'Toon/wijzig tool permissions',
  category: 'security',
  handler: () => makeResult(
    '## Tool Permissions\n\n' +
    'Huidige tools hebben volledige toegang:\n' +
    '- readFile, writeFile, editFile — bestandssysteem\n' +
    '- bash — terminal commando\'s\n' +
    '- glob, grep, listFiles — zoeken\n' +
    '- dbQuery — database queries\n\n' +
    'Permission policies worden geconfigureerd via `.claude/settings.json`.'
  ),
}

// mcp
const mcpCommand: CommandDefinition = {
  name: 'mcp',
  sourceHint: 'commands/mcp/mcp.tsx',
  description: 'Toon MCP servers en hun tools',
  category: 'mcp',
  handler: (_args, ctx) => {
    const servers = ctx.queryDb(
      "SELECT id, name, transport, command, url, isEnabled FROM McpServer ORDER BY name"
    ) as Array<{id: string, name: string, transport: string, command: string, url: string, isEnabled: number}>

    const lines = ['## MCP Servers (Model Context Protocol)\n']

    if (servers.length === 0) {
      lines.push('Geen MCP servers geconfigureerd.')
      lines.push('\nVoeg servers toe via het Admin dashboard → Externe Koppelingen.')
      lines.push('\n**Wat is MCP?** Via MCP koppel je externe tools zoals browser automatisering,')
      lines.push('database tools, of aangepaste API integraties aan de AI assistent.')
    } else {
      lines.push(`**${servers.length} server(s) geconfigureerd:**\n`)
      for (const s of servers) {
        const status = s.isEnabled ? '✓ actief' : '✗ uitgeschakeld'
        const endpoint = s.transport === 'stdio'
          ? `stdio: \`${s.command}\``
          : `${s.transport}: \`${s.url}\``
        lines.push(`**${s.name}** — ${status}`)
        lines.push(`  ${endpoint}`)
      }
      lines.push('\nBeheer servers via het Admin dashboard → Externe Koppelingen.')
    }

    return makeResult(lines.join('\n'), servers)
  },
}

// plugin
const pluginCommand: CommandDefinition = {
  name: 'plugin',
  sourceHint: 'commands/plugin.ts',
  description: 'Lijst geïnstalleerde plugins',
  category: 'plugin',
  handler: (_args, ctx) => {
    const plugins = ctx.queryDb(
      "SELECT name, version, description, kind, enabled FROM Plugin ORDER BY name"
    ) as Array<{ name: string; version: string; description: string; kind: string; enabled: number }>

    const lines = ['## Plugin Systeem\n']

    if (plugins.length === 0) {
      lines.push('Geen plugins geïnstalleerd.')
      lines.push('\nVoeg plugins toe via het Admin dashboard → Uitbreidingen.')
      lines.push('\n**Wat zijn plugins?** Plugins voegen extra tools, commands en')
      lines.push('hook-scripts toe aan de AI assistent (PreToolUse / PostToolUse).')
    } else {
      lines.push(`**${plugins.length} plugin(s) geïnstalleerd:**\n`)
      for (const p of plugins) {
        const status = p.enabled ? '✓ actief' : '✗ uitgeschakeld'
        lines.push(`**${p.name}** v${p.version} — ${status}`)
        lines.push(`  ${p.description} _(${p.kind})_`)
      }
      lines.push('\nBeheer plugins via het Admin dashboard → Uitbreidingen.')
    }

    return makeResult(lines.join('\n'), plugins)
  },
}

const pluginListCommand: CommandDefinition = {
  name: 'plugins',
  sourceHint: 'commands/plugin.ts',
  description: 'Lijst alle plugins (alias voor /plugin)',
  category: 'plugin',
  handler: (args, ctx) => pluginCommand.handler(args, ctx),
}

// setup
const initCommand: CommandDefinition = {
  name: 'init',
  sourceHint: 'commands/init.ts',
  description: 'Project initialisatie',
  category: 'setup',
  handler: () => makeResult(
    'Gebruik `cocreatie /installeer` voor volledige platform setup.\n\n' +
    'Of ga naar http://localhost:3000/setup voor de onboarding wizard.'
  ),
}

const onboardingCommand: CommandDefinition = {
  name: 'onboarding',
  sourceHint: 'commands/onboarding/index.js',
  description: 'Start onboarding wizard',
  category: 'setup',
  handler: () => makeResult('Open de onboarding wizard via: http://localhost:3000/setup'),
}

// ─── Command Catalog (first 30 — PRD-16 tabel) ──────────────────────────────

export const COMMANDS: CommandDefinition[] = [
  // core
  helpCommand,
  clearCommand,
  exitCommand,
  versionCommand,
  // monitor
  statusCommand,
  costCommand,
  usageCommand,
  statsCommand,
  doctorCommand,
  // agent
  agentsCommand,
  tasksCommand,
  memoryCommand,
  skillsCommand,
  // session
  sessionCommand,
  exportCommand,
  resumeCommand,
  compactCommand,
  // git
  commitCommand,
  diffCommand,
  branchCommand,
  // config
  modelCommand,
  configCommand,
  // security
  permissionsCommand,
  // mcp
  mcpCommand,
  // plugin
  pluginCommand,
  pluginListCommand,
  // setup
  initCommand,
  onboardingCommand,
]

// ─── ExecutionRegistry (from execution_registry.py) ─────────────────────────

export class CommandRegistry {
  private readonly index: Map<string, CommandDefinition>

  constructor(commands: CommandDefinition[]) {
    this.index = new Map()
    for (const cmd of commands) {
      this.index.set(cmd.name.toLowerCase(), cmd)
    }
  }

  command(name: string): CommandDefinition | undefined {
    return this.index.get(name.toLowerCase())
  }

  commandNames(): string[] {
    return Array.from(this.index.keys())
  }

  findCommands(query: string, limit = 20): CommandDefinition[] {
    const needle = query.toLowerCase()
    return Array.from(this.index.values())
      .filter(c => c.name.toLowerCase().includes(needle) || c.description.toLowerCase().includes(needle))
      .slice(0, limit)
  }

  /** Parse slash command from message. Returns null if message is not a slash command. */
  parse(message: string): { name: string; args: string } | null {
    const trimmed = message.trim()
    if (!trimmed.startsWith('/')) return null
    const [rawName, ...rest] = trimmed.slice(1).split(' ')
    if (!rawName) return null
    return { name: rawName.toLowerCase(), args: rest.join(' ') }
  }

  /** Execute a slash command. Returns null if not a slash command. */
  async execute(message: string, ctx: CommandContext): Promise<CommandExecution | null> {
    const parsed = this.parse(message)
    if (!parsed) return null

    const cmd = this.command(parsed.name)
    if (!cmd) {
      return {
        name: parsed.name,
        sourceHint: '',
        args: parsed.args,
        handled: false,
        message: `Onbekend command: /${parsed.name}\n\nTik /help voor alle commands.`,
      }
    }

    const result = await cmd.handler(parsed.args, ctx)
    return {
      name: cmd.name,
      sourceHint: cmd.sourceHint,
      args: parsed.args,
      handled: result.handled,
      message: result.message,
    }
  }
}

// ─── Singleton ───────────────────────────────────────────────────────────────

export const commandRegistry = new CommandRegistry(COMMANDS)
