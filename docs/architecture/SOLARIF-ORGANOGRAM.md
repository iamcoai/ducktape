# COCREATORS — Volledige Architectuur Organogram

## Wat COCREATORS is

COCREATORS is een AI Native Workspace gebouwd uit de beste stukken van 6 open-source repos. Elke repo levert een specifiek domein. Niets wordt geimproviseerd — alle kerncode komt uit bewezen repos.

---

## Het Platform — 3 Lagen

```
LAAG 1: GEBRUIKER INTERFACE (Next.js :3000)
┌─────────────────────────────────────────────────────────────────────────┐
│  Dashboard  │  Chat  │  Projects/Kanban  │  Knowledge  │  Agents  │  Admin │
└──────┬──────┴────┬───┴────────┬──────────┴──────┬──────┴─────┬────┴────┬──┘
       │           │            │                 │            │         │
LAAG 2: APPLICATIE LOGICA (73 API routes + lib/)
┌──────▼──────┬────▼───┬────────▼──────────┬──────▼──────┬─────▼────┬────▼──┐
│  Provider   │  Chat  │  Agent Dispatch   │  Knowledge  │  Task    │ Admin │
│  Routing    │  Stream│  + Orchestrator   │  Query      │  Tracker │ Crawl │
│             │        │                   │  (BM25)     │          │       │
│ OpenClaw    │Open-   │  OpenViking       │ Context-Hub │ OpenVik  │Playw- │
│ patterns    │WebUI   │  patterns         │ patterns    │ patterns │right  │
└──────┬──────┴────┬───┴────────┬──────────┴──────┬──────┴─────┬────┴───────┘
       │           │            │                 │            │
LAAG 3: DATA + DAEMON
┌──────▼───────────▼────────────▼─────────────────▼────────────▼────────────┐
│                                                                           │
│  SQLite Database (27 modellen, Prisma)    Admin Daemon (cocreatie-cli)    │
│  ├── User, AccessGrant                   ├── Socket.IO :18800            │
│  ├── ChatSession, Message, ChatFolder    ├── 8 tools (read/write/bash..) │
│  ├── Agent, AgentTask                    ├── pi-ai streaming             │
│  ├── KnowledgeFile, DocumentVersion      ├── Zelfde DB + encrypt         │
│  ├── Project, KanbanTask, Department     └── Claude Code engine          │
│  ├── ProviderConnection (encrypted)                                      │
│  ├── Notification, UsageLog                                              │
│  └── ModelConfig, BrandConfig, AppSettings                               │
└──────────────────────────────────────────────────────────────────────────┘

LAAG 4: PAPERCLIP — AUTONOME AGENT ORCHESTRATIE (NIEUW)
┌──────────────────────────────────────────────────────────────────────────┐
│                                                                          │
│  ┌──────────┐  ┌────────────┐  ┌──────────┐  ┌───────────────────────┐  │
│  │ Org Chart │  │ Heartbeat  │  │ Budgets  │  │ Approval Gates       │  │
│  │ reportsTo │  │ Cron sched │  │ Per agent│  │ Human oversight      │  │
│  │ CEO→spec  │  │ Wakeup req │  │ Per month│  │ Approve/reject       │  │
│  └──────────┘  │ Coalescing │  │ Hard stop│  │ Comments + audit     │  │
│                └────────────┘  └──────────┘  └───────────────────────┘  │
│                                                                          │
│  ┌──────────┐  ┌────────────┐  ┌──────────┐  ┌───────────────────────┐  │
│  │ Goals    │  │ Routines   │  │ Issues   │  │ Cost Events          │  │
│  │ CEO→dept │  │ Cron trigs │  │ Atomic   │  │ Per token, per model │  │
│  │ →team    │  │ Catch-up   │  │ checkout │  │ Budget enforcement   │  │
│  │ →task    │  │ Coalesce   │  │ Lock     │  │ Incidents + audit    │  │
│  └──────────┘  └────────────┘  └──────────┘  └───────────────────────┘  │
│                                                                          │
│  Triggers: heartbeat schedule, event (task assign), manual, routine      │
│  Agents: Claude Code, Codex, Cursor, Gemini, OpenClaw, pi-ai            │
│  Execution: atomic checkout → run → cost report → budget check → done    │
│  Sessions: persistent across heartbeats (agent hervat context)           │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## Reference Repos — Wat we van elk gebruiken

### OpenClaw (`openclaw-reference/`) — Gateway, Auth, Streaming

| Wat we overnemen | Waar in COCREATORS | Key bestanden in OpenClaw |
|---|---|---|
| Provider OAuth (OpenAI, Google) | `lib/providers/auth-profiles.ts` | `extensions/*/auth.ts` |
| Credential chain (multi-key fallback) | `lib/provider-routing.ts` | `src/agents/auth-profiles.ts` |
| Pi-ai streaming (streamSimple) | `lib/providers/pi-ai-adapter.ts` | `src/agents/pi-ai-runner.ts` |
| 40+ provider registry | `lib/providers/registry.ts` | `extensions/` |
| Admin daemon (Socket.IO) | `cocreatie-cli/server.js` | `src/gateway/` |
| Model discovery | `lib/providers/model-discovery.ts` | `src/agents/model-config.ts` |

### Open-WebUI (`open-webui-reference/`) — Chat UI, Teams

| Wat we overnemen | Waar in COCREATORS | Key bestanden in Open-WebUI |
|---|---|---|
| Chat sidebar + folders + tags | `app/chat/[sessionId]` | `src/lib/components/chat/` |
| Pin/archive/share/clone/export | Chat API routes | `src/routes/` |
| Team management + roles | `admin/users` | `backend/open_webui/` |
| Model toewijzing per user | `ModelConfig` model | `backend/config.py` |
| @document mention | `DocumentMentionPopover` | Chat components |
| RAG injection | Chat stream route | `src/lib/apis/rag/` |

### Context-Hub (`context-hub-reference/`) — Knowledge, Search

| Wat we overnemen | Waar in COCREATORS | Key bestanden in Context-Hub |
|---|---|---|
| Knowledge base structuur | `KnowledgeFile` model | `content/` structuur |
| BM25 search scoring | `lib/knowledge-query.ts` | Search algorithms |
| Document categorisatie | `lib/knowledge-processor.ts` | Content indexing |
| Smart tagging | `crawl/categorizer.ts` | Metadata extraction |
| Audit trail | `DocumentAuditLog` model | Logging patterns |

### OpenViking (`openviking-reference/`) — Agents, Orchestratie

| Wat we overnemen | Waar in COCREATORS | Key bestanden in OpenViking |
|---|---|---|
| Agent harness + lifecycle | `Agent` model | `openviking/core/` |
| Orchestrator → specialist | `lib/agent-dispatch.ts` | Delegation patterns |
| Task queue + status | `AgentTask` model | `openviking/service/` |
| Agent tool definitie | Agent tools JSON | `openviking/prompts/` |
| Agent context DB | Knowledge injection | `openviking/storage/` |

### Cowork (`cowork-reference/`) — Real-time, Collaboration

| Wat we overnemen | Waar in COCREATORS | Key bestanden in Cowork |
|---|---|---|
| Real-time patterns | Socket.IO events | `server/providers/` |
| Workspace sharing | `AccessGrant` model | Sharing logic |

### Paperclip (`paperclip-reference/`) — Autonome Orchestratie (NIEUW)

| Wat we overnemen | Waar in COCREATORS | Key bestanden in Paperclip |
|---|---|---|
| Agent org chart (reportsTo) | Agent model uitbreiding | `packages/db/src/schema/agents.ts` |
| Heartbeat scheduling | Nieuwe cron laag | `server/src/services/heartbeat.ts` |
| Budget per agent | UsageLog uitbreiding | `server/src/services/budgets.ts` |
| Atomic task checkout | AgentTask locking | `server/src/services/issues.ts` |
| Goal ancestry (CEO→dept→task) | Nieuw Goal model | `packages/db/src/schema/goals.ts` |
| Approval gates | Notification + nieuwe UI | `server/src/services/approvals.ts` |
| Routines (cron triggers) | Scheduled agent work | `packages/db/src/schema/routines.ts` |
| Cost events (per token) | Fijnmazige tracking | `server/src/services/costs.ts` |
| Session persistence | Agent hervat context | Heartbeat run sessions |
| Request coalescing | Voorkomt dubbel werk | Wakeup request system |

---

## User Flows

### Flow 1: AI Chat
```
User typt → useChat hook → POST /api/chat/{id}/stream
  → @doc mention? → knowledge-query.ts (BM25 top 5) → inject in prompt
  → provider-routing.ts → credential chain → streamText()
  → [DELEGATE:agent-id]? → agent-dispatch.ts → specialist + knowledge → AgentTask
  → SSE stream → browser
```

### Flow 2: Admin Chat (CoCreatie daemon)
```
Admin toggle "CoCreatie" → Socket.IO → ws://localhost:18800
  → server.js → decrypt ProviderConnection → pi-ai config
  → streamSimple() → tool loop (max 10x):
    readFile/writeFile/editFile/bash/glob/grep/listFiles/dbQuery
  → Socket events: text, tool_use, tool_result, done
```

### Flow 3: Website Onboarding
```
cocreatie /installeer → PM2 → /setup
  → Account → AI Provider (OAuth/key) → Team → Playwright crawl → Knowledge base → Dashboard
```

### Flow 4: Agent op Kanban Task
```
"Run Agent" → POST /api/kanban/tasks/{id}/agent-execute
  → Agent + knowledge injection + task context
  → AgentTask: QUEUED→RUNNING→SUCCEEDED/FAILED
  → Notification → Approve/reject
```

### Flow 5: Autonome Agent (Paperclip — NIEUW)
```
Heartbeat trigger (cron/event/manual)
  → Wakeup request (coalesced)
  → Agent claimt: atomic checkout op issue
  → Heartbeat run: execute met goal context
  → Cost event → budget check → hard stop als over budget
  → Resultaat → approval gate als nodig
  → Issue update → volgende heartbeat
```

---

## Data Flow — Wie leest/schrijft wat

```
SQLite Database (27+ modellen)
│
├── User/Auth           ← Auth middleware, Admin panel, Access control
├── ChatSession/Message ← Chat UI, Stream API, Export/Import
├── ProviderConnection  ← provider-routing.ts, cocreatie daemon (encrypted)
├── KnowledgeFile       ← knowledge-query.ts, Chat @mention, Crawl, Agents, Daemon
├── Agent/AgentTask     ← agent-dispatch.ts, task-tracker.ts, Chat, Dashboard
├── Project/KanbanTask  ← Kanban UI, Project views, Agent execution
├── Notification        ← Agent tasks, Assignments, Budget warnings
├── UsageLog            ← Cost tracking per model
├── ModelConfig         ← Admin AI provider panel, Chat model selector
└── BrandConfig         ← Admin branding, Theme
```

---

## Verschil nu vs met Paperclip

| Aspect | Nu | Met Paperclip |
|---|---|---|
| Agent trigger | Handmatig (user klikt) | Autonoom (heartbeat + events) |
| Task toewijzing | User assigned | CEO agent delegeert |
| Budget controle | Geen | Per agent per maand, hard stop |
| Dubbel werk | Mogelijk | Atomic checkout voorkomt het |
| Agent context | Elke keer opnieuw | Session persistent across runs |
| Goedkeuring | Niet geimplementeerd | Approval gates met comments |
| Doelen | Niet geimplementeerd | Goal tree: CEO→dept→team→task |
| Kosten tracking | Globaal per model | Per token, per agent, per task |
| Scheduling | Geen | Cron routines met catch-up |
| Org structuur | parentId (basic) | Org chart + reportsTo + roles |
