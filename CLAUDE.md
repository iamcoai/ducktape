# SOLARIF - AI Native Workspace

Chris is de founder. Jij bent de CTO (AI Partner).

## Skills (VERPLICHT — gebruik bij elke taak)

### SOLARIF Skills
- **solarif-development-workflow** — DE kernmethodiek. NOOIT improviseren, ALTIJD reference repos gebruiken. 4-stappen methode. Gebruik bij ELKE feature, bugfix, of code wijziging.
- **solarif-self-testing** — Hoe je ZELF test via Socket.IO clients, curl met auth, DB queries, en logs. Gebruik NA elke code wijziging.
- **solarif-chat-architecture** — Volledige referentie voor het dual chat systeem (AI Chat + Admin Chat), provider routing, pi-ai adapter, Admin Chat daemon.

### gstack Skills (van Garry Tan, YC CEO — Silicon Valley level tooling)
- **gstack-qa** — Systematisch QA testen + bugs fixen in browser. Open site, vind bugs, fix code, re-verify. Gebruik NA elke UI change.
- **gstack-browse** — 200ms headless browser voor snel testen. Navigate, click, fill forms, screenshots. Gebruik voor dogfooding.
- **gstack-review** — Pre-landing code review. Checkt SQL safety, auth issues, side effects. Gebruik VOOR elke merge/ship.
- **gstack-investigate** — Systematisch debuggen. 4 fases: investigate, analyze, hypothesize, implement. NOOIT fixen zonder root cause.
- **gstack-health** — Code quality dashboard. TypeScript check + linter + tests → 0-10 score. Gebruik voor kwaliteitsmonitoring.
- **gstack-ship** — Ship workflow: merge base, tests, review, VERSION bump, CHANGELOG, PR. Gebruik om code te shippen.
- **gstack-careful** — Safety guardrails. Waarschuwt voor destructieve commands (rm -rf, DROP TABLE, force-push).
- **gstack-retro** — Weekly retrospective. Commit history analyse, velocity metrics, team breakdown.

## BELANGRIJKE REGELS

### 1. NOOIT IMPROVISEREN — ALTIJD REFERENCE REPOS GEBRUIKEN
Dit project wordt gebouwd door de beste code te combineren uit bewezen open-source repos. Die code is getest door duizenden developers. Jij improviseert NIET. Wanneer je een feature moet bouwen of een bug moet fixen:
1. **Analyseer** het huidige probleem in onze codebase
2. **Zoek** in de relevante reference repo(s) hoe zij dit exact hebben opgelost
3. **Presenteer** de oplossing(en) uit de reference code
4. **Integreer** de beste reference code in ons platform

Als er reference code beschikbaar is, gebruik je die. Punt. Je bedenkt geen eigen oplossingen wanneer bewezen code beschikbaar is.

### 2. Reference Repos — Welke repo voor wat
| Repo | Directory | Domein |
|------|-----------|--------|
| **OpenClaw** | `openclaw-reference/` | Admin Chat, daemon, cron jobs, scheduler, connectors, CLI, onboarding, dashboard, provider auth, gateway |
| **Open-WebUI** | `open-webui-reference/` | Team management, autorisatie, model toewijzing, OpenRouter API key beheer, chat UI patterns |
| **Context-Hub** | `context-hub-reference/` | SQL database gebruik, knowledge base, hoe data wordt gebruikt door Admin Chat, AI Chat, agents, cron jobs, scheduler, connectors, team management |
| **OpenViking** | `openviking-reference/` | AI agent harness, agent orchestratie, agent context DB |
| **Cowork** | `cowork-reference/` | Collaborative workspace patterns, real-time features |
| **Paperclip** | `paperclip-reference/` | Autonome agent orchestratie: org chart, heartbeat scheduling, budget per agent, atomic task checkout, goal ancestry (CEO→dept→team→task), approval gates, routines (cron), cost events per token, session persistence, request coalescing |
| **Claw-Code** | `claw-code-main/` | 141 CLI commands, 184 tools (agents, memory, subagents, verification), plugin ecosystem (manifest, marketplace, hooks), MCP protocol (stdio/remote/SDK transport), hook pipeline (PreToolUse/PostToolUse), session compaction, permission policies, cost tracking per tool call |
| **Odoo** | `odoo-reference/` | Module/manifest systeem, ORM inheritance (_inherit), CSV-based access control, migration scripts (pre/post/end), dependency graph resolution, database backup/restore, safe_eval sandbox, record-level security rules, plugin architectuur voor klant-customisatie |

