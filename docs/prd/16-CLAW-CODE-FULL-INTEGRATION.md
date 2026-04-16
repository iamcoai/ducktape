# PRD 16 — Claw-Code Volledige Integratie

## Status: Planning

## Doel

De volledige command/tool/plugin/MCP architectuur uit claw-code integreren in COCREATORS zodat:
1. De Admin Chat daemon (CoCreatie CLI) een volledig besturingssysteem wordt met 141+ commands
2. Paperclip agents dezelfde tools en commands kunnen gebruiken
3. MKB klanten via een plugin marketplace zelf uitbreidingen kunnen installeren
4. Externe tools via MCP standaard gekoppeld kunnen worden
5. Alles in sync werkt: Admin Chat ↔ Paperclip agents ↔ Dashboard UI

## Reference

- `claw-code-main/` — Volledige architectuur referentie
- `claw-code-main/src/reference_data/commands_snapshot.json` — 141 commands
- `claw-code-main/src/reference_data/tools_snapshot.json` — 184 tools
- `claw-code-main/rust/crates/plugins/src/` — Plugin systeem
- `claw-code-main/rust/crates/runtime/src/mcp*.rs` — MCP protocol
- `claw-code-main/rust/crates/runtime/src/hooks.rs` — Hook pipeline
- `claw-code-main/rust/crates/runtime/src/compact.rs` — Session compaction

---

## HUIDIGE SITUATIE

### Wat we hebben (8 tools, 0 commands, 0 plugins)

```
CoCreatie CLI Daemon (server.js :18800)
├── 8 tools: readFile, writeFile, editFile, bash, glob, grep, listFiles, dbQuery
├── Streaming: pi-ai streamSimple() met tool loop (max 10)
├── Protocol: Socket.IO
└── Geen: commands, plugins, hooks, MCP, session compaction, agent memory
```

### Wat claw-code heeft (184 tools, 141 commands, plugin ecosystem)

```
Claw-Code Harness
├── 184 tools (agents, memory, subagents, verification, exploration)
├── 141 commands (/plan, /review, /agents, /cost, /mcp, /plugin, /skills, etc.)
├── Plugin systeem (manifest, marketplace, install, hooks, permissions)
├── MCP protocol (stdio, remote, SDK, proxy transports)
├── Hook pipeline (PreToolUse, PostToolUse — filter/mutate/block)
├── Session compaction (token budget, auto-summarize)
├── Agent memory (persistent across sessions)
├── Cost tracking per tool call
└── Permission policies (per-tool allow/deny/ask)
```

---

