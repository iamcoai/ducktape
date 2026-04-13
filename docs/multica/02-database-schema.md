# 02 — Database Schema

PostgreSQL 17 + pgvector + pg_bigm. 31 tabellen, 39 migratie-paren. sqlc voor type-safe Go queries.

## Complete Table Overview

### Core Tenancy

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `user` | Platform gebruikers | id, name, email (unique), avatar_url |
| `workspace` | Multi-tenant workspace | id, name, slug (unique), context, repos (JSONB), issue_prefix, issue_counter |
| `member` | User ↔ Workspace koppeling | workspace_id, user_id, role (owner/admin/member) |

### Agent System

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `agent` | AI agent definitie | workspace_id, name, instructions, runtime_id FK, visibility (workspace/private), status (idle/working/blocked/error/offline), max_concurrent_tasks (default 6), archived_at |
| `agent_runtime` | Execution environment | workspace_id, daemon_id, provider (claude/codex/openclaw/opencode/hermes), status (online/offline), last_seen_at |
| `agent_task_queue` | Task lifecycle | agent_id, runtime_id, issue_id (nullable), chat_session_id (nullable), status (queued→dispatched→running→completed/failed/cancelled), priority, session_id, work_dir, trigger_comment_id |
| `task_message` | Agent execution output | task_id, seq, type (tool_use/tool_result/thinking/text/error), tool, content, input (JSONB), output |
| `task_usage` | Per-task token usage | task_id, provider, model, input/output/cache_read/cache_write tokens |
| `runtime_usage` | Daily runtime aggregatie | runtime_id, date, provider, model, token counts |
| `daemon_connection` | Legacy daemon state | agent_id, daemon_id, status |
| `daemon_token` | Daemon auth tokens | token_hash (SHA-256), workspace_id, daemon_id, expires_at |

### Issue Tracking

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `issue` | Hoofd-entiteit | workspace_id, title, description, status (7 values), priority (5 values), assignee_type+assignee_id (polymorf), creator_type+creator_id, parent_issue_id (self-ref), project_id, number, position |
| `issue_label` | Labels | workspace_id, name, color |
| `issue_to_label` | M2M junction | issue_id, label_id |
| `issue_dependency` | Afhankelijkheden | issue_id, depends_on_issue_id, type (blocks/blocked_by/related) |
| `issue_subscriber` | Notificatie abonnees | issue_id, user_type+user_id (polymorf), reason (creator/assignee/commenter/mentioned/manual) |
| `issue_reaction` | Emoji reacties op issues | issue_id, actor_type+actor_id, emoji |
| `comment` | Issue comments | issue_id, workspace_id, author_type+author_id (polymorf), content, type (comment/status_change/progress_update/system), parent_id (threaded) |
| `comment_reaction` | Emoji reacties op comments | comment_id, actor_type+actor_id, emoji |
| `attachment` | File uploads | workspace_id, issue_id, comment_id, uploader_type+uploader_id, filename, url, content_type, size_bytes |
| `activity_log` | Audit trail | workspace_id, issue_id, actor_type+actor_id, action, details (JSONB) |
| `inbox_item` | Notificaties | workspace_id, recipient_type+recipient_id, type, severity (action_required/attention/info), issue_id, title, body, read, archived, details (JSONB) |

### Projects & Pins

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `project` | Projecten | workspace_id, title, status (planned/in_progress/paused/completed/cancelled), priority, lead_type+lead_id |
| `pinned_item` | Sidebar pins | workspace_id, user_id, item_type (issue/project), item_id, position |

### Chat

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `chat_session` | Chat gesprekken | workspace_id, agent_id, creator_id, title, session_id, work_dir, status (active/archived) |
| `chat_message` | Chat berichten | chat_session_id, role (user/assistant), content, task_id |

### Skills

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `skill` | Herbruikbare agent skills | workspace_id, name (unique per ws), description, content, config (JSONB) |
| `skill_file` | Supporting skill files | skill_id, path (unique per skill), content |
| `agent_skill` | M2M junction | agent_id, skill_id |

### Auth

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `verification_code` | Email OTP codes | email, code, expires_at, used, attempts |
| `personal_access_token` | PAT tokens | user_id, token_hash (SHA-256), token_prefix (mul_...), expires_at, revoked |

## Key Enums

### Issue Status (7 states)
`backlog` → `todo` → `in_progress` → `in_review` → `done` | `blocked` | `cancelled`

### Issue Priority (5 levels)
`urgent` (4) > `high` (3) > `medium` (2) > `low` (1) > `none` (0)

### Agent Task Status (6 states)
`queued` → `dispatched` → `running` → `completed` | `failed` | `cancelled`

### Agent Status (5 states)
`idle` | `working` | `blocked` | `error` | `offline`

### Polymorphic Actor Pattern
Overal in het schema worden mens en agent als gelijkwaardige actoren behandeld:
- `assignee_type` + `assignee_id` op issues
- `creator_type` + `creator_id` op issues
- `author_type` + `author_id` op comments
- `actor_type` + `actor_id` op activity_log, inbox_item, reactions
- `recipient_type` + `recipient_id` op inbox_item
- `user_type` + `user_id` op issue_subscriber

Mogelijke waarden: `'member'` of `'agent'` (activity_log ook `'system'`)

## Key Indexes & Constraints

- **One pending task per (issue, agent):** `UNIQUE ON (issue_id, agent_id) WHERE status IN ('queued','dispatched')` — database-level safety net tegen duplicate tasks
- **pg_bigm GIN indexes** op `LOWER(issue.title)`, `LOWER(issue.description)`, `LOWER(comment.content)`, `LOWER(project.title)`, `LOWER(project.description)` — voor `LIKE '%keyword%'` search
- **Task claim concurrency:** `FOR UPDATE SKIP LOCKED` op de claim query
- **Issue numbering:** `UNIQUE (workspace_id, number)` + atomic `IncrementIssueCounter`

## Entity Relationship Summary

```
user ──< member >── workspace
                     ├──< agent_runtime ──< agent ──< agent_task_queue ──< task_message
                     │                                                 ──< task_usage
                     │                   ──< agent_skill >── skill ──< skill_file
                     ├──< issue ──< comment ──< comment_reaction
                     │          ──< issue_subscriber
                     │          ──< issue_reaction
                     │          ──< attachment
                     │          ──< activity_log
                     │          ──< inbox_item
                     │          ──< agent_task_queue
                     ├──< project ──< issue (via project_id)
                     ├──< chat_session ──< chat_message
                     │                 ──< agent_task_queue (via chat_session_id)
                     └──< daemon_token
user ──< personal_access_token
```
