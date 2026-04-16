# Product Inventaris — COCREATORS op localhost:3000

## Omvang (april 2026)
- 40 Prisma models
- 105 API routes
- 19 pages
- 45 components
- 48 lib modules
- 360 bestanden, 109K regels code

## Prisma Models (40)
User, ChatSession, ChatFolder, Message, Agent, AgentTask,
KanbanBoard, KanbanColumn, KanbanTask, KnowledgeFile, BrandConfig,
UsageLog, AppSettings, ModelConfig, DocumentVersion, DocumentAuditLog,
MessageDocumentTag, ProviderConnection, AccessGrant, Notification,
Department, Project, ProjectMember, TaskComment, TaskActivity,
ChecklistItem, Plugin, McpServer, Goal, Approval, CostEvent,
Routine, RoutineTrigger, HeartbeatRun, WakeupRequest, BudgetPolicy,
ApprovalComment, AgentActivityLog, AgentMemory, BranchTemplate

## Pages (19)
/ (dashboard), /admin, /agents, /analytics, /approvals, /chat,
/chat/[sessionId], /goals, /kanban, /knowledge, /login, /projects,
/projects/[projectId]/board, /projects/[projectId]/calendar,
/projects/[projectId]/list, /projects/[projectId]/timeline,
/routines, /settings, /setup

## API Route Groepen
- auth/* (12 routes) — NextAuth, OAuth, API keys, provider connections
- chat/* (18 routes) — Sessions, streaming, folders, tags, search, export
- admin/* (20 routes) — Users, branding, crawl, OpenRouter, providers, plugins, MCP
- agents/* (4 routes) — CRUD, execute, heartbeat
- knowledge/* (6 routes) — Files, documents, search, versions, mentions
- kanban/* (10 routes) — Boards, columns, tasks, checklist, comments, activity
- projects/* (4 routes) — CRUD, members, progress
- paperclip/* (8 routes) — Agents, goals, approvals, heartbeat, stats
- routines/* (5 routes) — CRUD, triggers, runs
- overig (18 routes) — Models, notifications, departments, analytics, onboarding, health, settings, support

## Lib Modules
### Core
auth.ts, prisma.ts, encryption.ts, utils.ts, validate.ts, rate-limit.ts

### AI & Providers
provider-config.ts, provider-routing.ts, openrouter-config.ts
providers/: registry.ts, auth-profiles.ts, streaming.ts, pi-ai-adapter.ts, model-discovery.ts, usage-tracker.ts, types.ts

### Chat & Agents
agent-dispatch.ts, agent-memory.ts, agent-kanban-sync.ts
command-registry.ts, tool-registry.ts, hooks.ts, permission-policy.ts
session-compaction.ts, heartbeat-service.ts

### Knowledge
knowledge-processor.ts, knowledge-query.ts
crawl/: crawler.ts, categorizer.ts, content-extractor.ts, robots-parser.ts, sitemap-parser.ts

### Infrastructure
paperclip.ts, cron.ts, task-tracker.ts, notifications.ts, access-control.ts
mcp/: manager.ts, transport.ts, index.ts
plugins/: index.ts
branch-templates.ts

### Stores (Zustand)
chat-store.ts, sidebar-store.ts, agent-store.ts, kanban-store.ts, onboarding-store.ts

## Product Agents (klant-gericht)
Directie Assistent, Verkoop Assistent, Marketing Assistent,
Klantenservice Assistent, Development Assistent, Helpdesk Assistent

Deze worden aangemaakt tijdens onboarding. System prompts zijn klant-gericht, GEEN bouw-instructies.
