# 03 — Backend API

Go backend op Chi router. Alle endpoints, middleware chain, event systeem.

## Middleware Chain

1. `chimw.RequestID` — X-Request-ID header
2. `middleware.RequestLogger` — structured slog request/response logging
3. `chimw.Recoverer` — panic recovery
4. `middleware.ContentSecurityPolicy` — CSP headers
5. `cors.Handler` — CORS (configureerbaar via `CORS_ALLOWED_ORIGINS`)

## Route Groups

### Public (geen auth)
- `GET /health` — `{"status":"ok"}`
- `GET /ws` — WebSocket upgrade (auth via query param of cookie)
- `GET /uploads/*` — lokale file serving
- `POST /auth/send-code` — email OTP
- `POST /auth/verify-code` — verify + login
- `POST /auth/google` — Google OAuth
- `POST /auth/logout` — clear cookies

### Daemon API (`/api/daemon/*`)
Auth: `DaemonAuth` middleware (mdt_ token, PAT fallback, JWT fallback)

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/register` | Register runtimes voor workspace |
| POST | `/deregister` | Mark runtimes offline |
| POST | `/heartbeat` | Keep-alive, ontvang pending pings/updates |
| POST | `/runtimes/{id}/tasks/claim` | Claim volgende task (atomisch) |
| GET | `/runtimes/{id}/tasks/pending` | Lijst pending tasks |
| POST | `/runtimes/{id}/usage` | Report runtime token usage |
| POST | `/runtimes/{id}/ping/{id}/result` | Ping resultaat |
| POST | `/runtimes/{id}/update/{id}/result` | Update resultaat |
| GET | `/tasks/{id}/status` | Poll voor cancellation |
| POST | `/tasks/{id}/start` | Task → running |
| POST | `/tasks/{id}/progress` | Progress update |
| POST | `/tasks/{id}/complete` | Task completion + result |
| POST | `/tasks/{id}/fail` | Task failure |
| POST | `/tasks/{id}/usage` | Per-model token usage |
| POST | `/tasks/{id}/messages` | Batch live output (tool calls, text) |
| GET | `/tasks/{id}/messages` | Fetch messages (supports `since` seq) |

### Protected API (JWT/PAT + CSRF)

**User-scoped:**
- `GET/PATCH /api/me` — profiel
- `POST /api/upload-file` — file upload (max 100MB)
- `GET/POST /api/workspaces` — workspace CRUD
- `GET/POST/DELETE /api/tokens` — PAT management

**Workspace-scoped** (require membership):

#### Issues (~20 endpoints)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/issues/search` | Multi-word search met ranking tiers |
| GET | `/issues` | List met filters (status, priority, assignee, project) |
| POST | `/issues` | Create (polymorphic creator) |
| GET | `/issues/{id}` | Get (supports UUID of PREFIX-NUMBER) |
| PUT | `/issues/{id}` | Update (tracks changes voor events) |
| DELETE | `/issues/{id}` | Delete (cancelt tasks, verwijdert S3 files) |
| POST | `/issues/batch-update` | Bulk update |
| POST | `/issues/batch-delete` | Bulk delete |
| POST | `/issues/{id}/comments` | Nieuw comment (HTML sanitized, triggert agent) |
| GET | `/issues/{id}/comments` | List comments |
| GET | `/issues/{id}/timeline` | Comments + activities merged |
| GET/POST | `/issues/{id}/subscribe` | Subscribe/unsubscribe |
| GET | `/issues/{id}/active-task` | Lopende agent tasks |
| POST | `/issues/{id}/tasks/{id}/cancel` | Cancel agent task |
| GET | `/issues/{id}/task-runs` | Execution historie |
| GET | `/issues/{id}/usage` | Token usage aggregatie |
| POST/DELETE | `/issues/{id}/reactions` | Emoji reacties |
| GET | `/issues/{id}/attachments` | File attachments |
| GET | `/issues/{id}/children` | Sub-issues |

#### Agents (~10 endpoints)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/agents` | List (batch-loads skills) |
| POST | `/agents` | Create (owner/admin only) |
| GET/PUT | `/agents/{id}` | Get/Update |
| POST | `/agents/{id}/archive` | Soft-delete (cancelt pending tasks) |
| POST | `/agents/{id}/restore` | Restore |
| GET | `/agents/{id}/tasks` | Task historie |
| GET/PUT | `/agents/{id}/skills` | Skill assignment |

#### Projects, Skills, Runtimes, Chat, Inbox, Pins
Vergelijkbare CRUD patterns — zie schema documentatie voor details.

## Event System

### Event Bus (`internal/events/bus.go`)
Synchrone in-process pub/sub:
- `Subscribe(eventType, handler)` — type-specifieke handler
- `SubscribeAll(handler)` — globale handler (draait na type-specifieke)
- `Publish(event)` — dispatcht synchroon met panic recovery per handler

### Listener Registratie Volgorde (KRITIEK)
Subscribers → Activity → Notifications. De notification listener queried de subscriber tabel, dus subscribers moeten EERST geschreven zijn.

### Subscriber Listeners
Auto-subscribes users op issues bij:
- `issue:created` → creator + assignee + @mentioned in description
- `issue:updated` → nieuwe assignee + nieuw @mentioned
- `comment:created` → commenter

### Notification Listeners
Creert inbox_items gebaseerd op events:
- Issue assigned → direct naar assignee
- Status/priority/due_date changed → subscriber notificatie
- Comment created → subscriber notificatie + @mention notificaties
- Task failed → subscriber notificatie
- Reaction added → direct naar creator/author

### Activity Listeners
Logt activity_log entries voor: issue created, status/priority/assignee/due_date/title/description changed, task completed/failed.

### WebSocket Broadcasting
- Personal events (inbox:*) → alleen naar target user via `SendToUser`
- Alle andere events → broadcast naar workspace room
- `member:added` → extra send naar uitgenodigde user

## Search Architecture

Issue search gebruikt dynamische SQL (niet sqlc-generated) met ranking tiers:
1. **Exact identifier match** (bijv. "MUL-42") — score 1
2. **Exact title match** — score 2
3. **Title starts with** — score 3
4. **Title contains** — score 4
5. **Description contains** — score 5
6. **Comment contains** — score 6

Multi-word queries worden gecombineerd met AND. pg_bigm GIN indexes versnellen `LIKE '%keyword%'` queries.