## ARCHITECTUUR — Hoe het in COCREATORS past

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        COCREATORS PLATFORM                                      │
│                                                                              │
│  LAAG 1: FRONTEND (Next.js :3000)                                           │
│  ┌─────────────────────────────────────────────────────────────────────────┐│
│  │ Dashboard │ Chat │ Projects │ Knowledge │ Agents │ Admin │ Plugins    ││
│  │                                                              (NIEUW)   ││
│  └─────────┬───────────────────────────────────────────────────────────────┘│
│            │                                                                │
│  LAAG 2: COMMAND & TOOL ENGINE (NIEUW — van claw-code)                     │
│  ┌─────────▼───────────────────────────────────────────────────────────────┐│
│  │                                                                         ││
│  │  Command Registry (141 commands)                                        ││
│  │  ├── Agent: /agents, /plan, /review, /tasks, /skills                   ││
│  │  ├── Git: /commit, /branch, /diff, /commit-push-pr                     ││
│  │  ├── Plugin: /plugin, /install, /ManagePlugins                         ││
│  │  ├── Session: /compact, /resume, /export                               ││
│  │  ├── Monitor: /cost, /usage, /stats, /status, /doctor                  ││
│  │  ├── Security: /permissions, /security-review, /sandbox-toggle          ││
│  │  └── MCP: /mcp (server management)                                     ││
│  │                                                                         ││
│  │  Tool Registry (uitgebreid van 8 → 50+)                                ││
│  │  ├── File: readFile, writeFile, editFile, glob, grep, listFiles        ││
│  │  ├── System: bash, dbQuery                                              ││
│  │  ├── Agent: AgentTool, forkSubagent, runAgent, resumeAgent    (NIEUW)  ││
│  │  ├── Memory: agentMemory, agentMemorySnapshot                 (NIEUW)  ││
│  │  ├── Verify: verificationAgent                                (NIEUW)  ││
│  │  ├── Explore: exploreAgent                                    (NIEUW)  ││
│  │  ├── Plan: planAgent                                          (NIEUW)  ││
│  │  └── MCP: dynamisch via MCP protocol                          (NIEUW)  ││
│  │                                                                         ││
│  │  Hook Pipeline (NIEUW)                                                  ││
│  │  ├── PreToolUse → filter/mutate/block tool calls                       ││
│  │  ├── PostToolUse → log/cost-track/validate results                     ││
│  │  └── Custom hooks via plugins                                           ││
│  │                                                                         ││
│  │  Session Compaction (NIEUW)                                             ││
│  │  ├── Token budget per conversation                                      ││
│  │  ├── Auto-summarize oude berichten                                      ││
│  │  └── Houdt recente context intact                                       ││
│  │                                                                         ││
│  └─────────────────────────────────────────────────────────────────────────┘│
│            │                              │                                 │
│  LAAG 3: TWEE EXECUTIE PADEN                                               │
│  ┌─────────▼──────────────┐  ┌───────────▼─────────────────────────────┐  │
│  │ Admin Chat Daemon      │  │ Paperclip Agents                        │  │
│  │ (cocreatie-cli :18800) │  │ (heartbeat + goals + approvals)         │  │
│  │                        │  │                                          │  │
│  │ Admin typt command     │  │ Agent krijgt task via heartbeat          │  │
│  │ → Command Registry     │  │ → Dezelfde Tool Registry               │  │
│  │ → Tool execution       │  │ → Dezelfde Hook Pipeline               │  │
│  │ → Hook pipeline        │  │ → Dezelfde Session Compaction           │  │
│  │ → Streaming response   │  │ → Agent Memory (persistent)             │  │
│  │                        │  │ → Cost tracking per execution            │  │
│  │ Socket.IO ←→ Browser   │  │ → Kanban sync (auto task updates)       │  │
│  └────────────────────────┘  └──────────────────────────────────────────┘  │
│            │                              │                                 │
│  LAAG 4: PLUGIN ECOSYSTEM (NIEUW)                                          │
│  ┌─────────▼──────────────────────────────▼─────────────────────────────┐  │
│  │                                                                       │  │
│  │  Plugin Marketplace                                                   │  │
│  │  ├── Builtin plugins (meegeleverd)                                   │  │
│  │  ├── Bundled plugins (via COCREATORS updates)                           │  │
│  │  ├── External plugins (MKB installeert zelf)                         │  │
│  │  │                                                                    │  │
│  │  Plugin manifest: naam, versie, tools, hooks, permissions             │  │
│  │  Plugin lifecycle: install → validate → enable → update → uninstall   │  │
│  │  Plugin permissions: per-tool allow/deny/ask                          │  │
│  │  Plugin hooks: PreToolUse, PostToolUse (custom per plugin)            │  │
│  │                                                                       │  │
│  │  MCP Server Manager (NIEUW)                                          │  │
│  │  ├── Stdio transport (lokale MCP servers)                            │  │
│  │  ├── Remote transport (externe MCP servers)                          │  │
│  │  ├── Auto-discovery van tools uit MCP manifests                      │  │
│  │  ├── Resource listing + reading                                      │  │
│  │  └── OAuth support voor beveiligde MCP servers                       │  │
│  │                                                                       │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## FASERING

### Fase 1: Command & Tool Engine (KRITIEK — 1-2 weken)

**Doel**: Admin Chat daemon upgraden van 8 naar 50+ tools en command registry toevoegen.

#### 1.1 Command Registry (Backend Engineer + Integration Engineer)
- Maak `app/src/lib/command-registry.ts`:
  - `CommandDefinition`: naam, description, handler, permissions
  - `registerCommand()`, `executeCommand()`, `listCommands()`
  - Slash command parser: `/plan`, `/cost`, `/agents` etc.
- Prioriteit commands (eerste batch van 30):

