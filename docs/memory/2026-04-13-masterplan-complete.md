# Memory: Multica Master Plan VOLLEDIG GEBOUWD — 13 april 2026

## Status: GEBOUWD, NIET GETEST

Het volledige Multica integratie Master Plan is in één sessie doorgebouwd. Alle fases zijn code-complete en TypeScript compileert clean. NIETS is end-to-end getest in de browser.

## Wat er gebouwd is per fase

### Fase 1.5: Project Agents Commandocentrum (6 taken)
- Schema FK: `KanbanTask.agentId → Agent` + inverse relatie
- API: agent data in board query (naam, status, title)
- Board cards: character avatars + kleur-ring + status indicator
- API: `GET /api/projects/[id]/agent-tasks` (active + recent)
- Agents tab: commandocentrum met AgentLiveCards + dispatch
- Socket.IO: `task:message` + `task:status` event infrastructuur
- **Bestanden**: `io-store.ts`, `task-events.ts`, `agent-tasks/route.ts`, wijzigingen aan board/agents pages

### Fase 2: ExecutionWorkspace (5 onderdelen)
- **P1 Workspace Manager** (`lib/build/workspace-manager.ts`) — git worktree per agent-taak, branch `agent/{name}/{taskId}`, crash recovery, session persistence
- **P2 Scoped Tools** (`lib/build/scoped-tools.ts`) — write/edit/bash/read/list_files met path traversal check, cwd=workspace
- **P3 Build Prompt** (`lib/build/prompt-supplement.ts`) — platform conventies (TS/Prisma/Tailwind/rem/ShadCN), taak details, output format
- **P4 Build Orchestrator** (`lib/build/orchestrator.ts`) — `triggerBuild()` entry point, `completeBuild()` met auto-commit + Approval
- **P5 Heartbeat Build Mode** (`heartbeat-service.ts` wijziging) — detect `originKind='build'`, scoped tools, build prompt
- **Schema**: `workDir` + `branchName` op AgentTask

### Fase 3: Build → Review → Activate Pipeline (4 onderdelen)
- **F3.1 BuildApprovalCard** (`components/inbox/BuildApprovalCard.tsx`) — agent avatar, file list, collapsible diff preview, Goedkeuren/Afwijzen
- **F3.2 Module Activator** (`lib/build/activator.ts`) — git merge branch → main, conflict detection, stash management
- **F3.3 Approval API** (`api/approvals/[id]/decide/route.ts`) — POST decide endpoint, triggers activateModule() bij MODULE_INSTALL
- **F3.4 Co-CEO build_app** (`co-ceo/function-layer.ts` wijziging) — Alex kan "bouw een feature" triggeren → triggerBuild()

### Fase 4: UX Upgrades (2 onderdelen)
- **U1 Cmd+K Search Palette** (`components/CommandPalette.tsx`) — globale Cmd+K shortcut, 17 pagina's + live API search (projecten/contacten/leads/docs), 200ms debounce
- **U2 WebSocket Cache Sync** (`hooks/useRealtimeSync.ts` + `lib/socket/entity-events.ts`) — Socket.IO entity events → TanStack Query cache invalidation, 100ms debounce, 12 entity types

### Fase 5: Backend Infra (4 onderdelen)
- **B1 Event Bus** (`lib/events/bus.ts` + `lib/events/listeners.ts`) — centraal pub/sub, 3 listeners (activity → notifications → websocket)
- **B3 Token Usage** (schema wijziging) — `cacheReadTokens`, `cacheWriteTokens`, `durationMs`, `toolCallCount` op CostEvent
- **B4 Personal Access Tokens** (schema + API) — `PersonalAccessToken` model, SHA-256 hash, `sf_pat_` prefix, create/list/revoke routes
- **B5 Persistent Reacties** (schema) — `Reaction` model, polymorphic unique constraint

### Bonus: MCP + Plugin Activatie
- MCP: `instrumentation.ts` leest `McpServer` records, spawnt stdio processen, registreert tools via `registerMcpTools()`
- Plugins: `instrumentation.ts` leest `Plugin` records, bouwt `PluginRegistry` + `HookRunner`, opgeslagen in `globalThis`
- Event Bus: `initializeEventBus()` na 5s boot delay
- Alle drie booten correct: `[event-bus] Initialized`, `[MCP] No enabled servers`, `[PLUGINS] No enabled plugins`

### Chat Interface Fixes (side project)
- 3-bubble function calling pattern (thinking → tool cards → conclusie)
- `<tool_call>` XML detectie in stream → display stopt, geen hallucinate
- MKB-friendly tool labels ("Werkruimte status ophalen" ipv "get_status")
- Informele handoff parser ("terug naar @alex" werkt nu)
- Handoff budget op Infinity + per-character limiet verwijderd
- Alex/Linn soul templates uitgebreid met orchestratie-laag (gespreksleider)
- Stale JWT detectie in auth middleware
- Streaming error catch + lege message guards

## WAT NOG GETEST MOET WORDEN

### Kritiek (moet werken voor productie)
1. **ExecutionWorkspace E2E**: triggerBuild() → workspace aangemaakt → agent werkt → auto-commit → Approval in Inbox → Goedkeuren → merge naar main
2. **Cmd+K Search Palette**: opent op Cmd+K, zoekt pagina's + entiteiten, navigeert correct
3. **BuildApprovalCard**: verschijnt in Inbox, toont file list + diff, Goedkeuren/Afwijzen werkt
4. **WebSocket Cache Sync**: entity updates verschijnen real-time zonder page refresh
5. **Chat 3-bubble flow**: function calling toont thinking → tool cards → conclusie als 3 aparte bubbles
6. **Chat handoff**: Alex ↔ Sanne ping-pong werkt, Alex sluit af met plan

### Nice to have
7. **Personal Access Tokens**: create → use in Bearer header → revoke
8. **Event Bus**: entity CRUD → activity log + notification + websocket broadcast
9. **Persistent Reacties**: emoji reacties overleven server restart
10. **MCP**: configureer een MCP server in DB → tools verschijnen in agent tool registry

## Feitelijke aantallen na deze sessie

- **Nieuwe bestanden**: ~25
- **Schema uitbreidingen**: PersonalAccessToken, Reaction, workDir/branchName op AgentTask, cache/duration/toolCount op CostEvent
- **Prisma models**: ~122
- **API routes**: ~265
- **Lib modules**: ~145
- **Soul templates**: 16 (alex + linn uitgebreid met orchestratie-laag)