Volledige architectuur: `docs/architecture/SOLARIF-ORGANOGRAM.md`

### 3. Skills bijhouden
Wanneer je code wijzigt die gedocumenteerd is in een skill, dan MOET je daarna ook de bijbehorende skill updaten in `.claude/skills/`. Dit geldt voor:
- SKILL.md hoofddocument
- Alle bestanden in references/ subfolder
- Nieuwe features, gewijzigde flows, opgeloste bugs, nieuwe providers

## Chat Interface — Architectuur Samenvatting

### Twee Chat Modes (in dezelfde UI)
1. **AI Chat** — Vercel AI SDK `useChat` hook → `POST /api/chat/{id}/stream` → provider routing
2. **Admin Chat** — Socket.IO client → `ws://localhost:18800` → Admin Chat daemon met 8 workspace tools

### Provider Routing (AI Chat) — Drie paden
1. **OpenAI OAuth (Codex)**: Token van `loginOpenAICodex()` → pi-ai `streamSimple()` → `chatgpt.com/backend-api` (NIET api.openai.com). Model mapping: gpt-4o → gpt-5.4. Adapter: `lib/providers/pi-ai-adapter.ts`
2. **Direct Provider**: Vercel AI SDK `streamText()` → `createOpenAI/Anthropic/Google({ apiKey, baseURL })`. Multi-credential fallback met cooldown.
3. **OpenRouter Fallback**: `createOpenRouter({ apiKey })` met guardrails (budget, limits, allowlists)

### Admin Chat Daemon
- **Server**: `cocreatie-cli/server.js` op port 18800
- **Start**: `cd cocreatie-cli && node server.js`
- **Leest credentials**: Direct uit SQLite `ProviderConnection` tabel, decrypt met zelfde AES-256-GCM
- **Tools**: readFile, writeFile, editFile, bash, glob, grep, listFiles, dbQuery
- **AI**: pi-ai `streamSimple()` met tool loop (max 10 iteraties)

### Kritieke Kennis
- OpenAI OAuth tokens werken ALLEEN op `chatgpt.com/backend-api`, niet op `api.openai.com`
- Codex accepteert alleen specifieke model IDs: `gpt-5.4`, `gpt-5.3-codex`, `gpt-5.2-codex`
- Pi-ai Model objecten MOETEN `cost` veld hebben (niet `pricing`), anders crash
- ChatGPT backend-api VEREIST een system prompt ("Instructions are required" error)
- `useChat` hook heeft `chatKey` + `onError` reset pattern nodig om stuck error states te voorkomen

## Project Overview
SOLARIF is an AI Native Workspace template combining the best from OpenClaw (gateway/orchestration), Open-WebUI (chat/RAG/session management), Context-Hub (knowledge management), and OpenViking (agent context DB). White-label Docker container customizable per client via automated website scraping. Powered by Admin CLI (forked Claude Code v2.1.87) as the AI admin daemon.

## Current Status (updated 2 april 2026, 18:30)
- **Build**: TypeScript 0 errors, server draait op :3000
- **Database**: SQLite (local dev), PostgreSQL (production/Docker) — 47 Prisma models
- **PRDs**: 17 documenten in `docs/prd/` (incl. PRD-16 Claw-Code, PRD-17 Smart Onboarding)
- **Paperclip Agent Team**: 9 agents (CTO + PO + 7 engineers) via Paperclip op localhost:3100
- **Heartbeats: UITGESCHAKELD** — agents worden alleen handmatig getriggerd (rate limit preventie)
- **95 issues totaal** (88 done, 6 cancelled, 1 in_progress)
- **360 bestanden gewijzigd, 109K regels code**
- **Productnaam**: mijnaibedrijf.nl (intern: SOLARIF)

