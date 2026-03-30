# SOLARIF - AI Native Workspace

## Project Overview
SOLARIF is an AI Native Workspace template combining the best from OpenClaw (gateway/orchestration), Open-WebUI (chat/RAG/session management), Context-Hub (knowledge management), and OpenViking (agent context DB). White-label Docker container customizable per client via automated website scraping.

## Current Status
- **Build**: Passing (TypeScript 0 errors, Next.js build succesvol)
- **Database**: SQLite (local dev), PostgreSQL (production/Docker)
- **Dev server**: `npm run dev` op port 3000
- **Login**: `admin@solarif.ai` / `admin123` (seed data)
- **PRDs**: 10 documenten in `docs/prd/` + `docs/openrouter-admin-integration.md`
- **Open-WebUI features**: Volledig geïntegreerd (chat sidebar, pin/archive/tag/clone/share/folders/search/export)
- **@Document mention**: Werkend — typ @ in chat om Knowledge Base docs te taggen als AI context
- **Audit trail**: MEASMA compliant — DocumentVersion + DocumentAuditLog
- **OpenRouter Admin**: Compleet AI Provider beheer (models, routing, guardrails, per-user access, usage analytics)

## Tech Stack
| Layer | Technology |
|-------|-----------|
| Framework | Next.js 15.3.2 (App Router) |
| Language | TypeScript (strict mode) |
| Styling | Tailwind CSS v4 + ShadCN/UI |
| Design System | REM-based (zero px) |
| State | Zustand + TanStack Query |
| AI SDK | Vercel AI SDK + OpenRouter streaming |
| Auth | NextAuth.js v5 (credentials, JWT, RBAC + canAccessKnowledge + aiEnabled) |
| ORM | Prisma (SQLite dev / PostgreSQL prod) |
| Encryption | AES-256-GCM (API keys encrypted at rest) |
| AI Gateway | OpenRouter (dynamic key, admin model config, routing, guardrails) |
| Realtime | Socket.IO (WebSocket provider) |
| DnD | @dnd-kit (Kanban) |
| Charts | Recharts (Analytics) |
| Scraping | Cheerio (Admin panel) |
| Container | Docker (multi-stage, standalone) |

## Architecture Principles
- Flat component hierarchy — no container-in-container-in-container
- Left sidebar navigation (collapsible, icon-only mode)
- Mobile responsive: bottom tab nav < 48rem
- Server Components by default, `"use client"` only when needed
- All AI calls routed through OpenRouter for model flexibility
- Real auth() everywhere — no more getCurrentUserId() TODOs
- Document context injection via @mention → system message prepend
- Every document action logged to DocumentAuditLog (MEASMA: who/what/when/where)

## Project Structure
```
app/
├── prisma/
│   ├── schema.prisma          # 15 models (User, ChatSession, Message, Agent, KanbanBoard,
│   │                          #   ChatFolder, KnowledgeFile, DocumentVersion, DocumentAuditLog,
│   │                          #   MessageDocumentTag, BrandConfig, UsageLog, AppSettings,
│   │                          #   ModelConfig + extended User/UsageLog fields)
│   ├── seed.ts                # Demo data + default agents + knowledge docs
│   └── dev.db                 # SQLite database (local)
├── src/
│   ├── middleware.ts           # Auth + admin role protection
│   ├── app/
│   │   ├── page.tsx            # Dashboard
│   │   ├── chat/               # Enhanced chat sidebar + [sessionId] streaming + @mention + dynamic model selector
│   │   ├── kanban/             # DnD Kanban board
│   │   ├── knowledge/          # File tree + document editor (versioned edits)
│   │   ├── agents/             # Org chart + agent CRUD + execution
│   │   ├── analytics/          # Recharts usage dashboards
│   │   ├── admin/              # Scraping + branding + users + AI provider (6 sections) + audit trail
│   │   ├── settings/           # Profile + API keys (encrypted) + theme
│   │   ├── login/              # Auth page
│   │   ├── setup/              # First-run wizard
│   │   └── api/                # 30+ REST API routes
│   ├── components/
│   │   ├── ui/                 # 11 ShadCN components
│   │   ├── layout/             # AppSidebar, AppHeader, MobileNav, ThemeProvider, ClientLayout
│   │   ├── chat/               # DocumentMentionPopover, TaggedDocumentChips, DocumentSidePanel
│   │   └── dashboard/          # Dashboard content component
│   └── lib/
│       ├── auth.ts             # NextAuth v5 (credentials + JWT + canAccessKnowledge + aiEnabled)
│       ├── prisma.ts           # Singleton Prisma client
│       ├── encryption.ts       # AES-256-GCM encrypt/decrypt/mask for API keys
│       ├── openrouter-config.ts # getOpenRouterApiKey, getDefaultModel, getRoutingConfig,
│       │                        # getEnabledModels, checkGuardrails (budget/role/user limits)
│       ├── utils.ts            # cn() helper
│       ├── stores/             # 4 Zustand stores (sidebar, chat, agent, kanban)
│       ├── agents/             # Orchestrator engine (streamText via OpenRouter)
│       └── ws/                 # Socket.IO provider + event types
├── Dockerfile                  # Multi-stage build (standalone output)
├── docker-compose.yml          # App + PostgreSQL + Redis
└── .env                        # Local environment config
```