| Command | Categorie | Wat het doet | Wie bouwt |
|---------|-----------|-------------|-----------|
| `/help` | Core | Toon alle beschikbare commands | Integration |
| `/status` | Monitor | Platform status (agents, tasks, db, server) | Integration |
| `/cost` | Monitor | Token kosten per model/agent/dag | Backend |
| `/usage` | Monitor | Usage statistieken | Backend |
| `/stats` | Monitor | Dashboard stats in chat | Backend |
| `/agents` | Agent | Lijst agents + status | Agent Eng |
| `/plan` | Agent | Laat agent een plan maken | Agent Eng |
| `/tasks` | Agent | Lijst taken per agent/project | Agent Eng |
| `/review` | Agent | Code review op recente changes | Agent Eng |
| `/skills` | Agent | Lijst beschikbare skills | Integration |
| `/compact` | Session | Comprimeer conversatie (bespaar tokens) | Backend |
| `/resume` | Session | Hervat vorige sessie | Integration |
| `/export` | Session | Exporteer chat als JSON | Integration |
| `/session` | Session | Sessie info (tokens, duur, model) | Integration |
| `/commit` | Git | Git commit met message | DevOps |
| `/branch` | Git | Wissel of maak branch | DevOps |
| `/diff` | Git | Toon git diff | DevOps |
| `/commit-push-pr` | Git | Commit + push + PR in één | DevOps |
| `/permissions` | Security | Toon/wijzig permissions | Backend |
| `/doctor` | Diagnostics | Health check van hele platform | QA |
| `/mcp` | MCP | Beheer MCP servers | Integration |
| `/plugin` | Plugin | Beheer plugins | Integration |
| `/install` | Plugin | Installeer plugin | Integration |
| `/memory` | Agent | Agent geheugen bekijken/beheren | Agent Eng |
| `/model` | Config | Wissel AI model | Backend |
| `/config` | Config | Platform configuratie | Backend |
| `/init` | Setup | Project initialisatie | DevOps |
| `/clear` | Session | Wis conversatie | Integration |
| `/version` | Info | COCREATORS versie | Integration |
| `/onboarding` | Setup | Start onboarding wizard | Frontend |

- Integreer in `cocreatie-cli/server.js`: detecteer `/` prefix → route naar command registry
- Integreer in chat UI: autocomplete voor `/` commands

#### 1.2 Tool Registry uitbreiden (Agent Engineer + Integration Engineer)
- Maak `app/src/lib/tool-registry.ts`:
  - `ToolDefinition`: naam, description, inputSchema, handler, permissions
  - `registerTool()`, `executeTool()`, `listTools()`
- Voeg toe aan bestaande 8 tools:

| Tool | Wat het doet | Prioriteit |
|------|-------------|-----------|
| `AgentTool` | Spawn en beheer subagents | HOOG |
| `agentMemory` | Persistent agent geheugen (read/write) | HOOG |
| `agentMemorySnapshot` | Snapshot van agent kennisstate | MEDIUM |
| `forkSubagent` | Parallelle agent executie | HOOG |
| `runAgent` | Start agent met specifieke taak | HOOG |
| `resumeAgent` | Hervat agent sessie | MEDIUM |
| `planAgent` | Maak plan voor complexe taak | HOOG |
| `verificationAgent` | Verifieer werk van andere agent | HOOG |
| `exploreAgent` | Verken codebase/documenten | MEDIUM |
| `webSearch` | Zoek op internet | MEDIUM |
| `webFetch` | Haal webpage op | MEDIUM |
| `notebookEdit` | Bewerk Jupyter notebooks | LAAG |
| `costTrack` | Log kosten per tool call | HOOG |

- Alle tools beschikbaar voor ZOWEL Admin Chat daemon ALS Paperclip agents

#### 1.3 Tool Registry in sync met Paperclip (Agent Engineer)
- Paperclip agents gebruiken dezelfde `tool-registry.ts`
- `heartbeat-service.ts` roept tools aan via registry, niet hardcoded
- Agent config bepaalt welke tools een agent mag gebruiken
- Tool usage wordt gelogd in `CostEvent` model

Reference: `claw-code-main/rust/crates/tools/src/lib.rs`, `claw-code-main/src/execution_registry.py`

**METHODE**: Open het reference bestand → kopieer de logica → vertaal Rust/Python naar TypeScript → pas imports aan voor onze Next.js/Prisma omgeving. NIET zelf bedenken.

---

### Fase 2: Hook Pipeline + Session Compaction (HOOG — 1 week)

#### 2.1 Hook Pipeline (Backend Engineer)
- Maak `app/src/lib/hooks.ts`:
  - `HookEvent`: PreToolUse, PostToolUse
  - `HookRunner`: execute hooks before/after tool calls
  - `HookResult`: allow, deny, mutate
