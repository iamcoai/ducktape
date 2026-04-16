# Multica → COCREATORS Master Integratie Plan

> Resultaat van 4 parallelle deep-dive gap analyses op agent system, frontend/UX, backend/infra, en workflow integratie.

## Executieve Samenvatting

Multica is een issue-tracker met daemon-based CLI agent execution. COCREATORS is een AI-native workspace met in-process chat-first agents, Soul System characters, en Odoo business apps. De twee overlappen op **agent task lifecycle** maar divergeren op execution model en interaction model.

**Wat Multica levert voor COCREATORS:** 5 concrete mechanismen die COCREATORS mist of zwak heeft — niet een architectuurmigratie.

**Wat COCREATORS al beter heeft:** Soul System (12 characters), multi-character team chat, function calling (16 tools), Co-CEO overlay, Human-in-the-Loop inbox, Company Wiki, CRM Attio spreadsheet, Odoo business apps, Fortnite design system.

---

## KRITIEKE SECURITY GAPS (Direct Fixen)

Deze gaps zijn security vulnerabilities, geen features. Moeten ASAP.

| # | Gap | Ernst | Effort | Bron |
|---|-----|-------|--------|------|
| S1 | **WebSocket auth bypass** — Socket.IO `chat:join` accepteert userId uit client payload zonder JWT verificatie | KRITIEK | S | backend-infra #20 |
| S2 | **Secret redaction ontbreekt** — agent output kan API keys, tokens, wachtwoorden lekken naar DB + WebSocket | KRITIEK | S | agent-system #9, backend-infra #6 |
| S3 | **Socket.IO CORS `origin: '*'`** — elke website kan WebSocket verbinding opzetten | KRITIEK | S | backend-infra #9 |
| S4 | **CSRF bescherming ontbreekt** — state-changing requests kwetsbaar via cookie auth | HOOG | M | backend-infra #8 |
| S5 | **HTML sanitization ontbreekt** — XSS risico in comments/descriptions | HOOG | S | backend-infra #14 |
| S6 | **CSP headers te los** — `unsafe-eval` + `unsafe-inline` in script-src | HOOG | S | backend-infra #7 |

### S1: WebSocket Auth (KRITIEK)
**Nu:** `server.ts` lijn 173: `let { userId } = payload` — client stuurt userId, server vertrouwt het.
**Fix:** Socket.IO middleware die JWT uit cookie valideert bij connection. userId uit geverifieerde session halen, niet uit client payload.
**File:** `app/server.ts` + `app/src/lib/socket/server.ts`

### S2: Secret Redaction (KRITIEK)
**Nu:** Agent output gaat raw naar DB en WebSocket.
**Fix:** `app/src/lib/security/redact.ts` met 11 regex patronen (AWS keys, OpenAI/Anthropic keys, GitHub tokens, JWTs, Bearer tokens, PEM keys, connection strings, generic KEY=/SECRET= patterns). Aanroepen in `turn-executor.ts` (chat), `heartbeat-service.ts` (agent tasks), `agent-execute/route.ts` (kanban).
**Multica bron:** `server/pkg/redact/redact.go`

### S3: Socket.IO CORS
**Fix:** Wijzig `cors: { origin: '*' }` naar whitelist uit env var `CORS_ALLOWED_ORIGINS`.
**File:** `app/server.ts` lijn 28

---

## FASE 1: Agent Reliability (alle S, direct bouwen)

| # | Feature | Effort | Impact |
|---|---------|--------|--------|
| 1 | **Task Queue Coalescing** — dedup guard voor duplicate agent tasks | S | Voorkomt dubbele agent runs |
| 2 | **Task Timeout Sweeper** — stuck RUNNING tasks opruimen | S | Voorkomt zombie tasks/agents |
| 3 | **Output Truncation** — uniform 8192 char cap | S | Data hygiene |
| 4 | **Concurrency Control** — per-agent max_concurrent + global cap | S-M | Voorkomt resource exhaustion |

### 1. Task Queue Coalescing
**Nu:** Geen dedup. Meerdere `dispatch_agent` calls voor dezelfde agent+task = duplicates.
**Fix:** Guard in `function-layer.ts` en `task-tracker.ts`:
```typescript
const existing = await prisma.agentTask.findFirst({
  where: { agentId, status: { in: ['QUEUED', 'RUNNING'] }, kanbanTaskId }
});
if (existing) return existing.id;
```
Plus partial unique index op `(agentId, kanbanTaskId)` WHERE status IN ('QUEUED','RUNNING').

### 2. Task Timeout Sweeper
**Nu:** Geen sweeper. Crashed tasks blijven eeuwig RUNNING.
**Fix:** Derde timer in `instrumentation.ts` (elke 60s):
- RUNNING > 2h → FAILED + error "timeout"
- QUEUED > 30min → FAILED + error "stale"
- Reconcile agent status (RUNNING → IDLE als geen active tasks)
- Reset stuck kanban tasks naar vorige kolom
**Multica bron:** `server/cmd/server/runtime_sweeper.go`

