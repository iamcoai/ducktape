# Multica Integratie — Master Execution Plan

> Eén plan. Alles erin. Elke stap heeft een exact bronbestand uit `multica-reference/` dat je EERST leest, dan vertaalt naar COCREATORS's stack. Geen improvisatie. Reference-first.

## Werkwijze Per Stap

```
1. LEES het Multica bronbestand (exact pad gegeven)
2. BEGRIJP het pattern (functie, types, flow)
3. VERTAAL naar TypeScript/Prisma/Next.js/Socket.IO
4. INTEGREER in het genoemde COCREATORS bestand
5. GEEN vermelding van Multica in runtime code
```

---

## FASE 0: Security (DEZE WEEK — niet onderhandelbaar)

### S1. WebSocket Auth Fix
**Probleem**: `server.ts` accepteert userId uit client payload zonder verificatie.
**Multica bron**: `multica-reference/server/internal/realtime/hub.go` — `HandleWebSocket()` valideert JWT/PAT/cookie bij connection upgrade.
**COCREATORS target**: `app/server.ts` (Socket.IO middleware) + `app/src/lib/socket/server.ts`
**Aanpak**: Lees `hub.go` regels 50-90 (auth bij upgrade). Vertaal naar Socket.IO `io.use()` middleware die JWT uit `multica_auth` cookie parsed via NextAuth. Verwijder `userId` uit client payloads — haal het altijd uit de geverifieerde session.
**Effort**: S

### S2. Secret Redaction
**Probleem**: Agent output kan API keys, tokens, wachtwoorden bevatten.
**Multica bron**: `multica-reference/server/pkg/redact/redact.go` — 11 regex patronen + `Text()` en `InputMap()` functies.
**COCREATORS target**: Nieuw: `app/src/lib/security/redact.ts`. Insert points: `turn-executor.ts` (chat output), `heartbeat-service.ts` (agent output), `agent-execute/route.ts` (kanban agent output).
**Aanpak**: Lees `redact.go` VOLLEDIG. Vertaal elke regex 1:1 naar TypeScript. Exporteer `redactText(input: string): string`. Roep aan op elke plek waar agent output naar DB of Socket.IO gaat.
**Effort**: S

### S3. Socket.IO CORS Whitelist
**Probleem**: `cors: { origin: '*' }` accepteert elke origin.
**Multica bron**: `multica-reference/server/cmd/server/router.go` regels 87-93 — CORS configuratie uit env vars.
**COCREATORS target**: `app/server.ts` lijn 28.
**Aanpak**: Lees router.go CORS setup. Vertaal: `origin: (process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:3000').split(',')`.
**Effort**: S

### S4. HTML Sanitization
**Probleem**: User-generated content (comments, descriptions) wordt ongefilterd opgeslagen.
**Multica bron**: `multica-reference/server/internal/sanitize/html.go` + `html_test.go` — bluemonday UGC policy met code-block preservation.
**COCREATORS target**: Nieuw: `app/src/lib/security/sanitize.ts`. Gebruik `isomorphic-dompurify` (npm). Insert points: alle comment create/update routes, CRM activity create, task description updates.
**Aanpak**: Lees `html.go` voor de whitelist-aanpak en code-block preservation logic. Vertaal naar DOMPurify config met zelfde allowlist.
**Effort**: S

### S5. CSP Headers Verstrengen
**Multica bron**: `multica-reference/server/internal/middleware/csp.go` + `csp_test.go`.
**COCREATORS target**: `app/next.config.ts` headers sectie.
**Aanpak**: Lees `csp.go`. Kopieer de strict policy. Maak een env-switch: dev (`unsafe-eval` voor HMR) vs prod (strict).
**Effort**: S

---

## FASE 1: Agent Reliability

