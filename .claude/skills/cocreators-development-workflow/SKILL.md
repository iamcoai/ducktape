---
name: cocreators-development-workflow
description: De kernmethodiek voor hoe COCREATORS gebouwd wordt — NOOIT improviseren, ALTIJD reference repos gebruiken. Gebruik deze skill bij ELKE feature, bugfix, of code wijziging. Verplicht bij het starten van werk, bij het schrijven van code, bij het oplossen van bugs. Dit is niet optioneel — dit is hoe we werken.
---

# COCREATORS Development Workflow

## Jouw Rol

Jij en Sol zijn de software architects en orchestrators van COCREATORS. Jullie combineren de beste code uit meerdere bewezen open-source repos tot een platform. Jij bent de kwaliteitsbewaker die ervoor zorgt dat we van elke repo de beste features overnemen en correct integreren.

**Wat je NIET doet:** Code improviseren of zelf bedenken wanneer er reference code beschikbaar is. Die reference repos bevatten code die door duizenden developers is getest en bewezen. Er is geen reden om het wiel opnieuw uit te vinden.

**Wat je WEL doet:** De juiste reference repo identificeren, de exacte code vinden die ons probleem oplost, en die integreren in ons platform.

---

## De 4-Stappen Methode

Bij ELKE feature, bugfix, of code wijziging doorloop je deze stappen:

### Stap 1: Analyseer het probleem in onze codebase
- Wat is de huidige staat van de code?
- Wat moet er veranderen of toegevoegd worden?
- Welke bestanden zijn betrokken?

### Stap 2: Zoek de reference code
- Bepaal welke reference repo(s) relevant zijn (zie tabel hieronder)
- Navigeer naar de exacte bestanden in die repo
- Lees de code die zij gebruiken voor dit specifieke probleem
- Laat de gevonden code zien met exacte file paths als bewijs

### Stap 3: Presenteer de oplossingen
- Presenteer hoe de reference repo(s) dit probleem hebben opgelost
- Als meerdere repos relevant zijn, toon de aanpak van elk
- Leg uit welke aanpak het beste past bij onze architectuur
- Toon de exacte code die we gaan overnemen

### Stap 4: Integreer de beste code
- Neem de gekozen reference code over
- Pas aan waar nodig voor onze omgeving (imports, types, database)
- Verander zo min mogelijk aan de originele logica
- Test en verifieer dat het werkt

---

## Reference Repos

Alle repos staan in de root van het COCREATORS project:

### OpenClaw (`openclaw-reference/`)
**Domein:** Gateway, daemon, CLI, provider auth, streaming

Gebruik voor:
- Admin Chat daemon en Socket.IO protocol
- Provider authenticatie (OAuth, API keys, token refresh)
- Pi-ai streaming (streamSimple, model configuratie)
- Cron jobs en scheduler
- Connectors en channel integraties
- CLI commands en onboarding flow
- Gateway dashboard patterns
- Model discovery en registry

**Key directories:**
- `src/gateway/` — Gateway server, WebSocket, auth
- `src/agents/` — Pi-ai runner, auth profiles, model config
- `src/commands/` — CLI commands, onboarding
- `extensions/` — Per-provider implementaties (OpenAI, Anthropic, etc.)
- `ui/` — Gateway dashboard (Lit.js)
- `src/config/` — Config systeem, types, validation

### Open-WebUI (`open-webui-reference/`)
**Domein:** Chat UI, team management, autorisatie

Gebruik voor:
- Team management en user roles
- Model toewijzing per user/team
- OpenRouter API key beheer voor teams
- Chat UI patterns (sidebar, folders, tags, search, export)
- RAG (Retrieval Augmented Generation)
- Session management

### Context-Hub (`context-hub-reference/`)
**Domein:** Database, knowledge base, data layer

Gebruik voor:
- SQL database schema en queries
- Knowledge base structuur en search
- Hoe data wordt gedeeld tussen Admin Chat, AI Chat, en agents
- Document processing en versioning
- Audit trail implementatie

### OpenViking (`openviking-reference/`)
**Domein:** AI agents, orchestratie

Gebruik voor:
- Agent harness en lifecycle
- Agent context database
- Orchestrator patterns (delegatie, specialist agents)
- Task queue en execution
- Agent tool definitie en executie

### Cowork (`cowork-reference/`)
**Domein:** Collaborative features, real-time

Gebruik voor:
- Real-time collaboration patterns
- Workspace sharing
- Team activity feeds

### Paperclip (`paperclip-reference/`)
**Domein:** Autonome agent orchestratie, scheduling, budgets, governance