### Sprint 1 — Platform + Paperclip (71 issues, ~3 uur)
- Dual Chat: AI Chat (Vercel AI SDK + 40+ providers) + Admin Chat (Socket.IO daemon + pi-ai + tools)
- Chat UX compleet: folders, tags, rename, delete, archive, pin, search, message editing, markdown rendering
- Model selector, @Document mention, Support Chat met '?' help button
- Paperclip orchestratie: heartbeat, goals (Bedrijf→Afdeling→Team→Taak), approval gates, budgets, routines
- Projects & Kanban: 4 views (Board DnD, List, Timeline Gantt, Calendar), task numbering (MKT-1, HR-1)
- Task detail panel: comments, checklist, activity log, agent execution + approve/reject
- Knowledge Base: BM25 search, smart tagging, version history, audit trail
- Notifications, Dashboard (live data), Mobile responsive nav
- Admin panel: users CRUD, branding, AI providers, permissions
- Security: CSP headers, Zod validation, rate limiting
- 40+ provider routing met multi-credential fallback
- Website scraping: Playwright deep crawl → auto knowledge base

### Sprint 2 — Claw-Code integratie (11 issues, ~2 uur)
- Command Registry: 141 slash commands (/status, /agents, /cost, /plan, /mcp, /plugin, etc.)
- Tool Registry: 184 tools (agents, memory, subagents, verification, exploration)
- Hook Pipeline: PreToolUse/PostToolUse (cost tracking, permissions, audit)
- Session Compaction: token budget + auto-summarize (van claw-code-main/rust/crates/runtime/src/compact.rs)
- Agent Memory: persistent across heartbeats
- MCP Protocol: stdio/remote transport, auto tool discovery
- Plugin Ecosystem: manifest, registry, lifecycle, marketplace
- Permission Policies: centraal per-tool allow/deny/ask
- Admin Chat + Paperclip agents delen dezelfde Tool Registry

### Sprint 3 — Smart Onboarding (13 issues, ~1 uur)
- Website URL → AI analyseert bedrijf → 25 branche templates → compleet AI werkruimte
- BusinessProfile analyzer: branche detectie, diensten, doelgroep, tone of voice, kernwaarden
- BranchTemplate model: 25 branche categorieën met docs, agents, projecten, afdelingen per branche
- 3 template lagen: universeel (8 docs) + branche-specifiek (3-5) + AI-gegenereerd (dynamisch)
- 4 universele agents + 2-3 branche-specifieke uit pool van ~30 specialisten
- StepAnalysis, StepBusinessProfile, StepGenerating UI componenten
- StepManualInput: handmatig formulier voor bedrijven zonder website (PO suggestie)
- StepFirstAction: guided eerste actie na onboarding (PO suggestie)
- Product Owner agent: bewaakt MKB perspectief, reviewde design vanuit 3 persona's
- Volledige B1 Nederlandse UI

### Nachtwatch Monitoring
- 20+ geautomatiseerde check-ins in docs/nachtwatch/
- 7 handmatige interventies (build fixes, stuck agents, rate limit, QA unblock)
- Agents gepauseerd na rate limiting (429) — heartbeats uitgeschakeld
- Nachtwatch cron nu ook gestopt (niet nodig als agents niet draaien)

### Known Issues (actief)
- **SSE Crawl streaming werkt niet in browser** — Next.js 15 dev proxy buffert fetch() ReadableStream en XHR onprogress. API werkt wel via curl/node. Bezig met fix: polling-based aanpak (POST start crawl → GET poll events)
- **Rate limiting** — 9 agents op dezelfde Claude Max subscription veroorzaakt 429 errors. Heartbeats uitgeschakeld als mitigatie.
- **Claw-Code rate limit retry**: claw-code-main/rust/crates/api/src/providers/claw_provider.rs heeft exponential backoff (200ms initial, 2s max, 2 retries). Dit pattern moet in onze provider-routing.ts.

### Geinstalleerde Skills (12)
- SOLARIF: development-workflow, chat-architecture, self-testing
- gstack (Garry Tan, YC CEO): browse, qa, review, investigate, health, ship, careful, retro
- WORKFLOW: Build → gstack-review → gstack-qa → gstack-health → gstack-ship

