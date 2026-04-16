# Claude Code — De Complete Technische Encyclopedie

> Volledige index van de Claude Code architectuur, gecompileerd uit drie bronnen:
> - `~/Downloads/claude-code-main/` — Officiële distributie + 13 plugins
> - `claw-code-main/rust/crates/` — Rust runtime (11 crates, 34.601 regels)
> - `claw-code-main/src/` — Python/TypeScript referentie laag (31 subsystemen, 1.370+ modules)
>
> Geindexeerd: 3 april 2026

---

# VOOR DE SOFTWARE ARCHITECT — Waarom Claude Code zo werkt, en hoe wij dit gebruiken

## Wat is Claude Code, in het kort?

Claude Code is een AI-assistent die in je terminal draait. Je typt een opdracht in gewoon Nederlands, en Claude Code voert het uit: bestanden lezen, code schrijven, commands draaien, websites opzoeken, en zelfs andere AI-agents aansturen. Het is gebouwd door Anthropic als de officiële manier om met Claude samen te werken aan code.

Maar het is meer dan een chatbot. Het is een **complete runtime** — een draaiend systeem dat sessies onthoudt, tools beheert, kosten bijhoudt, en zichzelf kan uitbreiden via plugins. Denk aan een besturingssysteem voor AI-gestuurde softwareontwikkeling.

## De Drie Lagen — Wat ze zijn en waarom ze bestaan

Claude Code bestaat uit drie lagen die op elkaar gestapeld zijn. Elke laag heeft een duidelijke rol.

---

### LAAG 1: De Rust Runtime Engine — Het Fundament

**Wat het is:** De kern van Claude Code, geschreven in Rust. Dit is de motor die alles aandrijft: het leest je input, stuurt berichten naar de AI, voert tools uit, bewaart je sessie, en houdt kosten bij.

**Waarom Rust?** Snelheid en betrouwbaarheid. Rust compileert naar native code die direct op je computer draait, zonder trage interpreters. Het geheugenmodel van Rust voorkomt crashes die in Python of JavaScript wel voorkomen. Voor een tool die 24/7 draait en gevoelige bestanden bewerkt, is dat essentieel.