- Builtin hooks:
  - `costHook` — log token/cost per tool call naar CostEvent
  - `permissionHook` — check of user/agent tool mag gebruiken
  - `auditHook` — log tool usage naar audit trail
  - `budgetHook` — block als agent over budget is
- Custom hooks via plugins (Fase 4)

Reference: `claw-code-main/rust/crates/plugins/src/hooks.rs`, `claw-code-main/rust/crates/runtime/src/hooks.rs`
**METHODE**: Kopieer de Rust hook types en vertaal 1:1 naar TypeScript interfaces. De logica is al geschreven — alleen vertalen.

#### 2.2 Session Compaction (Backend Engineer)
- Maak `app/src/lib/session-compaction.ts`:
  - `estimateTokens(messages)` — tel tokens per bericht
  - `compactSession(messages, budget)` — vat oude berichten samen, behoud recente
  - `shouldCompact(session)` — check of sessie over budget is
- Integreer in chat stream route: auto-compact bij lange gesprekken
- Integreer in daemon: compact tool loop context
- Config: `maxSessionTokens` per model in ModelConfig

Reference: `claw-code-main/rust/crates/runtime/src/compact.rs`

#### 2.3 Agent Memory (Agent Engineer)
- Maak `app/src/lib/agent-memory.ts`:
  - `saveMemory(agentId, key, value)` — persistent storage
  - `loadMemory(agentId, key)` — ophalen
  - `snapshotMemory(agentId)` — volledige state
  - `clearMemory(agentId)` — reset
- Prisma model: `AgentMemory` (agentId, key, value, updatedAt)
- Agents onthouden context tussen heartbeats ZONDER volledige sessie te herladen
- Memory injectie in agent system prompt bij elke executie

Reference: `claw-code-main/src/reference_data/tools_snapshot.json` (agentMemory, agentMemorySnapshot)

---

### Fase 3: MCP Protocol (MEDIUM — 1-2 weken)

#### 3.1 MCP Server Manager (Integration Engineer)
- Maak `app/src/lib/mcp/`:
  - `mcp-manager.ts` — registreer, start, stop MCP servers
  - `mcp-stdio.ts` — lokale servers via stdin/stdout
  - `mcp-client.ts` — JSON-RPC protocol (initialize, list_tools, call_tool, list_resources, read_resource)
  - `mcp-config.ts` — server configuratie (naam, command, args, env)
- MCP servers configureerbaar via Admin panel
- Tool discovery: MCP server tools automatisch beschikbaar in Tool Registry
- Resource discovery: MCP resources beschikbaar in Knowledge Base

Reference: `claw-code-main/rust/crates/runtime/src/mcp.rs`, `mcp_stdio.rs`, `mcp_client.rs`

#### 3.2 MCP in Admin Chat (Integration Engineer)
- `/mcp` command: lijst servers, status, start/stop
- `/mcp add <name> <command>` — voeg MCP server toe
- `/mcp remove <name>` — verwijder server
- MCP tool calls via dezelfde tool loop in daemon

#### 3.3 MCP in Paperclip (Agent Engineer)
- Paperclip agents kunnen MCP tools gebruiken
- MCP tools in agent tool config (JSON)
- Tool discovery bij agent startup

#### 3.4 MCP UI (Frontend Engineer)
- Admin panel tab: "MCP Servers"
- Lijst connected servers + status
- Add/remove/restart servers
- Tool discovery viewer (welke tools biedt een server)
- B1 Nederlands: "Externe Koppelingen" niet "MCP Servers"

---

### Fase 4: Plugin Ecosystem (MEDIUM — 2-3 weken)

#### 4.1 Plugin Architecture (Integration Engineer + Backend Engineer)
- Maak `app/src/lib/plugins/`:
  - `plugin-manifest.ts` — PluginManifest type (naam, versie, tools, hooks, permissions)
  - `plugin-registry.ts` — InstalledPluginRegistry (install, enable, disable, uninstall)
  - `plugin-loader.ts` — laad plugin code en registreer tools/hooks
  - `plugin-validator.ts` — valideer manifest + permissions
- Prisma model: `Plugin` (id, name, version, manifest JSON, enabled, installedAt)
- Drie plugin types:
  - **Builtin**: meegeleverd met COCREATORS (cost tracking, audit, permissions)
  - **Bundled**: beschikbaar via COCREATORS updates
  - **External**: MKB installeert zelf via URL of marketplace