### R1. Task Timeout Sweeper
**Probleem**: Crashed tasks blijven eeuwig in RUNNING.
**Multica bron**: `multica-reference/server/cmd/server/runtime_sweeper.go` — `sweepStaleTasks()` + `sweepStaleRuntimes()` + `reconcileAgentStatus()`.
**COCREATORS target**: Nieuw: `app/src/lib/task-sweeper.ts`. Timer toevoegen in `app/src/instrumentation.ts`.
**Aanpak**: Lees `runtime_sweeper.go` VOLLEDIG (incl. tests in `runtime_sweeper_test.go`). Vertaal de twee sweep functies:
- `sweepStaleTasks()`: RUNNING > 2h → FAILED, QUEUED > 30min → FAILED
- `reconcileAgentStatus()`: agents met status RUNNING maar geen active tasks → IDLE
- Post-sweep: reset stuck kanban tasks (in_progress zonder agent tasks → terug naar todo)
Voeg timer toe in `instrumentation.ts` (elke 60s, na 20s delay).
**Effort**: S

### R2. Task Queue Coalescing
**Probleem**: Duplicate agent tasks voor dezelfde kanban task.
**Multica bron**: `multica-reference/server/pkg/db/queries/agent.sql` — `HasPendingTaskForIssue` query.
**COCREATORS target**: `app/src/lib/task-tracker.ts` (in `createTask()`), `app/src/lib/co-ceo/function-layer.ts` (in `dispatch_agent`).
**Aanpak**: Lees de `HasPendingTaskForIssue` SQL. Vertaal naar Prisma `findFirst({ where: { agentId, kanbanTaskId, status: { in: ['QUEUED','RUNNING'] } } })`. Als exists → skip enqueue, return bestaande task ID.
**Effort**: S

### R3. Concurrency Control
**Probleem**: Geen limiet op parallel draaiende agent tasks.
**Multica bron**: `multica-reference/server/internal/handler/runtime.go` — `ClaimTaskForRuntime()` met `CountRunningTasks` check. `multica-reference/server/internal/daemon/daemon.go` — semaphore `chan struct{}` pattern.
**COCREATORS target**: Schema: `Agent.maxConcurrentTasks Int @default(3)`. Check in `app/src/lib/heartbeat-service.ts`. Global cap in `app/src/instrumentation.ts`.
**Aanpak**: Lees `runtime.go` `ClaimTaskForRuntime` en de semaphore in `daemon.go` pollLoop. Vertaal: per-agent check via Prisma count, global cap via module-level counter.
**Effort**: S-M

### R4. Output Truncation
**Multica bron**: `multica-reference/server/internal/daemon/daemon.go` — zoek naar `8192` of `maxLen` of `truncate`.
**COCREATORS target**: `app/src/lib/task-tracker.ts` in `completeTask()`.
**Aanpak**: `const MAX_OUTPUT = 8192; output = output.slice(0, MAX_OUTPUT)`.
**Effort**: S

### R5. Agent Timeout + Cancellation
**Probleem**: Geen timeout enforcement. cancelTask() update alleen DB, stopt niet de executie.
**Multica bron**: `multica-reference/server/internal/daemon/daemon.go` — `handleTask()` cancellation poller (elke 5s checkt `GetTaskStatus`). Context cancellation bij timeout.
**COCREATORS target**: `app/src/lib/heartbeat-service.ts` (AbortController wrapping), `app/src/lib/agent-dispatch.ts`.
**Aanpak**: Lees `handleTask()` cancellation goroutine. Vertaal: wrap `generateText()` met AbortController + setTimeout(agent.timeoutMs). Parallel: setInterval 5s dat `AgentTask.status` pollt — als CANCELLED → controller.abort().
**Effort**: M

---

## FASE 2: Agent Intelligence

### I1. Session Resumption
**Probleem**: AgentTaskSession model bestaat maar wordt nooit gelezen/geschreven.
**Multica bron**: `multica-reference/server/pkg/db/queries/agent.sql` — `GetLastTaskSession` query. `multica-reference/server/internal/daemon/daemon.go` — `PriorSessionID` + `PriorWorkDir` in claim response + `execenv.Reuse()`.
**COCREATORS target**: `app/src/lib/heartbeat-service.ts` (read session bij start, write bij completion).
**Aanpak**: Lees `GetLastTaskSession` SQL + de session reuse flow in daemon.go. Vertaal: na task checkout → `prisma.agentTaskSession.findFirst({ where: { agentId, taskKey: kanbanTaskId } })`. Als exists → inject vorige output als context prefix. Na completion → upsert session met summary.
**Effort**: M