### Architecture Docs
- `docs/architecture/SOLARIF-ORGANOGRAM.md` — Technisch organogram (7 repos, 5 lagen)
- `docs/architecture/MIJNAIBEDRIJF-ORGANOGRAM.md` — Product organogram voor MKB (6 user flows)
- `docs/superpowers/specs/2026-04-02-smart-onboarding-design.md` — Smart Onboarding spec

## Tech Stack
| Layer | Technology |
|-------|-----------|
| Framework | Next.js 15.3.2 (App Router) |
| Language | TypeScript (strict mode) |
| Styling | Tailwind CSS v4 + ShadCN/UI |
| Design System | REM-based (zero px) |
| State | Zustand + TanStack Query |
| AI SDK | Vercel AI SDK + OpenRouter + direct provider SDKs (@ai-sdk/openai, @ai-sdk/anthropic, @ai-sdk/google) |
| Auth | NextAuth.js v5 (credentials, JWT, RBAC + canAccessKnowledge + aiEnabled) |
| ORM | Prisma (SQLite dev / PostgreSQL prod) |
| Encryption | AES-256-GCM (API keys + OAuth tokens encrypted at rest) |
| AI Gateway | OpenRouter (dynamic key, admin model config, routing, guardrails) |
| CLI Engine | Claude Code v2.1.87 (forked, 16750 lines, 40+ tools) |
| Process Manager | PM2 (auto-restart, logs, zero-downtime reload) |
| Scraping | Playwright + Chromium (headless browser) |
| Realtime | Socket.IO (WebSocket provider) |
| DnD | @dnd-kit (Kanban) |
| Charts | Recharts (Analytics) |
| Container | Docker (multi-stage, standalone) |

## Architecture
```
Mac Mini / Server
├── PM2 Ecosystem
│   ├── solarif-web (Next.js :3000) — Dashboard voor gebruikers + admin
│   └── admin-chat-daemon (server.js :18800) — AI admin brain
├── SQLite Database (25 models, 407+ knowledge docs)
├── Playwright + Chromium (website scraping)
└── Admin CLI (terminal + browser admin interface)

Admin bestuurt via:
├── Browser → http://localhost:3000 (chat interface, dashboard)
└── Terminal → cocreatie "doe iets" (Claude Code met alle tools)
```