**Waarom hebben ze dit gebouwd?** Anthropic wilde dat Claude niet alleen kon antwoorden, maar ook kon DOEN. Daarvoor heb je nodig:
- Een **REPL** (de interactieve terminal loop) die nooit crasht
- **Session management** die je gesprek onthoudt, zelfs na een herstart
- **Tool execution** die veilig bestanden kan lezen en schrijven
- **Token tracking** die precies bijhoudt hoeveel je gesprek kost
- **MCP protocol** zodat externe tools (databases, API's) aangesloten kunnen worden

**Hoe dit er in code uitziet:**
- `claw-code-main/rust/crates/claw-cli/src/main.rs` (5.090 regels) — de REPL loop
- `claw-code-main/rust/crates/runtime/src/session.rs` — sessie opslaan/laden als JSON
- `claw-code-main/rust/crates/runtime/src/compact.rs` — gesprek inkorten als het te lang wordt
- `claw-code-main/rust/crates/runtime/src/usage.rs` — token kosten per model
- `claw-code-main/rust/crates/tools/src/lib.rs` (4.469 regels) — alle 20 tools
- `claw-code-main/rust/crates/runtime/src/mcp_stdio.rs` (1.720 regels) — MCP protocol

**CoCreatie CLI equivalent:** Onze `cocreatie-cli/server.js` is het equivalent van deze laag, maar dan als Node.js server in plaats van Rust binary. Het draait op port 18800 als de Admin Chat daemon.

**Wat wij anders doen:** Claude Code is een terminal-applicatie. Onze CoCreatie CLI is een **server** die via Socket.IO met een web dashboard praat. De gebruiker ziet geen terminal — zij zien een sidepanel in hun browser. Maar onder de motorkap doet het hetzelfde: tools uitvoeren, sessies bewaren, kosten bijhouden.

**Wat wij nog moeten aanpassen:** Session persistence (uit `session.rs`) moet in onze daemon, zodat gesprekken overleven bij een herstart. Token tracking (uit `usage.rs`) moet via MCP naar onze centrale Werkplaats server gerapporteerd worden, zodat wij als reseller het verbruik van elke klant kunnen monitoren.

---

### LAAG 2: De Referentie Laag — Het Complete Ecosysteem

**Wat het is:** 31 subsystemen geschreven in Python en TypeScript die samen 1.370+ modules vormen. Dit is het "geheugen" van Claude Code — alle UI componenten, alle services, alle utilities, alle hooks.

**Waarom bestaat deze laag?** De Rust engine is de motor, maar een auto heeft meer nodig dan alleen een motor. Je hebt ook een dashboard (UI), een navigatiesysteem (services), knoppen en schakelaars (hooks), en een handleiding (documentatie). Deze laag biedt dat alles.

**De belangrijkste subsystemen en waarom ze er zijn:**

**utils (564 modules)** — Herbruikbare hulpfuncties. Van het parsen van shell commands tot het omzetten van terminal kleuren naar afbeeldingen. Elk stukje code dat door meerdere delen van het systeem gebruikt wordt, zit hier. Zonder dit zou elke module het wiel opnieuw uitvinden.

**components (389 modules)** — De visuele onderdelen van de terminal UI. Dialogen, voortgangsbalken, status indicatoren, input velden. In Claude Code is de terminal de "browser" — deze componenten zijn het equivalent van React componenten in een webapplicatie.

**services (130 modules)** — De achtergrondprocessen. Analytics (hoeveel wordt het gebruikt?), API communicatie (hoe praat het met Claude?), sessie geheugen (wat weet het nog van vorige gesprekken?), en prompt suggesties (wat zou de gebruiker willen vragen?).

**hooks (104 modules)** — Het notificatie systeem. Hooks vertellen de rest van het systeem wanneer er iets gebeurt: "een tool wordt uitgevoerd", "de rate limit is bijna bereikt", "er is een nieuwe plugin geinstalleerd". Andere modules kunnen op deze hooks reageren.

**bridge (31 modules)** — De verbinding tussen lokale en remote sessies. Hiermee kan Claude Code op je laptop praten met een Claude Code instance ergens anders. Denk aan remote pair programming.

**Hoe dit er in code uitziet:**
- `claw-code-main/src/reference_data/subsystems/` — 31 JSON bestanden die elk subsysteem beschrijven
- `claw-code-main/src/reference_data/commands_snapshot.json` — 207 commands
- `claw-code-main/src/reference_data/tools_snapshot.json` — 94 unieke tools
- `claw-code-main/src/services/analytics/` — Datadog, GrowthBook, event logging
- `claw-code-main/src/services/SessionMemory/` — sessie geheugen

**CoCreatie CLI equivalent:** Onze `app/src/lib/` directory met 48 modules is het equivalent. Command registry (`command-registry.ts`), tool registry (`tool-registry.ts`), hooks (`hooks.ts`), session compaction (`session-compaction.ts`), agent memory (`agent-memory.ts`).

**Wat wij anders doen:** Claude Code's referentie laag is gebouwd voor een terminal. Onze laag is gebouwd voor een web dashboard. Hun `components` zijn terminal UI — onze `components` zijn React/ShadCN. Maar de services en hooks zijn conceptueel hetzelfde.

**Wat wij nog moeten aanpassen:** De analytics service (Datadog, GrowthBook) moet vertaald worden naar onze eigen telemetrie via MCP. In plaats van data naar Anthropic te sturen, sturen wij het naar onze eigen Werkplaats server op Render.com. Zo kan de reseller per klant zien: hoeveel tokens verbruikt, welke features gebruikt, of er errors zijn.

---

### LAAG 3: Het Plugin Ecosysteem — Uitbreidbaarheid

**Wat het is:** 13 officiële plugins die Claude Code uitbreiden met gespecialiseerde workflows. Elke plugin brengt skills (kennis), agents (gespecialiseerde AI werkers), commands (slash commands), en hooks (lifecycle events) mee.

**Waarom hebben ze dit gebouwd?** Anthropic kon niet alles inbouwen in de kern. Een code review workflow is anders dan een frontend design workflow, die weer anders is dan een security audit. Door plugins te maken, kan elke workflow gespecialiseerd zijn zonder de kern complexer te maken. En externe developers kunnen eigen plugins bouwen.

**Het plugin systeem in het kort:**
- Een plugin is een map met een `plugin.json` manifest
- Het manifest beschrijft: naam, versie, welke tools/commands/hooks het biedt
- Plugins kunnen lifecycle events hebben: Init (bij opstarten) en Shutdown (bij afsluiten)
- Hooks reageren op events: PreToolUse (voordat een tool draait), PostToolUse (erna), Stop (bij afsluiten)
- Een hook kan een actie blokkeren (exit code 2) of alleen waarschuwen (exit code 1)

**De meest leerzame plugins:**

**plugin-dev** — Het meta-plugin. Bevat 7 skills die uitleggen hoe je plugins bouwt. 350K+ aan documentatie. Als je begrijpt hoe deze plugin werkt, begrijp je het hele ecosysteem.

**ralph-wiggum** — Een bash loop die Claude Code steeds opnieuw laat draaien op dezelfde taak tot het klaar is. Simpel concept, krachtig resultaat: overnight hele repositories genereren.

**hookify** — Maakt custom gedragsregels door conversatiepatronen te analyseren. Een agent kijkt naar wat er misgaat en schrijft automatisch een hook die het voorkomt.

**security-guidance** — PreToolUse hook die bij elke file edit checkt op command injection, XSS, eval(), en andere security risico's. Real-time beveiliging.

**Hoe dit er in code uitziet:**
- `~/Downloads/claude-code-main/plugins/` — alle 13 plugins
- `~/Downloads/claude-code-main/plugins/plugin-dev/skills/` — 7 skills over plugin development
- `~/Downloads/claude-code-main/plugins/hookify/hooks/` — hook handlers in Python
- `~/Downloads/claude-code-main/plugins/security-guidance/` — security PreToolUse hook
- `~/Downloads/claude-code-main/plugins/ralph-wiggum/` — de loop skill

**CoCreatie CLI equivalent:** Onze `.claude/skills/` directory met 4 COCREATORS skills + 8 gstack skills is het begin van ons plugin ecosysteem.

**Wat wij anders doen:** Claude Code plugins draaien lokaal in de terminal. Onze "plugins" zijn skills die in de Claude Code CLI context laden. Maar voor het Product (localhost:3000) willen we dat de MKB klant via de Admin Chat sidepanel ook plugins kan installeren en beheren — via een visuele marketplace in het dashboard, niet via de terminal.

**Wat wij nog moeten aanpassen:** Het volledige plugin manifest systeem (`plugin.json` met tools, hooks, commands, lifecycle) moet in onze daemon. Zodat de Admin Chat daemon uitbreidbaar is met klant-specifieke plugins. Via MCP kan onze Werkplaats server nieuwe plugins pushen naar klant installaties — een soort App Store voor AI werkruimtes.

---

## Samenvatting — Waarom dit relevant is voor COCREATORS

| Claude Code Laag | Wat het doet | COCREATORS Equivalent | Aanpassing nodig |
|-----------------|-------------|--------------------|-----------------|
| **Rust Runtime** | REPL, sessies, tools, tokens, MCP | CoCreatie daemon (server.js op :18800) | Session persistence, MCP telemetrie naar Werkplaats |
| **Referentie Laag** | Services, analytics, hooks, UI, memory | app/src/lib/ (48 modules) | Analytics via MCP naar Render.com ipv Datadog |
| **Plugin Ecosysteem** | Skills, agents, commands, hooks | .claude/skills/ + gstack | Plugin manifest in daemon, marketplace in dashboard |

De kern van onze aanpak: wij nemen NIET de hele Rust engine over. Wij nemen de **patronen** en **protocollen** over (session format, tool definitie, hook pipeline, MCP protocol) en implementeren ze in onze Node.js daemon + Next.js dashboard. De CoCreatie CLI is Claude Code, maar dan als web service in plaats van terminal applicatie, bereikbaar via een sidepanel in het Product, en centraal beheerd via MCP vanuit onze Werkplaats.

---

## DEEL 1: ARCHITECTUUR OVERZICHT

### Wat is Claude Code?

Claude Code is een agentic coding tool die draait in de terminal, IDE's, en als GitHub integration. Het is gebouwd als een volledige conversational AI runtime met:

- **11 Rust crates** (34.601 regels) — de productie engine
- **31 Python/TypeScript subsystemen** (1.370+ modules) — de referentie laag
- **13 officiële plugins** — het extensie ecosysteem
- **20 built-in tools** — file ops, bash, web, agents, MCP
- **29 slash commands** — gebruikers-facing CLI commands
- **5 hook event types** — extensible lifecycle pipeline

### De Drie Lagen

```
┌─────────────────────────────────────────────────────────┐
│ Laag 3: Plugin Ecosysteem                               │
│ 13 plugins, 10 skills, 15 agents, 15 commands, 5 hooks │
├─────────────────────────────────────────────────────────┤
│ Laag 2: Python/TypeScript Referentie                    │
│ 31 subsystemen, 1.370+ modules, 207 commands, 94 tools  │
├─────────────────────────────────────────────────────────┤
│ Laag 1: Rust Runtime Engine                             │
│ 11 crates, 34.601 LOC, REPL, session, MCP, streaming    │
└─────────────────────────────────────────────────────────┘
```

---

## DEEL 2: RUST RUNTIME ENGINE (11 Crates)

### 2.1 claw-cli — De REPL (261K, 5.090 regels main.rs)

De interactieve terminal applicatie. Boot flow:

```
run() → Parse CLI args
  └→ CliAction::Repl
    └→ run_repl(model, allowed_tools, permission_mode)
      └→ LiveCli::new() — systeem prompt, sessie
        └→ LineEditor::new() — input met history, tab completion
          └→ Loop:
            ├→ Read user input
            ├→ Check /exit, /quit
            ├→ Parse slash commands
            ├→ Execute tool calls via ConversationRuntime
            ├→ Stream & render response
            └→ Persist session to disk
```

**Modules:**
| File | Regels | Doel |
|------|--------|------|
| main.rs | 5.090 | Core REPL loop, session management, command dispatch |
| app.rs | 402 | LiveCli state & turn execution |
| input.rs | 1.195 | Line editor, history, tab completion |
| render.rs | 797 | Markdown rendering, spinners, formatting |
| init.rs | 432 | Repository initialisatie |
| args.rs | 70 | CLI argument parsing |

### 2.2 runtime — De Conversatie Engine (301K, 20 modules)

Het hart van Claude Code. Beheert sessies, tool executie, compaction, MCP, permissions.

| Module | Regels | Doel |
|--------|--------|------|
| mcp_stdio.rs | 1.720 | MCP protocol — stdio JSON-RPC communicatie met externe tool servers |
| config.rs | 1.294 | Configuratie laden — MCP servers, OAuth, permissions, hooks |
| conversation.rs | 801 | Conversatie runtime — main loop, turns, tool calls, streaming |
| compact.rs | 702 | Session compaction — token schatting, samenvatting, pruning |
| prompt.rs | 795 | Systeem prompt — dynamisch bouwen, context injectie, frontier model support |
| oauth.rs | 589 | OAuth flow — PKCE, token exchange, credential opslag |
| file_ops.rs | 550 | File operations — read/write/edit/glob/grep met permission checks |
| session.rs | 436 | Session persistence — JSON op disk, laden/opslaan |
| remote.rs | 401 | Upstream proxy — verbinden met remote Claude Code instances |
| sandbox.rs | 364 | Bash sandbox — veilige code executie met timeouts |
| hooks.rs | 357 | Lifecycle hooks — pre/post execution handlers |
| json.rs | 358 | JSON utilities — parsing, normalisatie |
| usage.rs | 310 | Token tracking — kosten berekening per model |
| mcp.rs | 260 | MCP utilities — tool naming, server signatures |
| mcp_client.rs | 230 | MCP client — bootstrap & transport abstracties |
| bash.rs | 270 | Shell command executie, background jobs |
| permissions.rs | 190 | Permission systeem — ReadOnly, WorkspaceWrite, DangerFullAccess |
| bootstrap.rs | 40 | Startup initialisatie fases |

#### Token Tracking (usage.rs)
```rust
TokenUsage { input, output, cache_creation, cache_read }

UsageTracker:
  latest_turn: TokenUsage
  cumulative: TokenUsage
  turns: u32

Pricing per model:
  Haiku:  $1/M input,  $5/M output
  Sonnet: $3/M input,  $15/M output
  Opus:   $15/M input, $75/M output

Cost = (tokens / 1M) × rate
```

#### Session Persistence (session.rs)
```rust
Session {
  version: u32,
  messages: Vec<ConversationMessage>
}

ConversationMessage {
  role: System | User | Assistant | Tool,
  blocks: Vec<ContentBlock>,
  usage: Option<TokenUsage>
}

ContentBlock = Text { text }
             | ToolUse { id, name, input }
             | ToolResult { tool_use_id, tool_name, output, is_error }

save_to_path(path) → JSON file
load_from_path(path) → Session
```

#### Session Compaction (compact.rs)
Wanneer de conversatie te lang wordt:
1. Schat totaal token gebruik
2. Als boven threshold: samenvatten
3. Bewaar eerste N en laatste M berichten
4. Vervang midden door samenvatting
5. Schrijf gecompacteerde sessie naar disk

### 2.3 api — Provider Abstractie (90K)

| Module | Grootte | Doel |
|--------|---------|------|
| client.rs | 4.3K | OAuth token handling, base URL resolution |
| types.rs | 5.7K | Message types, tool definitions, streaming events |
| sse.rs | 8.6K | Server-Sent Events parsing |
| providers/mod.rs | 6.8K | Provider detectie en model registry |
| providers/claw_provider.rs | 34K | Anthropic Claude API client |
| providers/openai_compat.rs | 31K | OpenAI-compatible providers (Grok/xAI) |

**Ondersteunde Providers:**
| Provider | Models | Auth |
|----------|--------|------|
| Anthropic (ClawApi) | claude-opus-4-6, claude-sonnet-4-6, claude-haiku-4-5 | ANTHROPIC_API_KEY |
| xAI (Grok) | grok-3, grok-3-mini, grok-2 | XAI_API_KEY |
| OpenAI-compatible | Generieke fallback | OPENAI_API_KEY |

**Model Aliasing:** `"opus"` → `"claude-opus-4-6"`, `"sonnet"` → `"claude-sonnet-4-6"`

### 2.4 tools — 20 Built-in Tools (153K, 4.469 regels)

| Tool | Permission Level | Functie |
|------|-----------------|---------|
| bash | DangerFullAccess | Shell commands uitvoeren |
| read_file | ReadOnly | Bestanden lezen |
| write_file | WorkspaceWrite | Bestanden schrijven |
| edit_file | WorkspaceWrite | Find/replace in bestanden |
| glob_search | ReadOnly | Bestanden zoeken op patroon |
| grep_search | ReadOnly | Content zoeken in bestanden |
| WebFetch | ReadOnly | URLs ophalen & analyseren |
| WebSearch | ReadOnly | Web zoeken met citaties |
| TodoWrite | WorkspaceWrite | Takenlijst bijwerken |
| Skill | DangerFullAccess | Skills aanroepen |
| Agent | DangerFullAccess | Background agents spawnen |
| ToolSearch | ReadOnly | Tool definities doorzoeken |
| NotebookEdit | WorkspaceWrite | Jupyter notebooks bewerken |
| Sleep | ReadOnly | Executie pauzeren |
| SendUserMessage | ReadOnly | Bericht naar gebruiker |
| Config | DangerFullAccess | Configuratie updaten |
| StructuredOutput | ReadOnly | Gestructureerde responses |
| REPL | DangerFullAccess | Code in REPL uitvoeren |
| PowerShell | DangerFullAccess | PowerShell (Windows) |
| + Plugin tools | Variabel | Geladen uit PluginManager |

### 2.5 commands — 29 Slash Commands (90K, 2.667 regels)

| Categorie | Commands |
|-----------|----------|
| **Core** | /help, /status, /compact, /model, /permissions, /clear, /cost, /resume, /config, /memory, /init, /diff, /version |
| **Git** | /branch, /worktree, /commit, /commit-push-pr, /pr, /issue |
| **Geavanceerd** | /bughunter, /ultraplan, /teleport, /debug-tool-call, /export, /session, /plugin, /agents, /skills |

### 2.6 plugins — Plugin Systeem (106K)

**Plugin Lifecycle:**
```
Init → Validate → Load tools/hooks/commands → Runtime → Shutdown
```

**Plugin Types:**
- **Builtin** — Gecompileerd in binary, altijd beschikbaar
- **Bundled** — Meegeleverd, opt-in activatie
- **External** — User-geinstalleerd vanuit marketplace

**Plugin Manifest (plugin.json):**
```json
{
  "name": "plugin-naam",
  "version": "1.0.0",
  "description": "...",
  "defaultEnabled": true,
  "permissions": ["read", "write", "execute"],
  "lifecycle": {
    "Init": ["npm install"],
    "Shutdown": ["npm run cleanup"]
  },
  "hooks": {
    "PreToolUse": ["./pre.sh"],
    "PostToolUse": ["./post.sh"]
  },
  "tools": [...],
  "commands": [...]
}
```

**Hook Types:**
- `PreToolUse` — Voor tool executie (kan blokkeren met exit code 2)
- `PostToolUse` — Na tool executie
- `Init` — Bij plugin startup
- `Shutdown` — Bij plugin shutdown

### 2.7 lsp — Language Server Protocol (283 regels)

- `LspManager` — Start/manage LSP servers
- `LspServerConfig` — Process configuratie
- `FileDiagnostics` — Error reporting
- `SymbolLocation` — Go-to-definition

### 2.8 server — HTTP/SSE Server (442 regels)

Routes:
- `POST /sessions` — Nieuwe sessie
- `GET /sessions` — Lijst sessies
- `GET /sessions/:id` — Sessie details
- `POST /sessions/:id/messages` — Bericht sturen
- `GET /sessions/:id/stream` — SSE stream

### 2.9 compat-harness — Upstream Sync (356 regels)

Houdt Rust in sync met TypeScript claw-code door manifest data te extraheren.

---

## DEEL 3: PYTHON/TYPESCRIPT REFERENTIE LAAG (31 Subsystemen)

### Subsystemen op grootte

| Subsysteem | Modules | Domein |
|------------|---------|--------|
| **utils** | 564 | Core utilities — CircularBuffer, Shell, Auth, API, ANSI rendering |
| **components** | 389 | UI components — App, Dialogs, Status, Input, Progress |
| **services** | 130 | Business logic — Analytics, API, Session Memory, Agent Summary |
| **hooks** | 104 | React hooks — Notifications, Permissions, Suggestions, Rendering |
| **bridge** | 31 | RPC/messaging — Bridge APIs, JWT, Permission callbacks |
| **constants** | 21 | Constants — API limits, OAuth, Error IDs, Prompts, Tool limits |
| **skills** | 20 | Bundled skills — Batch, Debug, Loop, Simplify, Verify, Schedule |
| **cli** | 19 | CLI interface — Handlers (agents, auth, plugins), Transports (SSE, WS) |
| **keybindings** | 14 | Input handling — Parser, Resolver, Validator, Templates |
| **migrations** | 11 | Version migrations — Model upgrades (Sonnet → 4.5 → 4.6) |
| **types** | 11 | Type definitions — Command, Hook, Permission, Plugin, Logs |
| **entrypoints** | 8 | Entry points — CLI, MCP, SDK types |
| **memdir** | 8 | Memory management — Paths, scanning, age, team memory |
| **buddy** | 6 | Companion AI — Sprite, notifications, prompts |
| **state** | 6 | State management — AppState store, selectors |
| **vim** | 5 | Vim keybindings — Motions, operators, text objects |
| **remote** | 4 | Remote control — Session manager, WebSocket |
| **native_ts** | 4 | Native bindings — Color diff, file index, yoga layout |
| **server** | 3 | Server logic — Direct connect, session creation |
| **screens** | 3 | UI screens — Doctor, REPL, Resume conversation |
| **upstreamproxy** | 2 | Upstream proxy relay |
| **plugins** | 2 | Plugin management — Built-in, bundled index |
| **bootstrap** | 1 | Startup initialisatie |
| **assistant** | 1 | Session history |
| **coordinator** | 1 | Multi-agent coordinatie |
| **moreright** | 1 | Right panel UI |
| **voice** | 1 | Voice mode |
| **outputStyles** | 1 | Output styling |
| **schemas** | 1 | Hook schema definities |

### Services Detail (130 modules)

**Analytics (12 modules):**
- Datadog integratie
- GrowthBook A/B testing
- First-party event logging
- Event sink met killswitch

**API Services (30+ modules):**
- Admin requests, bootstrap API
- Claw API client
- Prompt dumping, usage tracking
- Error handling

**Session Memory:**
- Persistent memory across sessies
- Speculative prompts
- Memory utilities

**Agent Services:**
- Agent summarization
- Prompt suggestions

### Components Detail (389 modules)

React/TSX componenten voor:
- App shell, dialogs, status boxes
- Input componenten, text areas
- Progress indicators, spinners
- Agent progress lines
- OAuth flow UI
- Cost threshold dialogs
- Context visualization
- Compact summary views

### Hooks Detail (104 modules)

**Notification Hooks (17+):**
- Auto-mode unavailable, deprecation warning, fast mode
- LSP initialization, MCP connectivity, model migration
- Plugin auto-update, rate limit warning, startup

**Permission Hooks:**
- Permission context, coordinator handler
- Interactive handler, swarm worker handler

### Bundled Skills (20 modules)

- `batch` — Batch operations
- `debug` — Debug skill
- `keybindings` — Keybinding management
- `loop` — Iteratieve loop
- `remember` — Memory skill
- `scheduleRemoteAgents` — Remote agent scheduling
- `simplify` — Code simplificatie
- `skillify` — Skills maken
- `stuck` — Debug stuck states
- `updateConfig` — Config updates
- `verify` — Verificatie
- `clawApi` — Claude Code API integratie

### Migrations (11 modules)

Versie-migraties:
- `migrateFennecToOpus` — Model upgrade
- `migrateSonnet1mToSonnet45` — Sonnet 1M → 4.5
- `migrateSonnet45ToSonnet46` — Sonnet 4.5 → 4.6
- `migrateOpusToOpus1m` — Opus upgrade
- Settings en config migraties

---

## DEEL 4: PLUGIN ECOSYSTEEM (13 Plugins)

### 4.1 agent-sdk-dev
**Auteur:** Ashwin Bhat | **Categorie:** Development
- `/new-sdk-app` — Interactieve scaffolding voor Python/TypeScript Agent SDK projecten
- `agent-sdk-verifier-py` — Python SDK setup verificatie
- `agent-sdk-verifier-ts` — TypeScript SDK setup verificatie

### 4.2 claude-opus-4-5-migration
**Auteur:** William Hu | **Categorie:** Development
- Skill: automatische model string updates, beta header verwijdering
- Platforms: Anthropic API, AWS Bedrock, Google Vertex, Azure

### 4.3 code-review
**Auteur:** Boris Cherny | **Categorie:** Productivity
- `/code-review` — 4 parallelle review agents
- Confidence scoring (drempel: 80), GitHub PR comments
- Agents: 2x CLAUDE.md compliance, 1x bug detector, 1x history analyzer

### 4.4 commit-commands
**Auteur:** Anthropic | **Categorie:** Productivity
- `/commit` — Git commit
- `/commit-push-pr` — Atomic commit → push → PR
- `/clean_gone` — Cleanup verwijderde branches

### 4.5 explanatory-output-style
**Auteur:** Dickson Tsai | **Categorie:** Learning
- SessionStart hook — injecteert educatieve context over implementatiekeuzes

### 4.6 feature-dev
**Auteur:** Siddharth Bidasaria | **Categorie:** Development
- `/feature-dev` — 7-fase development workflow
- `code-explorer` — Codebase analyse, execution path tracing
- `code-architect` — Feature architectuur ontwerp
- `code-reviewer` — Bug/kwaliteit review met confidence scoring

### 4.7 frontend-design
**Auteur:** Prithvi Rajasekaran & Alexander Bricken | **Categorie:** Development
- Skill: bold aesthetic direction, typografie, kleur, motion, spatial composition
- Anti-AI-slop: vermijdt generieke gradients, voorspelbare layouts

### 4.8 hookify
**Auteur:** Daisy Hollman | **Categorie:** Productivity
- `/hookify` — Custom hooks maken van conversatiepatronen
- `/hookify:list`, `/hookify:configure`, `/hookify:help`
- `conversation-analyzer` agent
- Hooks: PreToolUse, PostToolUse, Stop, UserPromptSubmit
- 4 voorbeeld regels meegeleverd

### 4.9 learning-output-style
**Auteur:** Boris Cherny | **Categorie:** Learning
- SessionStart hook — moedigt 5-10 regel code bijdragen aan op beslismomenten

### 4.10 plugin-dev — HET META-PLUGIN (350K+ documentatie)
**Auteur:** Daisy Hollman | **Categorie:** Development
- `/plugin-dev:create-plugin` — 8-fase guided workflow
- `agent-creator`, `plugin-validator`, `skill-reviewer` agents
- **7 Skills:**
  1. `plugin-structure` (13K) — Directory layout, manifest, configuratie
  2. `command-development` (18K) — Slash commands met YAML, arguments, bash
  3. `agent-development` (10K) — Agents met system prompts, triggering, models
  4. `hook-development` (16K) — Event-driven hooks
  5. `mcp-integration` (12K) — Model Context Protocol servers
  6. `plugin-settings` (12K) — Plugin configuratie met .local.md
  7. `skill-development` (22K) — Effectieve skills bouwen

### 4.11 pr-review-toolkit
**Auteur:** Anthropic | **Categorie:** Productivity
- `/pr-review-toolkit:review-pr` — 6 gespecialiseerde agents:
  - `comment-analyzer` — Comment accuraatheid
  - `pr-test-analyzer` — Test coverage kwaliteit
  - `silent-failure-hunter` — Error handling gaps
  - `type-design-analyzer` — Type design (4D, 1-10 schaal)
  - `code-reviewer` — Algemene code review
  - `code-simplifier` — Simplificatie mogelijkheden

### 4.12 ralph-wiggum (Ralph Loop)
**Auteur:** Daisy Hollman | **Categorie:** Development
- `/ralph-loop` — Zelf-referentiële AI loop (--max-iterations, --completion-promise)
- Stop hook blokkeert exit, voedt prompt opnieuw
- Resultaten: overnight repo generatie, $50k contracten
- Filosofie: "Ralph is a Bash loop"

### 4.13 security-guidance
**Auteur:** David Dworken | **Categorie:** Security
- PreToolUse hook op Edit/Write/MultiEdit
- Detecteert: command injection, XSS, eval(), pickle, os.system
- 9 security patronen gemonitord

---

## DEEL 5: GITHUB AUTOMATISERING

### Workflows (12 GitHub Actions)

| Workflow | Doel |
|----------|------|
| auto-close-duplicates | Issues sluiten na duplicate markering |
| backfill-duplicate-comments | Duplicate comments backfillen |
| claude-dedupe-issues | Duplicaten zoeken met Claude Code |
| claude-issue-triage | Issues triagen met Claude Code |
| claude | Main CI workflow |
| issue-lifecycle-comment | Lifecycle nudges posten |
| issue-opened-dispatch | Dispatch bij issue creatie |
| lock-closed-issues | Gesloten issues locken |
| log-issue-events | Issue events loggen |
| non-write-users-check | Non-write user PR check |
| remove-autoclose-label | Autoclose label verwijderen bij activiteit |
| sweep | Stale issues opruimen |

### Scripts (8 scripts, 748 regels)

| Script | Taal | Doel |
|--------|------|------|
| gh.sh | Bash | Restricted GitHub CLI wrapper |
| edit-issue-labels.sh | Bash | Labels toevoegen/verwijderen |
| comment-on-duplicates.sh | Bash | Duplicate comments posten |
| auto-close-duplicates.ts | TypeScript | Duplicates auto-sluiten |
| backfill-duplicate-comments.ts | TypeScript | Comments backfillen |
| issue-lifecycle.ts | TypeScript | Lifecycle configuratie |
| lifecycle-comment.ts | TypeScript | Lifecycle comments |
| sweep.ts | TypeScript | Batch issue management |

---

## DEEL 6: CONFIGURATIE & SECURITY

### Permission Levels (3 niveaus)

| Level | Wat mag het | Voorbeeld tools |
|-------|------------|----------------|
| ReadOnly | Alleen lezen | read_file, glob, grep, WebFetch |
| WorkspaceWrite | Lezen + schrijven in workspace | write_file, edit_file, TodoWrite |
| DangerFullAccess | Alles | bash, Agent, Skill, Config |

### Settings Profielen (3 voorbeelden)

**settings-lax.json** — Development:
- Minimale restricties
- Geen plugin marketplaces

**settings-strict.json** — Enterprise:
- Bash approval vereist
- WebSearch/WebFetch geblokkeerd
- Alleen managed hooks en permissions

**settings-bash-sandbox.json** — Sandbox:
- Bash sandboxing verplicht
- Geen netwerk sockets
- Geen local binding
- Geen proxy

---

## DEEL 7: TOTALEN

### Code

| Component | Regels/Modules |
|-----------|---------------|
| Rust crates | 34.601 regels in 11 crates |
| Python/TS subsystemen | 1.370+ modules in 31 subsystemen |
| Plugins | 13 plugins, 350K+ documentatie |
| Tools | 20 built-in + plugin tools |
| Commands | 29 slash commands (Rust) + 207 (referentie) |
| Skills | 10 plugin skills + 20 bundled skills |
| Agents | 15 gespecialiseerde agents |
| Hooks | 5 hook plugins, 5 event types |
| UI Components | 389 React/TSX modules |
| React Hooks | 104 custom hooks |
| Utilities | 564 utility modules |
| Services | 130 service modules |
| GitHub Workflows | 12 Actions |
| Scripts | 8 automation scripts |

### Architectuur Flow

```
User Input
  │
  ├→ LineEditor (input.rs) — tab completion, history
  │
  ├→ SlashCommand::parse() — /help, /commit, /pr, etc.
  │
  └→ ConversationRuntime::turn()
       │
       ├→ API Client (api/) — Claude, Grok, OpenAI
       │
       ├→ Tool Call Loop:
       │   ├→ tools/ — 20 built-in tools
       │   ├→ plugins/ — plugin tools
       │   ├→ hooks/ — PreToolUse/PostToolUse
       │   ├→ bash execution (sandbox.rs)
       │   ├→ file operations (file_ops.rs)
       │   ├→ MCP tools (mcp_stdio.rs)
       │   └→ web tools (WebFetch, WebSearch)
       │
       ├→ Session:
       │   ├→ session.rs — JSON persistence
       │   ├→ compact.rs — token-based pruning
       │   └→ usage.rs — cost tracking
       │
       └→ render.rs — markdown, spinners, output
```

---

*Gecompileerd voor het boek over Claude Code architectuur.*
*Bronnen: claude-code-main (v2.1.88), claw-code-main (Rust rewrite), alle 13 officiële plugins.*