### 3. Output Truncation
**Fix:** `const MAX_TASK_OUTPUT = 8192` in `task-tracker.ts`, apply in `completeTask()`.

### 4. Concurrency Control
**Fix:** `maxConcurrentTasks Int @default(3)` op Agent model. Check in heartbeat claim: `COUNT WHERE agentId=X AND status='RUNNING' < maxConcurrentTasks`. Global cap: `MAX_CONCURRENT_HEARTBEATS = 10` in `instrumentation.ts`.

---

## FASE 2: Agent Intelligence (M, structureel waardevol)

| # | Feature | Effort | Impact |
|---|---------|--------|--------|
| 5 | **Session Resumption** — context behoud tussen agent turns | M | Betere agent output, minder tokens |
| 6 | **Skills Systeem** — herbruikbare instructie-modules per agent | M | Agent specialisatie |
| 7 | **Comment-Triggered Tasks** — agent reageert op kanban comments | M | Agent reactivity |
| 8 | **Agent Health Monitoring** — live status + error tracking | M | Operationeel inzicht |

### 5. Session Resumption
**Nu:** `AgentTaskSession` model bestaat in schema maar wordt NOOIT gelezen/geschreven.
**Fix:** Na heartbeat completion: upsert `AgentTaskSession` met `taskKey = agentId:kanbanTaskId`. Bij volgende run: inject vorige conversation history als context prefix.
**Verschil met Multica:** Multica's `--resume` CLI flag → COCREATORS's in-memory message history injection.
**Files:** `heartbeat-service.ts`, `agent-execute/route.ts`

### 6. Skills Systeem
**Nu:** `CompanySkill` model bestaat maar ongebruikt. Agents hebben handgeschreven `systemPrompt`.
**Fix:** Activeer `CompanySkill` als runtime-injected context blocks. Voeg skill content toe in `assembleSystemPrompt()`. Bouw skill CRUD UI in agents page. M2M junction `AgentSkill`.
**Verschil met Multica:** Multica schrijft skills naar disk voor CLI. COCREATORS injecteert in-memory als system prompt sectie.

### 7. Comment-Triggered Tasks
**Nu:** Comments op kanban tasks zijn puur discussie. Agent wordt niet getriggerd.
**Fix:** In `POST /api/kanban/tasks/[id]/comments`, na comment create: check `task.agentId`. Als set, enqueue AgentTask met `originKind: 'comment'` + `triggerCommentId`. Smart suppression: skip als comment @mentions anderen maar niet assigned agent.
**Multica bron:** `server/cmd/server/activity_listeners.go` comment trigger logic.

### 8. Agent Health Monitoring
**Fix:** Na elke heartbeat run: update `AgentRuntimeState` (last_active_at, error, tasks_completed). Agents page: live status dots (idle/working/error) gebaseerd op AgentTask status.

---

## FASE 3: UX Upgrade (M-L, product polish)

| # | Feature | Effort | Impact |
|---|---------|--------|--------|
| 9 | **Cmd+K Search Palette** — global search across all entities | M | Navigatie bottleneck oplossen |
| 10 | **WS to Cache Sync** — real-time updates via Socket.IO → React Query | M | 3s polling → instant updates |
| 11 | **Polymorphic Assignee op KanbanTask** — agent als board-teamlid | L | Het meest impactvolle Multica pattern |
| 12 | **Optimistic Mutations** — standaard pattern op alle mutations | M | Perceived latency halveren |
| 13 | **Issues Board View** — kanban op /issues met DnD | M | Flat list → board view toggle |
| 14 | **Batch Operations** — multi-select + bulk status/priority/delete | M | Power user workflow |

### 9. Cmd+K Search Palette
**Nu:** `cmdk` package + ShadCN `Command` primitive bestaan maar worden NOOIT als dialog gemount.
**Fix:** `CommandPalette.tsx` met Cmd+K listener, 3 tiers (Pages, Issues/Tasks, Projects/CRM), 300ms debounced API search, recent items. Mount in `client-layout.tsx`.

### 10. WS to Cache Sync
**Nu:** Socket.IO alleen voor chat streaming. Entity updates via 3s polling.
**Fix:** Server-side: emit entity events (`issue:updated`, `agent:status_changed`, etc.) via Socket.IO. Client-side: `useRealtimeSync` hook die events naar `queryClient.invalidateQueries` mapt. Reconnect → invalidate all.