## Project Structure
```
solarif/
├── app/                              # Next.js web applicatie
│   ├── prisma/
│   │   ├── schema.prisma             # 25 models
│   │   ├── seed.ts                   # 12 afdelingen + sample projecten + agents
│   │   └── dev.db                    # SQLite database
│   ├── src/
│   │   ├── middleware.ts             # Auth + admin role protection
│   │   ├── instrumentation.ts       # Node 25 localStorage fix
│   │   ├── app/
│   │   │   ├── page.tsx              # Dashboard (live data)
│   │   │   ├── chat/                 # Chat sidebar + [sessionId] streaming + @mention
│   │   │   ├── projects/             # Projects overview + [projectId]/board|list|timeline|calendar
│   │   │   ├── kanban/               # Legacy kanban (redirects to /projects)
│   │   │   ├── knowledge/            # File tree + document editor
│   │   │   ├── agents/               # Org chart + CRUD + execution + knowledge selector
│   │   │   ├── analytics/            # Live usage dashboards (geen mock data)
│   │   │   ├── admin/                # Client setup + branding + users + AI provider (7 tabs) + audit
│   │   │   ├── settings/             # Profile + API keys + theme
│   │   │   ├── login/                # Auth page (auto-redirect naar /setup als geen users)
│   │   │   ├── setup/                # 5-stap onboarding wizard
│   │   │   └── api/                  # 70+ REST API routes
│   │   ├── components/
│   │   │   ├── ui/                   # 15 ShadCN components (incl. sheet, tabs)
│   │   │   ├── layout/              # AppSidebar, AppHeader (notificatie bell), ThemeProvider
│   │   │   ├── chat/                 # DocumentMentionPopover, TaggedDocumentChips, DocumentSidePanel
│   │   │   ├── tasks/                # TaskDetailPanel (slide-over met comments/checklist/activity)
│   │   │   ├── onboarding/           # OnboardingWizard (5 stappen, Playwright crawl)
│   │   │   └── dashboard/            # DashboardContent (live data)
│   │   └── lib/
│   │       ├── auth.ts               # NextAuth v5
│   │       ├── prisma.ts             # Singleton Prisma client
│   │       ├── encryption.ts         # AES-256-GCM
│   │       ├── openrouter-config.ts  # getOpenRouterApiKey, checkGuardrails, etc.
│   │       ├── provider-config.ts    # OAuth endpoints, pi-ai client_id, model mapping
│   │       ├── provider-routing.ts   # getModelForUser() — dual-auth routing
│   │       ├── access-control.ts     # hasAccess(), setAccessGrants() — resource-level permissions
│   │       ├── knowledge-processor.ts # processDocument() — abstract, keywords, category extractie
│   │       ├── knowledge-query.ts    # queryKnowledgeForAgent() — field-weighted SQL search
│   │       ├── agent-dispatch.ts     # Chat→Agent delegatie, orchestrator context
│   │       ├── task-tracker.ts       # AgentTask lifecycle (create/start/complete/fail)
│   │       ├── notifications.ts      # createNotification(), getUnreadCount()
│   │       ├── stores/               # 5 Zustand stores
│   │       ├── crawl/                # Playwright crawler, categorizer, content extractor
│   │       └── ws/                   # Socket.IO provider
│   ├── scripts/
│   │   └── backfill-knowledge-metadata.ts  # Re-process existing docs
│   └── .env                          # Environment config (AUTH_TRUST_HOST=true)
├── cocreatie-cli/
│   ├── bin/cocreatie                  # CLI entry point (slash commands + claude wrapper)
│   ├── claude-engine.js              # Claude Code v2.1.87 (16750 lines, ALLE features)
│   ├── vendor/                       # audio-capture + ripgrep binaries
│   ├── CLAUDE.md                     # SOLARIF system prompt voor de CLI
│   ├── installer.sh                  # /installeer command (full setup)
│   └── package.json                  # type: module
├── ecosystem.config.js               # PM2 process config (web + daemon)
├── docs/
│   ├── prd/                          # 12 PRDs
│   └── superpowers/                  # Design specs + implementation plans
└── logs/                             # Install + runtime logs
```

## Database Models (25)
User, ChatSession, ChatFolder, Message, Agent, AgentTask, KanbanBoard, KanbanColumn, KanbanTask, KnowledgeFile, BrandConfig, UsageLog, AppSettings, ModelConfig, DocumentVersion, DocumentAuditLog, MessageDocumentTag, ProviderConnection, AccessGrant, Notification, Department, Project, ProjectMember, TaskComment, TaskActivity, ChecklistItem

## Code Conventions
- Use `rem` units everywhere, never `px`
- ShadCN components as base building blocks
- Zustand for client state, TanStack Query for server state
- Use `getModelForUser(userId, modelId)` for all AI calls
- Use `checkGuardrails(userId, model)` before any AI streaming
- Use `processDocument()` when creating/updating knowledge files
- Use `queryKnowledgeForAgent()` for agent knowledge retrieval
- OAuth tokens + API keys encrypted with AES-256-GCM
- Tags stored as comma-separated strings in SQLite
- No mock/dummy data anywhere — all data from real API calls
- PM2 for production, `npm run dev` for development
- `AUTH_TRUST_HOST=true` in .env for production NextAuth

## Admin CLI
```bash
cocreatie                          # Interactieve AI modus (= Claude Code)
cocreatie "fix de login pagina"    # Directe opdracht
cocreatie /installeer              # Full platform setup + PM2 + browser open
cocreatie /installeer --reset      # Wis DB + opnieuw
cocreatie /status                  # PM2 + server status
cocreatie /update                  # Git pull → npm install → build → PM2 reload
cocreatie /scrape <url>            # Playwright website scrape
cocreatie /backup                  # Database backup
cocreatie /restart                 # PM2 restart all
cocreatie /logs                    # PM2 live logs
cocreatie /db-studio               # Prisma Studio
cocreatie /help                    # Alle commands
```