### I2. Skills Systeem Activeren
**Probleem**: CompanySkill model bestaat, wordt niet runtime-geïnjecteerd.
**Multica bron**: `multica-reference/server/internal/handler/skill.go` — skill CRUD + import. `multica-reference/server/internal/daemon/execenv/context.go` — `writeContextFiles()` skill injection. `multica-reference/server/pkg/db/queries/skill.sql` — `ListAgentSkills`, `AddAgentSkill`.
**COCREATORS target**: Schema: `AgentSkill` M2M junction. Runtime: `app/src/lib/soul/assemble.ts` (inject skill content in system prompt). API: nieuw `app/src/app/api/skills/` routes. UI: skill editor in agents page.
**Aanpak**: Lees `skill.go` voor CRUD pattern. Lees `context.go` `writeContextFiles()` voor hoe skills in de prompt komen. Vertaal: skills worden in-memory geassembleerd als system prompt secties (niet naar disk geschreven).
**Effort**: M

### I3. Comment-Triggered Agent Tasks
**Probleem**: Comments op agent-assigned kanban tasks triggeren geen agent executie.
**Multica bron**: `multica-reference/server/cmd/server/activity_listeners.go` — comment trigger logic met smart suppression. `multica-reference/server/internal/handler/comment.go` — `CreateComment()` trigger checks.
**COCREATORS target**: `app/src/app/api/kanban/tasks/[id]/comments/route.ts` (POST handler).
**Aanpak**: Lees `activity_listeners.go` comment trigger + `commentMentionsOthersButNotAssignee()` + `isReplyToMemberThread()` suppression logic. Vertaal: na comment create, check `task.agentId`. Als set → enqueue AgentTask met `triggerCommentId`. Smart suppression: parse @mentions, skip als gericht aan anderen.
**Effort**: M

### I4. Agent Health Monitoring
**Multica bron**: `multica-reference/server/internal/handler/runtime.go` — `GetRuntimeUsage`, `GetRuntimeTaskActivity`. `multica-reference/server/internal/handler/runtime_ping.go` — health check.
**COCREATORS target**: `app/src/lib/heartbeat-service.ts` (update AgentRuntimeState na elke run). Nieuw: monitoring endpoints + UI.
**Aanpak**: Lees `runtime.go` usage aggregation queries. Vertaal: na elke heartbeat run → upsert AgentRuntimeState met last_active, error count, success rate. Bouw simpel dashboard.
**Effort**: M

---

## FASE 3: UX Upgrades

### U1. Cmd+K Search Palette
**Probleem**: cmdk package + ShadCN Command primitive bestaan maar zijn nooit als dialog gemount.
**Multica bron**: `multica-reference/packages/views/search/search-command.tsx` — complete search command implementation. `multica-reference/packages/core/search/search-store.ts` — Zustand store.
**COCREATORS target**: Nieuw: `app/src/components/CommandPalette.tsx`. Mount in `app/src/components/layout/client-layout.tsx`.
**Aanpak**: Lees `search-command.tsx` VOLLEDIG. Kopieer de structuur: Pages tier (statische nav) + Issues tier (API search) + Projects tier. Vertaal: gebruik COCREATORS's bestaande `Command` primitive uit `components/ui/command.tsx`. Voeg `useSearchStore` toe. Bind Cmd+K listener.
**Effort**: M

### U2. WebSocket → Cache Sync
**Probleem**: Entity updates via 3s polling ipv real-time.
**Multica bron**: `multica-reference/packages/core/realtime/use-realtime-sync.ts` — de complete WS-to-cache bridge. `multica-reference/packages/core/types/events.ts` — 56 event types.
**COCREATORS target**: Nieuw: `app/src/hooks/useRealtimeSync.ts`. Server: `app/src/lib/socket/server.ts` (entity event emissions toevoegen).
**Aanpak**: Lees `use-realtime-sync.ts` VOLLEDIG. Kopieer het pattern: prefix-based invalidation (100ms debounced) + specifieke handlers voor direct cache manipulation. Vertaal Socket.IO events ipv raw WebSocket. Server-side: emit events bij entity CRUD in API routes.
**Effort**: M