## Code Conventions
- Use `rem` units everywhere, never `px`
- ShadCN components as base building blocks
- Colocate route-specific components in route folders
- Zustand for client state, TanStack Query for server state
- Zod for API input validation
- All enums stored as strings in SQLite (e.g., `"IDLE"`, `"USER"`, `"MEDIUM"`)
- Labels/tags stored as comma-separated strings in SQLite (split on `,`)
- API keys encrypted with AES-256-GCM before storage, never returned in plaintext
- Every document mutation creates a DocumentVersion snapshot + DocumentAuditLog entry
- Auth via `auth()` from `@/lib/auth` — never use placeholder getCurrentUserId()
- Use `getOpenRouterApiKey()` from `@/lib/openrouter-config.ts` — never hardcode API keys
- Call `checkGuardrails(userId, model)` before any AI streaming call
- Use `getDefaultModel()` for fallback model instead of hardcoded `"openai/gpt-4o"`

## Key Commands
```bash
npm run dev          # Dev server (localhost:3000)
npm run build        # Production build
npm run lint         # ESLint check
npx prisma db push   # Sync schema to database
npx prisma generate  # Regenerate Prisma client
npx prisma studio    # Visual DB browser
npx tsx prisma/seed.ts  # Seed demo data
npm run docker       # Build Docker image
```

## API Routes
| Route | Methods | Purpose |
|-------|---------|---------|
| `/api/auth/[...nextauth]` | GET, POST | NextAuth endpoints |
| `/api/auth/setup` | POST | First-run admin account creation |
| `/api/chat` | GET, POST | List/create sessions (excl. archived) |
| `/api/chat/[id]` | GET, PATCH, DELETE | Single session ops |
| `/api/chat/[id]/stream` | POST | SSE streaming + @doc injection + audit |
| `/api/chat/[id]/pin` | GET, POST | Toggle pin status |
| `/api/chat/[id]/archive` | POST | Toggle archive status |
| `/api/chat/[id]/share` | POST, DELETE | Generate/remove share link |
| `/api/chat/[id]/clone` | POST | Duplicate chat with messages |
| `/api/chat/[id]/tags` | GET, POST, DELETE | Tag management per chat |
| `/api/chat/search` | GET | Full-text search across chats |
| `/api/chat/archived` | GET | List archived chats |
| `/api/chat/pinned` | GET | List pinned chats |
| `/api/chat/tags` | GET | List all unique tags |
| `/api/chat/folders` | GET, POST | Chat folder CRUD |
| `/api/chat/folders/[id]` | PATCH, DELETE | Update/delete folder |
| `/api/chat/import` | POST | Import chats from JSON |
| `/api/chat/export` | GET | Export all chats as JSON |
| `/api/agents` | GET, POST | List/create agents |
| `/api/agents/[id]` | GET, PATCH, DELETE | Single agent ops |
| `/api/agents/[id]/execute` | POST | Execute agent (streaming) |
| `/api/kanban/boards` | GET, POST | Board CRUD |
| `/api/kanban/columns` | POST, PATCH, DELETE | Column CRUD |
| `/api/kanban/tasks` | GET, POST, PATCH | Task CRUD + reorder |
| `/api/knowledge/files` | GET, POST, PATCH, DELETE | File tree CRUD |
| `/api/knowledge/documents` | GET, PUT | Document content (versioned + audited) |
| `/api/knowledge/documents/[id]/versions` | GET | Document version history |
| `/api/knowledge/search` | GET | Full-text search |
| `/api/knowledge/search-for-mention` | GET | @mention autocomplete (permission-gated) |
| `/api/analytics` | GET | Usage metrics (aggregated) |
| `/api/admin/scrape` | POST | Website scraping (Cheerio) |
| `/api/admin/branding` | GET, POST | Brand config |
| `/api/admin/deploy` | GET | Deployment health check |
| `/api/admin/audit-log` | GET | Document audit trail (filterable, paginated) |
| `/api/admin/users/[id]/permissions` | PUT | Toggle canAccessKnowledge per user |
| `/api/admin/openrouter/status` | GET | Live connection test + account info |
| `/api/admin/openrouter/key` | POST | Update/rotate API key (encrypted) |
| `/api/models` | GET | Public: enabled models for chat selector (from ModelConfig) |
| `/api/admin/openrouter/models` | GET, POST | GET: curated catalog (recommended+premium+enabled). POST: Smart Sync (enables only 3 recommended, disables rest) |
| `/api/admin/openrouter/models/config` | POST | Enable/disable models, set default |
| `/api/admin/openrouter/routing` | GET, POST | Routing prefs (sort, providers, fallbacks, pricing) |
| `/api/admin/openrouter/usage` | GET | Usage analytics (per date/model/user, with filters) |
| `/api/admin/openrouter/usage/export` | GET | CSV export of usage data |
| `/api/admin/openrouter/guardrails` | GET, POST | Budget limits, request limits, model allowlists |
| `/api/admin/openrouter/users` | GET, PATCH | Per-user AI access, allowlists, budget overrides |
| `/api/settings` | GET, POST | App settings (encrypted for API keys) |
| `/api/settings/profile` | GET, PATCH | User profile update |

