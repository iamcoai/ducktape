# Memory: Multica Integratie + Dev Team — 13 april 2026

## Context

Chris gaf opdracht om het Multica platform (github.com/multica-ai/multica) volledig te analyseren en de beste patronen te integreren in COCREATORS. Dit werd een 3-fase operatie:

1. **Fase A: Analyse** — 6 parallelle agents analyseerden de hele Multica codebase (828 files, Go backend + Next.js frontend + monorepo). Resultaat: 10 documentatie bestanden in `docs/multica/`.
2. **Fase B: Gap Analyse** — 4 parallelle agents vergeleken Multica vs COCREATORS op agent system, frontend, backend, en workflow integratie. Vervolgens 3 agents met het "agents als bouwers" perspectief. Resultaat: `MASTER-PLAN-V3.md`.
3. **Fase C: Implementatie** — Security fixes, agent reliability, dev team characters, tool permissions, orchestratie flow.

## Wat Er Gebouwd Is

### Multica Reference
- `multica-reference/` — volledige repo clone (828 files, 52MB)
- `docs/multica/README.md` — master index
- `docs/multica/01-architecture.md` t/m `10-coding-standards.md` — 10 hoofdstukken
- `docs/multica/INTEGRATION-PLAN.md` — V1 (feature-centric)
- `docs/multica/INTEGRATION-PLAN-V2.md` — V2 (agents als bouwers)
- `docs/multica/MASTER-PLAN-V3.md` — V3 (AI team organisatie als fundament)
- `docs/multica/MASTER-PLAN.md` — Technisch execution plan met exacte Multica bronbestanden per stap

### Fase 0: Security (5 items — GEDAAN)

**S1: WebSocket Auth** — `app/server.ts`
- Socket.IO `io.use()` middleware die NextAuth JWT uit cookie decodeert
- `socket.data.authenticatedUserId` wordt gezet vanuit geverifieerde token
- `app/src/lib/socket/server.ts` leest userId uit `socket.data.authenticatedUserId`, NOOIT uit client payload
- Salt fix: NextAuth v5 gebruikt cookie naam als salt voor JWE decrypt (`authjs.session-token`)
- **Getest**: client connected succesvol, chat message processing werkt, Victor antwoordde

**S2: Secret Redaction** — `app/src/lib/security/redact.ts` (93 regels)
- 11 regex patronen 1:1 geport van `multica-reference/server/pkg/redact/redact.go`
- AWS keys, OpenAI/Anthropic keys, GitHub/Slack/GitLab tokens, JWTs, Bearer tokens, PEM keys, connection strings, generic KEY=/SECRET= patterns, home directory paden
- Gehookt in: `turn-executor.ts` (na stripToolCalls), `heartbeat-service.ts` (na agent output)
- Export: `redactText(s: string): string` + `redactMap(m: Record): Record`

**S3: CORS Whitelist** — `app/server.ts`
- `cors: { origin: allowedOrigins, credentials: true }` ipv `origin: '*'`
- `allowedOrigins` uit `CORS_ALLOWED_ORIGINS` env var, default `http://localhost:3000`