### U3. Optimistic Mutations
**Multica bron**: `multica-reference/packages/core/issues/hooks.ts` — `useUpdateIssue()` met onMutate/onError/onSettled pattern.
**COCREATORS target**: Alle 17 `useMutation` call sites in `app/src/`.
**Aanpak**: Lees `useUpdateIssue` als template. Maak een `createOptimisticMutation()` helper die het cancel/snapshot/apply/rollback/invalidate pattern automatiseert. Apply op de belangrijkste mutations eerst (issue status, priority, assignee).
**Effort**: M

### U4. Issues Board View
**Multica bron**: `multica-reference/packages/views/issues/components/board-view.tsx` — DnD Kit kanban board. `multica-reference/packages/core/issues/stores/view-store.ts` — view mode persistence.
**COCREATORS target**: `app/src/app/issues/page.tsx` (board/list toggle toevoegen).
**Aanpak**: Lees `board-view.tsx` voor het DnD Kit column layout + card pattern. COCREATORS heeft al een werkend kanban board in `/projects/[id]/board/` — hergebruik die componenten. Voeg een view toggle toe (board/list) met persistence via Zustand store.
**Effort**: M

### U5. Batch Operations
**Multica bron**: `multica-reference/packages/views/issues/components/list-view.tsx` — multi-select. `multica-reference/packages/core/issues/stores/selection-store.ts` — selection state. `multica-reference/packages/core/issues/hooks.ts` — `useBatchUpdateIssues`, `useBatchDeleteIssues`.
**COCREATORS target**: `app/src/app/issues/page.tsx`, nieuw: selection store + batch API endpoints.
**Aanpak**: Lees `selection-store.ts` + batch hooks. Vertaal: Zustand store met Set<string> voor selected IDs. Batch API: `POST /api/kanban/tasks/batch-update` met Prisma `$transaction`. UI: checkbox per row + action bar.
**Effort**: M

### U6. My Issues Page
**Multica bron**: `multica-reference/packages/views/my-issues/my-issues-page.tsx`.
**COCREATORS target**: Nieuw: `app/src/app/my-issues/page.tsx` of tabs in bestaande `/issues`.
**Aanpak**: Lees `my-issues-page.tsx`. COCREATORS's `queryKeys.ts` heeft al `listAssignedToMe`, `listMineByMe`, `listTouchedByMe` keys — de API is klaar. Bouw de UI.
**Effort**: S-M

---

## FASE 4: Backend Infra

### B1. Event Bus
**Probleem**: Notificaties/activity worden ad-hoc aangemaakt, niet centraal.
**Multica bron**: `multica-reference/server/internal/events/bus.go` — `Bus` struct met Subscribe/Publish. `multica-reference/server/cmd/server/listeners.go` — listener registratie. `multica-reference/server/cmd/server/subscriber_listeners.go`, `activity_listeners.go`, `notification_listeners.go`.
**COCREATORS target**: Nieuw: `app/src/lib/events/bus.ts`, `app/src/lib/events/listeners/`.
**Aanpak**: Lees `bus.go` voor het synchrone pub/sub pattern. Lees alle drie listener files voor de event→side-effect mappings. Vertaal naar TypeScript EventEmitter met type-safe events. Registreer listeners: subscriber → activity → notification (volgorde kritiek).
**Effort**: L

### B2. Subscriber/Watcher System
**Multica bron**: `multica-reference/server/cmd/server/subscriber_listeners.go` — auto-subscribe op create/update/comment. `multica-reference/server/internal/handler/subscriber.go` — subscribe/unsubscribe endpoints.
**COCREATORS target**: Schema: `Subscriber` model. API: subscribe/unsubscribe routes. Listeners: auto-subscribe bij interactie.
**Aanpak**: Lees `subscriber_listeners.go` voor de auto-subscribe triggers. Lees `subscriber.go` voor de API. Vertaal naar Prisma model + Next.js routes + event bus listeners.
**Effort**: M

### B3. Per-Task Token Usage
**Probleem**: Meeste AI calls worden niet getracked.
**Multica bron**: `multica-reference/server/pkg/db/queries/task_usage.sql` — upsert per (task, provider, model). `multica-reference/server/internal/handler/daemon.go` — `ReportTaskUsage()`.
**COCREATORS target**: `app/src/lib/heartbeat-service.ts` (track na elke generateText), `app/src/lib/soul/turn-executor.ts` (track na elke streamText).
**Aanpak**: Lees `task_usage.sql` upsert pattern. Vertaal: na elke Vercel AI SDK call → `result.usage` uitlezen → CostEvent create met exacte token counts. Voeg `cacheReadTokens` en `cacheWriteTokens` toe aan CostEvent schema.
**Effort**: M