### 11. Polymorphic Assignee (HET Multica Pattern)
**Nu:** `KanbanTask.assigneeId` → alleen User. Agent via aparte "Run Agent" actie.
**Fix:**
1. `assigneeAgentId` op KanbanTask (nullable FK naar Agent)
2. Bij assignment → auto-enqueue AgentTask
3. Agent avatar + status in kanban card UI
4. Comment-trigger (fase 2 #7) werkt via deze assignee
5. Character avatar card (niet Multica's generiek profiel)

### 12. Optimistic Mutations
**Nu:** 2 van ~17 mutations zijn optimistic.
**Fix:** Standaard wrapper: `createOptimisticMutation({ mutationFn, queryKey, optimisticUpdate })` die onMutate/onError/onSettled automatiseert. Apply op issue property updates, status changes, priority, assignee.

---

## FASE 4: Structurele Versterking (L, architectuur)

| # | Feature | Effort | Impact |
|---|---------|--------|--------|
| 15 | **Event Bus** — centraal event dispatch voor side-effects | L | Fundament voor notifications/activity/subscribers |
| 16 | **Subscriber/Watcher System** — wie krijgt notificaties over wat | M | Notification targeting |
| 17 | **Per-Task Token Usage** — accurate kosten per agent per taak | M | Kostenbeheersing |
| 18 | **Personal Access Tokens** — API auth voor externe tools | M | Integratie readiness |
| 19 | **Activity Log Unificatie** — 1 audit trail voor alles | M | Compliance + debugging |

---

## Wat NIET Overnemen

| Multica Feature | Reden |
|----------------|-------|
| Go backend architectuur | COCREATORS is Next.js/Node.js — geen taal-switch |
| Daemon polling model | COCREATORS's agents draaien in-process — sneller, geen CLI overhead |
| Issue-centric workflow | COCREATORS is chat-first + kanban — rijker interaction model |
| CLI-only agent tools | COCREATORS's function calling (16 tools) is sneller en veiliger |
| Multi-workspace tenancy | Bewuste single-tenant MKB keuze |
| Desktop Electron app | Niet in scope |
| Multica's generieke agent profielen | COCREATORS's Soul System (12 characters met CV's) is categorisch beter |

---

## Wat COCREATORS Al Beter Heeft

| Feature | COCREATORS | Multica |
|---------|---------|--------|
| Agent personality | 6-laags Soul System, 62 traits, CV's, expertise frameworks | Plain `instructions` tekstveld |
| Team collaboration | Multi-character sequential responses, handoff protocol, team broadcast | Single agent per issue, geen samenwerking |
| Function calling | 16 in-process tools, sub-ms latency | CLI shell commands, seconds latency |
| Orchestrator | Co-CEO overlay (Alex/Linn) met workspace awareness | Niets |
| Approval gate | Human-in-the-Loop inbox met character avatars | Direct execution, geen approval |
| Knowledge | Company Wiki met auto-maintenance, PageIndex RAG | Niets |
| Business apps | CRM + Attio spreadsheet + Sales + Invoices + Contacts | Niets |
| Design | Fortnite-style brand system, character-colored | Basic shadcn |

---

## Aanbevolen Implementatievolgorde

```
WEEK 1 — Security + Reliability
  S1: WebSocket auth fix
  S2: Secret redaction
  S3: CORS whitelist
  S5: HTML sanitization
  #1: Task queue coalescing
  #2: Task timeout sweeper
  #4: Concurrency control

WEEK 2 — Agent Intelligence
  #5: Session resumption
  #7: Comment-triggered tasks
  #8: Agent health monitoring
  #3: Output truncation

WEEK 3 — UX
  #9: Cmd+K search palette
  #10: WS to cache sync
  #12: Optimistic mutations

WEEK 4 — The Big One
  #11: Polymorphic assignee (agent als kanban teamlid)
  #6: Skills systeem

LATER
  #13-14: Board view + batch ops
  #15-19: Event bus, subscribers, PATs, etc.
```

---

## Multica Reference Code Locaties

| Pattern | Multica Broncode | COCREATORS Insert Point |
|---------|-----------------|---------------------|
| Secret redaction | `server/pkg/redact/redact.go` | `app/src/lib/security/redact.ts` (nieuw) |
| Task sweeper | `server/cmd/server/runtime_sweeper.go` | `app/src/instrumentation.ts` (timer toevoegen) |
| Task coalescing | `server/pkg/db/queries/agent.sql` `HasPendingTaskForIssue` | `app/src/lib/task-tracker.ts` (guard toevoegen) |
| Concurrency check | `server/internal/service/task.go` `CountRunningTasks` | `app/src/lib/heartbeat-service.ts` (check toevoegen) |
| Session resumption | `server/internal/daemon/daemon.go` `GetLastTaskSession` | `app/src/lib/heartbeat-service.ts` (read/write AgentTaskSession) |
| Comment trigger | `server/cmd/server/activity_listeners.go` | `app/src/app/api/kanban/tasks/[id]/comments/route.ts` |
| Skills injection | `server/internal/daemon/execenv/context.go` | `app/src/lib/soul/assemble.ts` (inject skill content) |
| Optimistic mutations | `packages/core/issues/hooks.ts` `useUpdateIssue` | Alle 17 `useMutation` call sites |
| WS cache sync | `packages/core/realtime/use-realtime-sync.ts` | `app/src/hooks/useRealtimeSync.ts` (nieuw) |
| Cmd+K palette | `packages/views/search/search-command.tsx` | `app/src/components/CommandPalette.tsx` (nieuw) |