Reference: `claw-code-main/rust/crates/plugins/src/lib.rs`

#### 4.2 Plugin Hooks (Backend Engineer)
- Plugins kunnen hooks registreren:
  - `PreToolUse`: filter/mutate/block tool calls
  - `PostToolUse`: process/log/validate tool results
- Hook priority: builtin hooks eerst, dan plugin hooks
- Hook permissions: plugin moet toestemming vragen voor hook types

#### 4.3 Plugin Commands (Integration Engineer)
- `/plugin list` — lijst geïnstalleerde plugins
- `/plugin install <url>` — installeer extern plugin
- `/plugin enable/disable <name>` — toggle
- `/plugin info <name>` — details + permissions
- `/plugin remove <name>` — verwijder

#### 4.4 Plugin Marketplace UI (Frontend Engineer)
- Admin panel tab: "Plugins" (B1: "Uitbreidingen")
- Lijst geïnstalleerde plugins met enable/disable toggle
- "Nieuwe uitbreiding toevoegen" button
- Plugin details: naam, beschrijving, tools die het toevoegt, permissions die het vraagt
- Bevestiging bij installatie: "Deze uitbreiding wil: bestanden lezen, internet gebruiken. Toestaan?"
- B1 Nederlands overal. Tooltips met uitleg.

#### 4.5 Builtin Plugins (Backend Engineer)
Megeleverd met COCREATORS:
- **cost-tracker**: Log kosten per tool call, per agent, per dag. Dashboard widget.
- **audit-logger**: Log alle tool calls naar audit trail. Admin kan bekijken.
- **permission-guard**: Blokkeer gevaarlijke tools voor non-admin users.
- **knowledge-sync**: Auto-update knowledge base bij file changes.
- **notification-hook**: Trigger notificatie bij specifieke tool events.

---

### Fase 5: Permission Policies (MEDIUM — 1 week)

#### 5.1 Central Permission System (Backend Engineer)
- Maak `app/src/lib/permission-policy.ts`:
  - `PermissionPolicy`: per-tool allow/deny/ask per role
  - `checkPermission(userId, toolName)` → allow | deny | ask
  - `getEffectivePermissions(userId)` → lijst van tool→policy
- Vervang alle inline `if (role !== 'ADMIN')` checks
- Configureerbaar via Admin panel

#### 5.2 Permission per Agent (Agent Engineer)
- Agent model: `allowedTools` JSON field
- Heartbeat checkt permissions voor elke tool call
- Budget exceeded → tools geblokkeerd (via budgetHook)

#### 5.3 Permission UI (Frontend Engineer)
- Admin panel: "Rechten" tab
- Per user/agent: welke tools mogen ze gebruiken
- Toggle per tool: Toegestaan / Geblokkeerd / Vraag toestemming
- B1: simpele checkboxes, geen technische termen

Reference: `claw-code-main/rust/crates/runtime/src/permissions.rs`

---

## SYNC ARCHITECTUUR — Hoe alles samenwerkt

```
MKB Admin typt "/agents" in chat
    │
    ▼
Command Registry → detecteert slash command
    │
    ▼
/agents handler → query Paperclip API + local DB
    │
    ├── Agents tabel (Prisma) → status, heartbeat, budget
    ├── Paperclip API → running heartbeats, queued tasks
    └── Agent Memory → wat weet elke agent
    │
    ▼
Formatted response → streaming naar chat UI

═══════════════════════════════════════════════════

Paperclip Agent heartbeat triggers
    │
    ▼
Heartbeat Service → checkout task
    │
    ▼
Tool Registry → zelfde tools als Admin Chat
    │
    ├── Hook Pipeline: PreToolUse
    │   ├── permissionHook → mag agent deze tool?
    │   ├── budgetHook → is budget ok?
    │   └── customHooks → plugin hooks
    │
    ├── Tool execution
    │
    ├── Hook Pipeline: PostToolUse
    │   ├── costHook → log tokens/kosten
    │   ├── auditHook → log naar trail
    │   └── memoryHook → update agent memory
    │
    ▼
Result → Kanban sync + notification + cost event

═══════════════════════════════════════════════════

MCP Server "Google Calendar" connected
    │
    ▼
MCP Manager → discovers tools: createEvent, listEvents, etc.
    │
    ▼
Tool Registry → registreert MCP tools
    │
    ▼
Nu beschikbaar voor:
    ├── Admin Chat: "maak een afspraak voor morgen 10:00"
    ├── Paperclip Agent: support agent checkt agenda automatisch
    └── Plugin: calendar-sync plugin gebruikt MCP tools
```