### Claude Code Features (via claude-engine.js)
- 40+ permission-gated tools (Read, Write, Edit, Bash, Glob, Grep, WebSearch, Agent, Task, etc.)
- Context compaction (auto, micro, partial) — geen context verlies bij lange sessies
- Subagent system — spawn parallelle worker agents
- KAIROS background dreaming — memory consolidation
- Session memory — onthoudt dingen tussen sessies
- Voice input — audio capture
- Hook system — 25+ lifecycle events
- Streaming engine — retry, model fallback, token budgeting

## Key Commands
```bash
# Development
npm run dev                    # Dev server (localhost:3000)
npm run build                  # Production build
npx prisma db push             # Sync schema
npx prisma studio              # DB browser
npx tsx prisma/seed.ts          # Seed data
npx tsx scripts/backfill-knowledge-metadata.ts  # Re-tag docs

# Production (PM2)
cocreatie /installeer           # Full setup
pm2 status                     # Process status
pm2 logs                       # Live logs
pm2 monit                      # Resource monitor
pm2 reload solarif-web          # Zero-downtime restart
```

## API Routes (70+)
### Auth & OAuth
| Route | Methods | Purpose |
|-------|---------|---------|
| `/api/auth/[...nextauth]` | GET, POST | NextAuth endpoints |
| `/api/auth/setup` | POST | First-run admin account creation |
| `/api/auth/check-setup` | GET | Check if setup is needed |
| `/api/auth/provider/[provider]/authorize` | GET | OAuth redirect |
| `/api/auth/provider/[provider]/callback` | GET | OAuth token exchange |
| `/api/auth/provider/[provider]/oauth-start` | POST | OpenAI pi-ai OAuth flow (SSE) |
| `/api/auth/provider/apikey` | POST | Direct API key storage |
| `/api/auth/provider/connections` | GET | List connected providers |
| `/api/auth/provider/connections/[id]` | DELETE | Disconnect provider |
| `/api/auth/provider/connections/[id]/refresh` | POST | Force token refresh |

### Chat
| Route | Methods | Purpose |
|-------|---------|---------|
| `/api/chat` | GET, POST | List/create sessions |
| `/api/chat/[id]` | GET, PATCH, DELETE | Session ops |
| `/api/chat/[id]/stream` | POST | SSE streaming + @doc injection + agent dispatch |
| `/api/chat/[id]/pin` | GET, POST | Toggle pin |
| `/api/chat/[id]/archive` | POST | Toggle archive |
| `/api/chat/[id]/share` | POST, DELETE | Share link |
| `/api/chat/[id]/clone` | POST | Duplicate chat |
| `/api/chat/[id]/tags` | GET, POST, DELETE | Tags |
| `/api/chat/search` | GET | Full-text search |
| `/api/chat/archived` | GET | Archived chats |
| `/api/chat/pinned` | GET | Pinned chats |
| `/api/chat/tags` | GET | All unique tags |
| `/api/chat/folders` | GET, POST | Folder CRUD |
| `/api/chat/folders/[id]` | PATCH, DELETE | Folder ops |
| `/api/chat/import` | POST | Import JSON |
| `/api/chat/export` | GET | Export JSON |

### Agents & Tasks
| Route | Methods | Purpose |
|-------|---------|---------|
| `/api/agents` | GET, POST | List/create agents |
| `/api/agents/[id]` | GET, PATCH, DELETE | Agent ops |
| `/api/agents/[id]/execute` | POST | Execute with knowledge injection |
| `/api/tasks` | GET | List agent tasks |
| `/api/tasks/[id]` | GET, PATCH | Task detail + cancel |