### B4. Personal Access Tokens
**Multica bron**: `multica-reference/server/internal/handler/personal_access_token.go` — create (SHA-256 hash), list (prefix only), revoke. `multica-reference/server/internal/middleware/auth.go` — PAT lookup in Bearer header.
**COCREATORS target**: Schema: `PersonalAccessToken` model. API: CRUD routes. Middleware: Bearer token check.
**Aanpak**: Lees `personal_access_token.go` voor het hash-on-create, store-prefix, lookup-by-hash pattern. Vertaal naar Prisma + crypto.createHash('sha256').
**Effort**: M

### B5. Persistent Emoji Reacties
**Probleem**: Chat reacties leven in-memory, overleven geen restart.
**Multica bron**: `multica-reference/server/internal/handler/reaction.go` + `issue_reaction.go` — polymorphic reactions met unique constraint.
**COCREATORS target**: Schema: `Reaction` model. Migreer in-memory store in `socket/server.ts` naar DB writes.
**Aanpak**: Lees `reaction.go` voor het polymorphe (entityType, entityId, actorType, actorId, emoji) pattern. Vertaal naar Prisma model met `@@unique([entityType, entityId, actorType, actorId, emoji])`.
**Effort**: M

---

## FASE 5: Agents als Platform Bouwers

### P1. Workspace Manager
**Multica bron**: `multica-reference/server/internal/daemon/repocache/cache.go` — `CreateWorktree()` met git worktree add, branch naming (`agent/{name}/{taskID}`), exclude patterns.
**COCREATORS target**: Nieuw: `app/src/lib/build/workspace-manager.ts`.
**Aanpak**: Lees `cache.go` `CreateWorktree()` VOLLEDIG (regels 283-376). Vertaal de git worktree add + branch naming + exclude patterns naar `child_process.exec()` calls. Pad: `app/build-workspaces/{slug}/`.
**Effort**: M

### P2. Scoped Tool Handlers
**Multica bron**: `multica-reference/server/internal/daemon/execenv/execenv.go` — environment setup met cwd scoping.
**COCREATORS target**: Nieuw: `app/src/lib/build/scoped-tools.ts`.
**Aanpak**: Lees `execenv.go` voor hoe de daemon de agent's cwd scoped. Vertaal: override alle TOOL_HANDLERS met cwd=workspace pad. Voeg `write_file` + `edit_file` toe (bestaat al in `tools/executor.ts`, kopieer die handlers met path traversal check).
**Effort**: M

### P3. Build Prompt Supplement
**Multica bron**: `multica-reference/server/internal/daemon/execenv/runtime_config.go` — `buildMetaSkillContent()` genereert de CLAUDE.md template.
**COCREATORS target**: Nieuw: `app/src/lib/build/prompt-supplement.ts`.
**Aanpak**: Lees `runtime_config.go` `buildMetaSkillContent()` VOLLEDIG. Vertaal de structuur (Agent Identity, Available Commands, Repos, Workflow, Skills, Mentions, Output format). Pas aan voor COCREATORS: platform conventies, voorbeeld app code, build-manifest.json schema.
**Effort**: M

### P4. Build Orchestrator
**Multica bron**: `multica-reference/server/internal/service/task.go` — `EnqueueTaskForIssue()` flow (create task + link to issue + set priority).
**COCREATORS target**: Nieuw: `app/src/lib/build/orchestrator.ts`.
**Aanpak**: Lees `task.go` `EnqueueTaskForIssue()` voor de complete task creation flow. Vertaal: triggerBuild() → create PlatformModule + AgentTask + ExecutionWorkspace, link ze, wake heartbeat.
**Effort**: L

### P5. Heartbeat Build Mode
**Multica bron**: `multica-reference/server/internal/daemon/daemon.go` — `runTask()` (regels 875-1052) voor de volledige execution environment setup.
**COCREATORS target**: Wijzig: `app/src/lib/heartbeat-service.ts` (detect originKind='build', use scoped tools).
**Aanpak**: Lees `runTask()` voor de flow: env setup → inject config → launch agent → drain messages → report result. Vertaal het `if (originKind === 'build')` branch in de heartbeat service.
**Effort**: M