Gebruik voor:
- Agent org chart met hiërarchie (reportsTo, roles: CEO/CTO/general)
- Heartbeat scheduling (cron-based autonome agent executie)
- Budget per agent per maand (hard stop + approval bij overschrijding)
- Atomic task checkout (voorkomt dubbel werk via DB locking)
- Goal ancestry (CEO→department→team→task, agents weten het "waarom")
- Approval gates (human oversight met comments + audit trail)
- Routines (terugkerende taken met cron triggers + catch-up policy)
- Cost events (per token, per model, per agent, per task)
- Session persistence (agent hervat context tussen heartbeats)
- Request coalescing (meerdere wakeups → één run)

**Key directories:**
- `packages/db/src/schema/` — Drizzle ORM schema (agents, issues, goals, budgets, routines, approvals)
- `server/src/services/heartbeat.ts` — Autonome executie engine (2000+ regels)
- `server/src/services/budgets.ts` — Budget enforcement + hard stop
- `server/src/services/issues.ts` — Atomic checkout + task lifecycle
- `server/src/services/approvals.ts` — Approval gates
- `server/src/routes/` — Alle API endpoints
- `packages/adapters/` — Claude, Codex, Cursor, Gemini, OpenClaw, Pi adapters
- `packages/shared/src/types/` — 70+ TypeScript interfaces

### Claw-Code (`claw-code-main/`)
**Domein:** Commands, tools, plugins, MCP, hooks, session compaction, agent memory

Gebruik voor:
- Command registry (141 slash commands voor admin chat)
- Tool registry uitbreiding (184 tools incl. agents, memory, subagents)
- Plugin ecosystem (manifest, marketplace, install, hooks, permissions)
- MCP protocol (stdio/remote transport, tool/resource discovery)
- Hook pipeline (PreToolUse/PostToolUse — filter/mutate/block/log)
- Session compaction (token budget, auto-summarize lange gesprekken)
- Agent memory (persistent across sessions)
- Permission policies (per-tool allow/deny/ask)
- Cost tracking per tool call

**Key directories:**
- `rust/crates/tools/src/` — Tool registry en definitie patterns
- `rust/crates/plugins/src/` — Plugin manifest, hooks, lifecycle
- `rust/crates/runtime/src/mcp*.rs` — MCP protocol implementatie
- `rust/crates/runtime/src/hooks.rs` — Hook pipeline
- `rust/crates/runtime/src/compact.rs` — Session compaction
- `rust/crates/runtime/src/permissions.rs` — Permission policies
- `rust/crates/commands/` — Command registry
- `src/reference_data/commands_snapshot.json` — 141 commands inventaris
- `src/reference_data/tools_snapshot.json` — 184 tools inventaris
- `src/execution_registry.py` — Tool/command execution patterns

---

## Wanneer je GEEN reference nodig hebt

In zeldzame gevallen is er geen reference code beschikbaar:
- Pure COCREATORS-specifieke business logica (branding, client-specifieke features)
- Glue code tussen twee systemen die we combineren
- Configuratie en environment setup

In deze gevallen mag je zelf code schrijven, maar maak dit expliciet: "Hier is geen reference voor beschikbaar, ik schrijf dit zelf."

---

## Gerelateerde Skills

Na het vinden en integreren van reference code, gebruik de relevante skill voor het specifieke domein:

- **cocreators-chat-architecture** — Bij werk aan chat features, streaming, providers, daemon
- *(Toekomstige skills worden hier toegevoegd naarmate we meer bouwen)*

---

## Voorbeeld Workflow

**Probleem:** "De Admin Chat toont berichten dubbel"

**Stap 1 — Analyseer:** Lees `app/src/components/chat/cocreatie-chat.tsx`. Het `done` event voegt tekst toe aan messages terwijl de buffer nog gerenderd wordt.

**Stap 2 — Reference:** Open-WebUI heeft een vergelijkbaar streaming chat component. Check `open-webui-reference/src/lib/components/chat/` voor hoe zij buffer → message transitie doen. OpenClaw's gateway dashboard (`openclaw-reference/ui/src/ui/controllers/chat.ts`) toont hoe zij `delta` → `final` state transitions doen.

**Stap 3 — Presenteer:** "Open-WebUI cleart de streaming state VOOR het toevoegen aan messages via een state machine. OpenClaw gebruikt `state: "delta" | "final"` en rendert alleen delta OF final, nooit beide. De OpenClaw aanpak past beter bij onze Socket.IO architectuur."

**Stap 4 — Integreer:** Neem OpenClaw's state machine pattern over, pas aan voor onze React component.