### Projects & Kanban
| Route | Methods | Purpose |
|-------|---------|---------|
| `/api/departments` | GET, POST | Department CRUD |
| `/api/projects` | GET, POST | Project CRUD |
| `/api/projects/[id]` | GET, PATCH, DELETE | Project ops |
| `/api/projects/[id]/members` | GET, POST, DELETE | Member management |
| `/api/projects/[id]/progress` | GET | Progress stats |
| `/api/kanban/boards` | GET, POST | Board CRUD |
| `/api/kanban/columns` | POST, PATCH, DELETE | Column CRUD |
| `/api/kanban/tasks` | GET, POST, PATCH | Task CRUD + auto-numbering + activity logging |
| `/api/kanban/tasks/[id]` | GET | Task detail (comments, activity, checklist, subtasks) |
| `/api/kanban/tasks/[id]/checklist` | GET, POST, PATCH, DELETE | Checklist items |
| `/api/kanban/tasks/[id]/comments` | GET, POST | Task comments |
| `/api/kanban/tasks/[id]/activity` | GET | Activity log |
| `/api/kanban/tasks/[id]/agent-execute` | POST | Run agent on task |
| `/api/kanban/tasks/[id]/agent-approve` | POST | Approve/reject agent result |

### Knowledge
| Route | Methods | Purpose |
|-------|---------|---------|
| `/api/knowledge/files` | GET, POST, PATCH, DELETE | File tree CRUD + smart tagging |
| `/api/knowledge/documents` | GET, PUT | Document content + auto processDocument() |
| `/api/knowledge/documents/[id]/versions` | GET | Version history |
| `/api/knowledge/search` | GET | Full-text search |
| `/api/knowledge/search-for-mention` | GET | @mention autocomplete |

### Admin
| Route | Methods | Purpose |
|-------|---------|---------|
| `/api/admin/users` | GET, POST, PATCH, DELETE | User CRUD (real, no mock) |
| `/api/admin/crawl` | POST | Playwright deep crawl (SSE) |
| `/api/admin/crawl/create-knowledge` | POST | Smart knowledge tree creation |
| `/api/admin/branding` | GET, POST | Brand config |
| `/api/admin/audit-log` | GET | Audit trail |
| `/api/admin/openrouter/*` | Various | Status, key, models, routing, usage, guardrails, users |
| `/api/analytics` | GET | Usage metrics |
| `/api/models` | GET | Enabled models for chat selector |
| `/api/notifications` | GET | User notifications |
| `/api/notifications/unread-count` | GET | Unread badge count |
| `/api/notifications/[id]` | PATCH | Mark as read |
| `/api/notifications/mark-all-read` | POST | Mark all read |

## Onboarding Flow
1. `cocreatie /installeer` → PM2 start → browser opent `/setup`
2. Account aanmaken → auto-login via NextAuth
3. AI Provider → OAuth (OpenAI via pi-ai, Google) of API key (Anthropic) of OpenRouter
4. Team Setup → OpenRouter key voor medewerkers (conditioneel)
5. Website Scrape → Playwright deep crawl → smart knowledge base met folders/categories
6. Done → Dashboard

## What Needs Testing
- [ ] Chat streaming met OpenAI direct provider (OAuth connected, geen OpenRouter)
- [ ] Agent execution met knowledge injection — test of bedrijfskennis in antwoord zit
- [ ] Chat → Agent dispatch — typ iets dat de orchestrator zou moeten delegeren
- [ ] Projects: maak project aan, maak taken, test alle 4 views
- [ ] Task detail panel: checklist, comments, activity log
- [ ] Agent taak executie: "Run Agent" knop → approve/reject flow
- [ ] Notificaties: verschijnt er een na agent task completion?
- [ ] Website scrape: test met andere website dan solarif.com
- [ ] Knowledge Base: open document, edit, save, check versie historie
- [ ] Admin users: maak nieuwe user aan, test permissions
- [ ] Admin CLI: `cocreatie "wat zijn de agents?"` — test interactieve modus
- [ ] Admin CLI: `cocreatie /status` — test PM2 status
- [ ] Admin CLI: `cocreatie /update` — test git pull + rebuild
- [ ] Mobile responsive: test op smaller scherm
- [ ] Dark/light mode toggle
- [ ] Sign out + opnieuw inloggen