---

## MKB PERSPECTIEF

### Wat de MKB ondernemer ziet

**Admin Chat (nu)**:
```
Jij: fix de homepage
AI: [doet het]
```

**Admin Chat (na integratie)**:
```
Jij: /status
AI: Platform Status:
    - 5 agents actief, 2 idle
    - 12 taken afgerond vandaag
    - Kosten: €3.42 deze maand
    - Knowledge base: 407 documenten
    - Alles werkt normaal.

Jij: /agents
AI: Jouw AI Team:
    🟢 Marketing Agent — actief, 3 taken afgerond
    🟢 Support Agent — actief, 12 tickets beantwoord
    🟡 Research Agent — pauze (budget bereikt)
    ⚪ Sales Agent — idle, wacht op taken

Jij: /cost
AI: Kosten deze maand:
    Marketing Agent: €1.20 (budget: €5.00)
    Support Agent: €0.89 (budget: €3.00)
    Totaal: €3.42

Jij: /plugin list
AI: Geïnstalleerde uitbreidingen:
    ✅ Kosten tracker — actief
    ✅ Google Agenda — actief
    ⬜ Slack berichten — niet actief

Jij: /mcp
AI: Externe koppelingen:
    🟢 Google Agenda — verbonden (3 tools beschikbaar)
    🟢 Email — verbonden (2 tools beschikbaar)
    ⚪ Slack — niet verbonden
```

### Taal regels (B1 Nederlands)
- "Uitbreidingen" niet "Plugins"
- "Externe koppelingen" niet "MCP Servers"
- "Rechten" niet "Permissions"
- "Kosten" niet "Cost Events"
- "AI Team" niet "Agents"
- "Taken" niet "Issues"
- "Geheugen" niet "Agent Memory"
- Altijd tooltips met simpele uitleg

---

## PRIORITERING

| Fase | Wat | Prioriteit | Effort | Impact |
|------|-----|-----------|--------|--------|
| 1.1 | Command Registry (30 commands) | KRITIEK | 1 week | Admin kan platform besturen via chat |
| 1.2 | Tool Registry (50+ tools) | KRITIEK | 1 week | Agents worden veel capabeler |
| 1.3 | Tool sync met Paperclip | KRITIEK | 2 dagen | Agents en admin gebruiken zelfde tools |
| 2.1 | Hook Pipeline | HOOG | 3 dagen | Security, cost tracking, audit |
| 2.2 | Session Compaction | HOOG | 2 dagen | Lagere kosten, langere gesprekken |
| 2.3 | Agent Memory | HOOG | 3 dagen | Agents worden slimmer over tijd |
| 3 | MCP Protocol | MEDIUM | 1-2 weken | Externe tools koppelen |
| 4 | Plugin Ecosystem | MEDIUM | 2-3 weken | MKB kan zelf uitbreiden |
| 5 | Permission Policies | MEDIUM | 1 week | Multi-tenant security |

**Totaal geschat: 3-5 dagen met volledig agent team**

BELANGRIJK: De code staat KLAAR in `claw-code-main/`. Agents moeten de EXACTE code kopiëren en aanpassen voor onze TypeScript/Next.js omgeving. NIET zelf van scratch schrijven. Dit is de hele methode van COCREATORS: reference code overnemen, niet improviseren. De Rust code vertalen naar TypeScript, de Python patterns overnemen, de JSON snapshots als configuratie gebruiken.

---

## AFHANKELIJKHEDEN

```
Fase 1 (Command + Tool Registry) → geen dependencies, kan direct starten
    │
    ├── Fase 2 (Hooks + Compaction + Memory) → vereist Tool Registry
    │
    ├── Fase 3 (MCP) → vereist Tool Registry voor tool registration
    │
    └── Fase 4 (Plugins) → vereist Hook Pipeline + Tool Registry
         │
         └── Fase 5 (Permissions) → vereist Plugin systeem voor per-plugin permissions
```

Fase 1 is de fundament. Zonder Tool Registry kan niks anders gebouwd worden.