## Dashboard Pages
| Route | Page | Key Features |
|-------|------|-------------|
| `/` | Dashboard | Metrics, agent status, activity feed, quick actions |
| `/chat` | Chat Sidebar | Pinned section, folders, time-grouped list, search, tags filter, context menu (rename/pin/archive/clone/share/move/delete), import/export, archived modal |
| `/chat/[sessionId]` | Chat Session | Streaming, markdown+code, @document mention, tagged doc chips, message actions, stop generation, doc side panel, **dynamic model selector from API** |
| `/kanban` | Kanban Board | 5 columns, DnD, priority badges, filters |
| `/knowledge` | Knowledge Base | File tree, document editor, auto-save, tags |
| `/agents` | Agent Management | Org chart, CRUD, streaming execution |
| `/analytics` | Usage Analytics | Token/cost charts, agent performance |
| `/settings` | Settings | Profile save, encrypted API key storage, theme toggle |
| `/admin` | Admin Panel | Client setup, branding, users, **AI Provider** (6 sections), **audit trail** |
| `/login` | Login | Email + password |
| `/setup` | Setup Wizard | Account, API key, optional website scrape |

## Chat Features (Open-WebUI Parity)
### Session Management
Pin, archive, rename (inline), delete (with confirm), clone, share (link), tags, move to folder, search, time grouping (Today/Yesterday/Last 7 Days/Last 30 Days/Older), import/export JSON

### @Document Mention
1. User types `@` → autocomplete popover shows Knowledge Base files
2. Select document → `@[Doc Name]` token in textarea + chip above input
3. On send: document content injected as system message (max 8K chars/doc, 20K total)
4. In rendered messages: `@[DocName]` shown as clickable badge → opens DocumentSidePanel
5. Permission-gated: only users with `canAccessKnowledge=true`

### Document Side Panel (from chat)
- Slide-in panel: view/edit document name, content, tags
- Auto-save with 2s debounce
- Version history viewer
- All edits create DocumentVersion snapshot + audit log with source="CHAT"

### Message Features
Markdown rendering, code blocks with syntax label + copy button, message timestamps, copy/edit/delete/regenerate actions on hover, stop generation button

## Audit Trail (MEASMA)
### Models
- **DocumentVersion**: id, knowledgeFileId, version, content, name, tags, editedById, source, sessionId, changeNote, createdAt
- **DocumentAuditLog**: id, action (VIEW/EDIT/TAG_IN_CHAT/DISCUSS), knowledgeFileId, userId, sessionId, messageId, source (CHAT/KNOWLEDGE_PAGE), details (JSON), createdAt
- **MessageDocumentTag**: messageId ↔ knowledgeFileId join table

### What Gets Logged
| Action | Trigger | Source |
|--------|---------|--------|
| VIEW | Document opened/fetched | KNOWLEDGE_PAGE |
| EDIT | Document content/name/tags updated | CHAT or KNOWLEDGE_PAGE |
| TAG_IN_CHAT | Document tagged with @ in chat message | CHAT |

### Admin Audit Tab
- Filterable by action type, date range
- Table: date, user, action (color-coded), document, source, session link
- Paginated (25 per page)