**S4: HTML Sanitization** — `app/src/lib/security/sanitize.ts` (87 regels)
- `sanitize-html` package met code-block preservation (pattern van Multica's `html.go`)
- Stript script/iframe/object/embed/style/on* handlers
- `data-href` beperkt tot `^https?://`
- Export: `sanitizeContent(input: string): string`

**S5: CSP Headers** — `app/next.config.ts`
- Dev/prod split: prod = strict (`frame-ancestors 'none'`, `object-src 'none'`, geen `unsafe-eval`), dev = permissief voor HMR
- Pattern van Multica's `csp.go`

### Fase 1: Agent Reliability (5 items — GEDAAN)

**R1: Task Timeout Sweeper** — `app/src/lib/task-sweeper.ts` (122 regels)
- Draait elke 60s via timer in `instrumentation.ts` (20s delay na boot)
- RUNNING > 2h → FAILED + error "Task timeout exceeded (2h)"
- QUEUED met checkout lock > 30min → FAILED + error "Stale queued task"
- Reconcileert agent status: RUNNING zonder active tasks → IDLE
- Pattern van Multica's `runtime_sweeper.go`
- **Getest**: stuck task (3h oud) werd geforce-failed, agent status reconciled naar IDLE

**R2: Task Queue Coalescing** — `app/src/lib/task-tracker.ts`
- Guard in `createTask()`: checkt `findFirst({ where: { agentId, kanbanTaskId, status: in ['QUEUED','RUNNING'] } })`
- Als exists → skip enqueue, return bestaande task ID
- Pattern van Multica's `HasPendingTaskForIssue` SQL query

**R3: Concurrency Control** — `app/src/lib/heartbeat-service.ts` + `app/prisma/schema.prisma`
- `Agent.maxConcurrentTasks Int @default(3)` op schema
- Check in `_executeHeartbeatRun()`: `count({ where: { agentId, status: 'RUNNING' } })` vs `agent.maxConcurrentTasks`
- Als op capaciteit → skip, log "at capacity (X/Y)"
- Pattern van Multica's `ClaimTask()` in `task.go`

**R4: Output Truncation** — `app/src/lib/task-tracker.ts`
- `MAX_TASK_OUTPUT = 8192` in `completeTask()`
- `output.slice(0, MAX_TASK_OUTPUT)`

**R5: Agent Timeout + Cancellation** — `app/src/lib/heartbeat-service.ts`
- `AbortController` wrapping rond `generateText()` met 2h timeout via `setTimeout`
- Cancellation polling: `setInterval` elke 5s checkt `AgentTask.status` — als CANCELLED → `controller.abort()`
- Pattern van Multica's daemon.go cancellation goroutine (regels 799-832)

### Dev Team: 4 Nieuwe AI Medewerkers (GEDAAN)

**Soul Templates** (in `/soul/characters/`):
- `ravi.md` (149 regels) — Product Owner, De Scopebewaker. Booking.com/Adyen/MessageBird/Miro achtergrond. MVP-first denken, taak-decompositie, scope bewaking.
- `daan.md` (151 regels) — Frontend Developer, De Pixelperfectionist. Coolblue/Backbase/Bux/Framer. React/Tailwind/responsive/accessibility.
- `eva.md` (149 regels) — Backend Developer, De Systeemdenker. Exact Online/Mollie/Picnic/Bunq. Prisma/API routes/database/Zod validation.
- `nina.md` (151 regels) — QA Engineer, De Bugvinder. Bol.com/Just Eat Takeaway/Guerrilla Games/ABN AMRO. Browser testing/edge cases/GO-NO-GO.

**Character Wiring**:
- `app/src/lib/onboard/team.ts` — `DEV_TEAM: Specialist[]` array met 4 entries + kleuren
- `app/src/lib/chat/character-routing.ts` — `ALL_CHARACTERS` bevat 16 characters (12 + 4)
- `app/src/lib/soul/types.ts` — `CharacterId` union bevat `ravi | daan | eva | nina`
- `app/src/lib/soul/assemble.ts` — warmTemplateCache laadt 16/16, CHARACTER_TOOL_SETS per rol
- `app/src/app/chat/page.tsx` — DEV_TEAM in ALL_CHARACTERS
- `app/src/components/dashboard/dashboard-content.tsx` — DEV_TEAM in ALL_CHARACTERS
- `app/src/app/agents/team/[characterId]/page.tsx` — DEV_TEAM in ALL
- `app/src/app/agents/page.tsx` — DEV_TEAM in ALL_CHARACTERS

**Agent DB Records** (geseed via script):
- Ravi: `cmnwz3p6f000148kuf1oh50kc`
- Daan: `cmnwz3p6h000348kucvl7gkja`
- Eva: `cmnwz3p6i000548kubmyf6thf`
- Nina: `cmnwz3p6j000748kuypl1cu4o`
- Alle met `heartbeatEnabled: false`, `maxConcurrentTasks: 3`, model `anthropic/claude-sonnet-4-20250514`

**Dev Team Kleuren**:
- Ravi: dominant `#FF6B35`, secondary `#FFA07A`, accent `#2196F3`
- Daan: dominant `#06B6D4`, secondary `#22D3EE`, accent `#F43F5E`
- Eva: dominant `#8B5CF6`, secondary `#A78BFA`, accent `#10B981`
- Nina: dominant `#EF4444`, secondary `#FCA5A5`, accent `#FBBF24`

### Fase 1B: Rol-Specifieke Tool Sets (GEDAAN)

**In `app/src/lib/soul/assemble.ts`**:
- `CHARACTER_TOOL_SETS: Record<CharacterId, string[]>` — definieert exact welke tools elke character mag gebruiken
- `buildPlatformCapabilitiesSection()` toont ALLEEN de tools uit de character's set
- `getCharacterAllowedTools()` geexporteerd voor runtime enforcement

**In `app/src/lib/soul/turn-executor.ts`**:
- Tool permission enforcement: `if (!allowedTools.includes(call.name))` → blocked + foutmelding
- Import van `getCharacterAllowedTools` uit assemble.ts

**Tool Sets per rol**:
- Alex/Linn (CEO): alle tools
- Ravi (PO): create_task, list_tasks, list_projects, dispatch_agent, get_status, search_knowledge
- Daan (Frontend): list_tasks, update_task_status, search_knowledge, get_status
- Eva (Backend): list_tasks, update_task_status, search_knowledge, get_status
- Nina (QA): list_tasks, update_task_status, create_task, get_status, search_knowledge
- Business team: domein-specifieke subsets

### AgentLiveCard Component (GEDAAN — niet gemount)

**`app/src/components/AgentLiveCard.tsx`** (355 regels):
- Fortnite glass card design met character kleuren
- Character portret (rounded rectangle met pulse ring als active)
- Gradient top accent bar per character
- Header: avatar + spinner + naam + elapsed time + tool count + Stop knop
- Collapsible timeline: tool_use (met expand voor input JSON), tool_result (truncated preview), thinking (italic), text, error
- Status-aware: QUEUED (wacht...), RUNNING (elapsed timer), SUCCEEDED (groen check), FAILED (rood X)
- Stop knop met cancelling state
- **Nog niet gemount** op een pagina — dat is de volgende stap

### Orchestratie Flow (GETEST)

**Ravi → Eva dispatch bewezen**:
1. Chris vraagt Ravi in chat: "Dispatch Eva voor het PoC Prisma schema"
2. Ravi roept `dispatch_agent("Eva", "bouw het Offerte Prisma schema als proof of concept")` aan
3. Systeem vindt Eva in de Agent DB
4. AgentTask (QUEUED) + Approval (PENDING) aangemaakt
5. Inbox toont: "Eva · Agent Opdracht · bouw het Offerte Prisma schema als proof of concept · Goedkeuren/Afwijzen"
6. Server log: `[turn-executor] ravi tool calls (loop 1): dispatch_agent` + `[overlay] INBOX: dispatch_agent Eva "bouw het Offerte Prisma schema als proof of concep" → Approval cmnwz49r`

**Ravi's PO-gedrag bewezen**:
- 3 tool calls (get_status, list_projects, list_tasks) voordat hij antwoordt
- Pushte terug op directe implementatie: "Dat is hoe je scope creep krijgt"
- Bood compromis: "micro-PRD van 1 uur" of "PoC maar dan STOPPEN"

**Daan → Ravi handoff bewezen**:
- Daan schreef component architectuur (OfferteWizard)
- Handoff naar Ravi: "er is nog geen PRD"
- Ravi kwam terug: "STOP met bouwen totdat ik user stories + acceptatiecriteria heb"

**Eva schema design bewezen**: Complete Prisma schema met Offerte, OfferteItem, OfferteStatus enum, money in cents, cascade deletes.

**Nina QA plan bewezen**: Happy path + 12 edge cases + browser test checklist + responsive testing + PDF edge cases + "eerst @ravi de PRD laten afmaken".

## Wat OPEN Staat (Volgende Sessie)

### EERSTE STAP — Besloten met Chris op 13 april:

**Project Agents Tab = Het Commandocentrum**

Chris besloot: geen nieuwe pagina. De bestaande `/projects/[id]/agents/` tab wordt geupgraded tot de plek waar je meekijkt wat het AI team doet. Samen met character assignees op het kanban board.

Concrete taken:
1. **`/projects/[id]/agents/page.tsx`** upgraden — nu is het een simpele agent picker. Moet worden: AgentLiveCards per actief werkende character, dispatch knop, voortgang per character
2. **`/projects/[id]/board/page.tsx`** upgraden — kanban kaarten krijgen character avatar + status indicator als een AI medewerker is toegewezen
3. **`AgentLiveCard.tsx`** monteren in de Agents tab (component bestaat al, 355 regels)
4. **Socket.IO `task:message` events** toevoegen in `server.ts` zodat de timeline LIVE streamt
5. **Polymorphic assignee** op KanbanTask — `assigneeAgentId` FK naar Agent zodat characters op kaarten staan
6. Multica broncode voor live card: `multica-reference/packages/views/issues/components/agent-live-card.tsx`
7. Multica broncode voor assignee op board: polymorphic `assignee_type + assignee_id` pattern

De flow: Inbox = goedkeuringen. AI Assistenten pagina = overzicht van alle 16 characters. Projecten/Agents = waar het werk gebeurt en je meekijkt.

### Daarna volgens MASTER-PLAN-V3.md:

**Fase 2: ExecutionWorkspace Activatie**
- `app/src/lib/build/workspace-manager.ts` — git worktree provisioning
- `app/src/lib/build/scoped-tools.ts` — write_file/edit_file/bash met cwd scoping naar workspace
- `app/src/lib/build/prompt-supplement.ts` — build-specifiek system prompt
- Heartbeat service aanpassing: detect `originKind='build'`, use scoped tools
- Pattern: Multica `server/internal/daemon/execenv/execenv.go` + `repocache/cache.go`

**Fase 3: Build → Review → Activate Pipeline**
- `app/src/lib/build/orchestrator.ts` — triggerBuild() entry point
- `app/src/lib/build/activator.ts` — post-approval module installatie
- `module_install` Approval type + BuildApprovalCard
- Co-CEO `build_app` function
- Dynamic AppToggle sync

**Fase 1C (deferred): AgentLiveCard Mounting**
- Mount AgentLiveCard op Automatische Taken pagina
- Mount op Inbox (naast approval cards)
- Socket.IO `task:message` events toevoegen zodat timeline LIVE streamt
- Multica broncode voor dit: `multica-reference/packages/views/issues/components/agent-live-card.tsx` (708 regels)

**UX Upgrades (uit MASTER-PLAN.md)**:
- U1: Cmd+K Search Palette (cmdk exists, never mounted)
- U2: WebSocket → Cache Sync (useRealtimeSync hook)
- U3: Optimistic Mutations (2 of 17)
- U4: Issues Board View (kanban op /issues)
- U5: Batch Operations
- U6: My Issues Page

**Backend Infra**:
- B1: Event Bus (centraal dispatch)
- B2: Subscriber/Watcher System
- B3: Per-Task Token Usage
- B4: Personal Access Tokens
- B5: Persistent Emoji Reacties

## Feitelijke Aantallen (13 april 2026)

- **Prisma models**: ~118 (in 2696 regels schema)
- **API routes**: 259
- **Pages**: 82
- **Components**: 114 (incl. nieuwe AgentLiveCard)
- **Lib modules**: 134 (incl. security/redact, security/sanitize, task-sweeper)
- **Soul templates**: 16 (12 business + 4 dev team)
- **AI Medewerkers**: 16 characters, 17 Agent DB records
- **Reference repos**: 10 (incl. nieuwe multica-reference/)

## Kritieke Bestanden

| File | Wat het doet | Sessie-wijzigingen |
|------|-------------|-------------------|
| `app/server.ts` | Custom Next.js + Socket.IO server | S1 (WebSocket auth middleware) + S3 (CORS whitelist) |
| `app/src/lib/socket/server.ts` | Chat handlers | S1 (userId uit authenticatedUserId) |
| `app/src/lib/security/redact.ts` | Secret redaction | S2 (NIEUW, 11 patronen) |
| `app/src/lib/security/sanitize.ts` | HTML sanitization | S4 (NIEUW) |
| `app/next.config.ts` | Next.js config | S5 (CSP dev/prod split) |
| `app/src/lib/task-sweeper.ts` | Stale task cleanup | R1 (NIEUW) |
| `app/src/instrumentation.ts` | Cron timers | R1 (sweeper timer toegevoegd) |
| `app/src/lib/task-tracker.ts` | Task lifecycle | R2 (coalescing guard) + R4 (truncation) |
| `app/src/lib/heartbeat-service.ts` | Agent execution | R3 (concurrency check) + R5 (AbortController + cancel poll) + S2 (redact hook) |
| `app/prisma/schema.prisma` | Data model | R3 (maxConcurrentTasks op Agent) |
| `app/src/lib/onboard/team.ts` | Character roster | DEV_TEAM array (4 characters) |
| `app/src/lib/soul/types.ts` | CharacterId union | 4 nieuwe IDs |
| `app/src/lib/soul/assemble.ts` | Soul prompt assembly | CHARACTER_TOOL_SETS + getCharacterAllowedTools + 16 characters in cache |
| `app/src/lib/soul/turn-executor.ts` | Chat execution | Tool permission enforcement + S2 redact hook |
| `app/src/lib/co-ceo/function-layer.ts` | Function calling | Notification removes (S1 fix) |
| `app/src/components/AgentLiveCard.tsx` | Live agent monitoring | NIEUW (355 regels, niet gemount) |
| `soul/characters/ravi.md` | PO soul template | NIEUW |
| `soul/characters/daan.md` | Frontend dev soul template | NIEUW |
| `soul/characters/eva.md` | Backend dev soul template | NIEUW |
| `soul/characters/nina.md` | QA soul template | NIEUW |

## Multica Reference Locaties (voor volgende sessie)

| Pattern | Multica Bestand | COCREATORS Target |
|---------|----------------|----------------|
| Git worktree provisioning | `server/internal/daemon/repocache/cache.go` CreateWorktree() | `lib/build/workspace-manager.ts` (nog niet gebouwd) |
| Scoped execution environment | `server/internal/daemon/execenv/execenv.go` | `lib/build/scoped-tools.ts` (nog niet gebouwd) |
| Runtime config template | `server/internal/daemon/execenv/runtime_config.go` buildMetaSkillContent() | `lib/build/prompt-supplement.ts` (nog niet gebouwd) |
| Task enqueue flow | `server/internal/service/task.go` EnqueueTaskForIssue() | `lib/build/orchestrator.ts` (nog niet gebouwd) |
| Agent live card UI | `packages/views/issues/components/agent-live-card.tsx` (708 regels) | `components/AgentLiveCard.tsx` (gebouwd, niet gemount) |
| WS → cache sync | `packages/core/realtime/use-realtime-sync.ts` | `hooks/useRealtimeSync.ts` (nog niet gebouwd) |
| Cmd+K search | `packages/views/search/search-command.tsx` | `components/CommandPalette.tsx` (nog niet gebouwd) |
| Optimistic mutations | `packages/core/issues/hooks.ts` useUpdateIssue() | Alle 17 useMutation sites |