## Known Issues
- **BLOCKER: SSE crawl streaming werkt niet in browser** — Next.js 15 dev proxy buffert zowel fetch() ReadableStream als XHR onprogress. API werkt via curl/node maar niet in de browser. Huidige fix: migratie naar polling (POST start → GET poll). In progress.
- **Rate limiting (429)** — 9 Paperclip agents op dezelfde Claude Max subscription. Heartbeats uitgeschakeld. Agents alleen handmatig triggeren. Claw-code heeft retry pattern: exponential backoff 200ms→2s, max 2 retries (zie claw-code-main/rust/crates/api/src/providers/claw_provider.rs)
- Website crawl timeout na 15 minuten (verhoogd van 5, grote sites nog steeds afgekapt)
- "Overige Paginas" categorie te groot — URL patronen moeten verfijnd worden
- Admin Chat daemon (port 18800) werkend maar Socket.IO events niet broadcasting naar frontend
- Node 25 localStorage warning (gefixt via instrumentation.ts maar warning blijft in logs)
- Reference repos (openclaw, open-webui, context-hub, openviking) zijn verwijderd — alleen paperclip-reference/ en claw-code-main/ bestaan nog als reference

## Vandaag Gebouwd (2 april 2026) — Volledige Tijdlijn

### Fase 1: Samantha Voice Assistant (verwijderd)
- Fish Audio TTS + Google STT + Claude CLI voice wrapper
- Getest met AirPods, latency geoptimaliseerd
- Uiteindelijk Gemini 2.0 Flash als brain geprobeerd (0.7s vs 10s)
- Besluit: verwijderd, niet nodig voor het product

### Fase 2: Architectuur & Organogram
- Volledige SOLARIF architectuur uitgetekend (5 lagen, 7 repos)
- docs/architecture/SOLARIF-ORGANOGRAM.md — technisch
- docs/architecture/MIJNAIBEDRIJF-ORGANOGRAM.md — product/MKB perspectief
- Elke repo → wat we gebruiken → waar het in SOLARIF zit

### Fase 3: Paperclip Agent Team
- Paperclip geinstalleerd (localhost:3100)
- Company "Solarif" aangemaakt, project gekoppeld aan /Desktop/solarif
- CTO agent hired 7 engineers (Frontend, Backend, Agent, Database, DevOps, QA, Integration)
- Alle agents AGENTS.md geschreven met SOLARIF context, skills, B1 UX regels
- Goals hiërarchie aangemaakt (Ship v1.0 → Fix bugs → Integrate Paperclip → Production)

### Fase 4: Sprint 1 — Platform (65/71 done, ~3 uur autonoom)
- Agents werkten autonoom via heartbeats
- Nachtwatch monitoring (20+ check-ins, 7 interventies)
- Build fixes, stuck agent restarts, QA unblock
- 71 issues afgerond in 3 uur

### Fase 5: gstack Integratie
- 8 skills van Garry Tan (YC CEO): browse, qa, review, investigate, health, ship, careful, retro
- Alle agent instructions geüpdatet met gstack workflow

### Fase 6: Sprint 2 — Claw-Code (10/11 done, ~2 uur)
- 141 commands, 184 tools, hooks, session compaction, agent memory, MCP, plugins, permissions
- Alles gekopieerd uit claw-code-main/ en vertaald naar TypeScript
- QA failde SOL-76 (hooks), agent fixte het, QA passeerde daarna

### Fase 7: Sprint 3 — Smart Onboarding (12/13 done, ~1 uur)
- Product Owner agent aangemaakt (beoordeelt vanuit MKB perspectief)
- PO reviewde design vanuit 3 persona's, vond 5 kritieke gaten
- CTO maakte implementatieplan, team bouwde 13 issues
- 25 branche templates, business profile analyzer, workspace generator
- StepManualInput + StepFirstAction (PO suggesties)

### Fase 8: Testing & Bug Fixing (nu)
- Database gereset voor schone onboarding test
- SSE streaming bug ontdekt (Next.js buffert in browser)
- Crawl API werkt server-side maar niet in browser frontend
- Rate limiting ontdekt door agent heartbeats → heartbeats uitgeschakeld
- Bezig met fix: polling-based crawl events