## OpenRouter Admin Integration
Complete AI provider management built into Admin → AI Provider tab (6 sub-sections):

### Sub-sections
| Section | Features |
|---------|----------|
| **Connection** | Live status check, account info, key rotation |
| **Models** | Smart Sync: fetches from OpenRouter, auto-enables only 3 recommended (Claude Opus 4.6, GPT-5.4, Grok 4.20), rest disabled. Premium labs first, recent models only. Search/filter/enable per model. |
| **Routing** | Sort by price/throughput/latency, provider allow/ignore lists, fallback models, data collection, max price |
| **Usage** | Date-ranged analytics (7/14/30/90d), per-model/user/day breakdowns, CSV export, summary cards |
| **Guardrails** | Global monthly budget, per-user monthly budget, per-user daily request limit, role-based model allowlists, budget alert banners (>75%) |
| **User Access** | Per-user AI enable/disable toggle, model allowlists, budget overrides, monthly usage stats |

### Shared Library (`src/lib/openrouter-config.ts`)
| Function | Purpose |
|----------|---------|
| `getOpenRouterApiKey()` | Decrypt API key from DB, fallback to env var |
| `getDefaultModel()` | Admin-configured default model |
| `getRoutingConfig()` | Build OpenRouter provider metadata from admin config |
| `getEnabledModels()` | List of enabled model IDs |
| `checkGuardrails(userId, model)` | Check ALL limits: aiEnabled, role allowlist, user allowlist, global budget, user budget, daily requests |

### Extended Models
- **User**: +`aiEnabled`, +`aiModelAllowlist`, +`aiBudgetOverride`
- **UsageLog**: +`promptTokens`, +`completionTokens`, +`latencyMs`, +`status`
- **ModelConfig**: new model for per-model admin settings

### Integration Points
- `POST /api/chat/[id]/stream` — uses dynamic key, guardrails check, routing config, enhanced logging
- `POST /api/agents/[id]/execute` — uses dynamic key, guardrails check, latency + cost logging
- `src/lib/agents/orchestrator.ts` — uses dynamic key + default model

## Permission System
- **User.canAccessKnowledge** (Boolean, default: true) — document @mention access
- **User.aiEnabled** (Boolean, default: true) — AI chat/agent access
- **User.aiModelAllowlist** (String, comma-sep) — restrict which models a user can use
- **User.aiBudgetOverride** (Float, nullable) — custom monthly budget (null = global default)
- `canAccessKnowledge` propagated through NextAuth JWT → session.user
- `aiEnabled` + model allowlist + budget checked via `checkGuardrails()` before every AI call
- Admin toggles via `PUT /api/admin/users/[id]/permissions` and Admin → AI Provider → User Access

## Recommended Models (MKB Nederland)
Default-enabled via Sync — designed for business users who don't know which model to pick:
| Model | ID | Output /1M | Why |
|-------|-----|-----------|-----|
| **Claude Opus 4.6** | `anthropic/claude-opus-4.6` | $25 | Best reasoning, 1M context, default model |
| **GPT-5.4** | `openai/gpt-5.4` | $15 | Latest OpenAI flagship |
| **Grok 4.20 Beta** | `x-ai/grok-4.20-beta` | $6 | Cost-effective, 2M context |

Sync disables everything else. Admin can manually enable more from the catalog. Models tagged `Recommended` with green badge in admin UI. Only premium labs (Anthropic, OpenAI, xAI, Google, Mistral) shown in catalog — no old versions, no niche tools, no :free variants.

## Agent Hierarchy
- **Orchestrator** — Chief of Staff, coordinates all agents
  - Research Agent (gpt-4o)
  - Content Agent (claude-3.5-sonnet)
  - Task Agent (gpt-4o-mini)
  - Knowledge Agent (gpt-4o)
- Custom agents creatable via `/agents` page

## Known Limitations (Local Dev)
- SQLite: no `mode: 'insensitive'` search, no `skipDuplicates` on createMany, arrays as comma-separated strings
- OpenRouter API key required for chat/agent streaming (save via Settings or Admin → AI Provider)
- Socket.IO WebSocket server not yet wired to Next.js custom server (events defined but not broadcasting live)
- No Redis for local dev (background jobs via BullMQ skipped)
- Document search in @mention is case-sensitive (SQLite limitation)
- OpenRouter model catalog cached 5 min in-memory (no Redis cache)
- Usage analytics charts in AI Provider tab are table-based (Recharts integration planned)
- Model sync resets all to disabled except 3 recommended — admin must re-enable manually after sync if they want extras