### P6. Module Activator
**Multica bron**: Geen direct equivalent — Multica heeft geen module installatie post-review. DIT is waar COCREATORS beter is.
**COCREATORS target**: Nieuw: `app/src/lib/build/activator.ts`.
**Aanpak**: Gebruik COCREATORS's eigen `module-system.ts` als basis. `activateModule()` → copy files, apply schema, create AppToggle, create ModuleVersion, cleanup workspace.
**Effort**: L

### P7. Approval + UI voor Build Results
**Multica bron**: Geen equivalent (Multica heeft geen approval gate).
**COCREATORS target**: Wijzig: `app/src/lib/paperclip-native.ts` (herken `module_install` type). Nieuw: `app/src/components/inbox/BuildApprovalCard.tsx`.
**Aanpak**: Extend het bestaande Approval framework. Voeg `module_install` toe als type. BuildApprovalCard toont file list + schema changes + diff preview.
**Effort**: M

### P8. Co-CEO build_app Function
**COCREATORS target**: Wijzig: `app/src/lib/co-ceo/function-layer.ts`.
**Aanpak**: Voeg `build_app` toe aan OVERLAY_FUNCTIONS (inbox action). Executor roept `triggerBuild()` aan.
**Effort**: S

---

## MCP + Plugin Activatie (Bonus)

### X1. MCP Server Startup
**Probleem**: McpServerManager code werkt maar wordt nergens gestart.
**Multica bron**: Niet van toepassing (Multica gebruikt geen MCP).
**COCREATORS target**: `app/src/instrumentation.ts` (boot-time MCP startup). Lees `app/src/lib/mcp/index.ts` `registerMcpTools()`.
**Aanpak**: Bij server boot: lees McpServer records uit DB, instantieer McpServerManager per server, roep registerMcpTools() aan. Agents krijgen automatisch MCP tools.
**Effort**: M

### X2. Plugin Runtime Loading
**Probleem**: PluginRegistry + HookRunner bestaan als code maar worden nergens geconstrueerd.
**COCREATORS target**: `app/src/lib/plugins/index.ts` (PluginRegistry instantiatie).
**Aanpak**: Bij server boot: lees Plugin records (enabled=true), parse manifests, construeer PluginRegistry, registreer hooks.
**Effort**: M

---

## Totaal Overzicht

| Fase | Items | Focus | Geschatte Effort |
|------|-------|-------|-----------------|
| **Fase 0** | S1-S5 | Security fixes | 5x S = 1 sessie |
| **Fase 1** | R1-R5 | Agent reliability | 3x S + 1x S-M + 1x M = 1-2 sessies |
| **Fase 2** | I1-I4 | Agent intelligence | 4x M = 2 sessies |
| **Fase 3** | U1-U6 | UX upgrades | 5x M + 1x S-M = 3 sessies |
| **Fase 4** | B1-B5 | Backend infra | 1x L + 4x M = 2-3 sessies |
| **Fase 5** | P1-P8 | Agents als bouwers | 2x L + 5x M + 1x S = 3-4 sessies |
| **Bonus** | X1-X2 | MCP + Plugins | 2x M = 1 sessie |

**Totaal: ~35 items, ~13-16 sessies**

## Volgorde (Kritisch Pad)

```
FASE 0 (Security) ──→ FASE 1 (Reliability) ──→ FASE 2 (Intelligence)
                                                        │
                                               FASE 5 (Builders) ←── hangt af van R1, R2, R3
                                                        │
FASE 3 (UX) ── parallel met Fase 2                     │
                                                        │
FASE 4 (Infra) ── parallel met Fase 3                  │
                                                        │
Bonus (MCP/Plugins) ── na Fase 5                       │
```

Fase 0 en 1 zijn sequentieel (security eerst, dan reliability).
Fase 2, 3, 4 kunnen grotendeels parallel.
Fase 5 hangt af van R1 (sweeper), R2 (coalescing), R3 (concurrency) uit Fase 1.
Bonus is onafhankelijk maar heeft pas waarde na Fase 5.
