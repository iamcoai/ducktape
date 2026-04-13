# 04 — Agent System

Het hart van Multica. Hoe AI agents werk krijgen, uitvoeren, en rapporteren.

## Concepten

- **Agent** — Een AI medewerker met naam, instructies, skills, en een gebonden runtime
- **Runtime** — Een execution environment (daemon + CLI tool). Provider: claude/codex/openclaw/opencode/hermes
- **Daemon** — Lokaal proces op de developer machine dat runtimes registreert en tasks pollt
- **Task** — Een werk-item in de queue: van `queued` tot `completed`/`failed`
- **Skill** — Herbruikbare instructies die aan agents gekoppeld worden

## Task Lifecycle

```
1. TRIGGER
   ├── Issue assigned to agent → EnqueueTaskForIssue()
   ├── Comment on agent-assigned issue → EnqueueTaskForIssue() + trigger_comment_id
   ├── @mention of agent in comment → EnqueueTaskForMention()
   └── Chat message → EnqueueChatTask()

2. QUEUE (status: queued)
   - Priority mapped: urgent=4, high=3, medium=2, low=1, none=0
   - Coalescing: skip enqueue als er al een queued/dispatched task bestaat voor (issue, agent)

3. CLAIM (status: dispatched)
   - Daemon pollt elke 3s: POST /api/daemon/runtimes/{id}/tasks/claim
   - Atomische claim: UPDATE ... FOR UPDATE SKIP LOCKED
   - Check: agent.max_concurrent_tasks (default 6) niet overschreden
   - Check: daemon.MaxConcurrentTasks (default 20) niet overschreden
   - Per-(issue, agent) serialisatie: task alleen claimbaar als geen andere task dispatched/running

4. START (status: running)
   - Daemon: POST /api/daemon/tasks/{id}/start
   - Agent status → 'working'

5. EXECUTION
   - Daemon spawnt agent CLI met geprepareerde workdir
   - Streamt task_messages (tool_use, tool_result, thinking, text, error)
   - Daemon batch-flusht berichten elke 500ms
   - Agent timeout: 2 uur (configureerbaar)
   - Cancellation polling: daemon checkt elke 5s of task gecancelled is

6. COMPLETION (status: completed/failed)
   - Complete: result JSON + session_id + work_dir opgeslagen
   - Issue tasks: agent comment gepost op issue (tenzij agent al commentde)
   - Chat tasks: assistant reply opgeslagen als chat_message
   - Fail: error als system comment gepost
   - Agent status gereconcilieerd (working → idle als geen andere tasks)
```

## Task Triggers (Detail)

### On Assignment
Wanneer een issue wordt toegewezen aan een agent via UpdateIssue, wordt automatisch een task ge-enqueued.

### On Comment (Smart Suppression)
Wanneer iemand op een agent-assigned issue comment, wordt een task getriggerd TENZIJ:
1. **Comment @mentions anderen maar NIET de assignee** — de comment is niet voor de agent bedoeld
2. **Reply in een mens-naar-mens thread** — tenzij de reply expliciet de assignee @mentioned
3. **@All broadcasts** — worden altijd onderdrukt (bedoeld voor mensen)

### On @Mention
Wanneer een comment een niet-assignee agent @mentioned, wordt een task voor DIE agent gecreeerd. Hierdoor kan je elk agent op elk issue aanroepen.

### Chat
`SendChatMessage` creert een chat task met `chat_session_id` ipv `issue_id`.

## Session Resumption

Cruciaal voor context behoud tussen agent turns:

1. Bij task completion slaat de daemon `session_id` (Claude's interne sessie ID) en `work_dir` op
2. Bij de volgende task voor hetzelfde (agent, issue) paar: `GetLastTaskSession` haalt de vorige sessie op
3. Daemon hergebruikt de workdir via `execenv.Reuse()` ipv een nieuwe te maken
4. `ResumeSessionID` wordt aan de agent CLI meegegeven (Claude's `--resume` flag)
5. Bij mislukte resume: automatische retry met verse sessie, usage van beide pogingen gemerged

## Concurrency Control (3 lagen)

| Laag | Limiet | Enforcement |
|------|--------|-------------|
| Per-agent | `max_concurrent_tasks` (default 6) | Server checkt bij claim via `CountRunningTasks` |
| Per-daemon | `MaxConcurrentTasks` (default 20) | Daemon semaphore (channel van size 20) |
| Per-(issue, agent) | Max 1 pending task | UNIQUE partial index in PostgreSQL |

## Runtime Sweeper (Server-side)

Draait elke **30 seconden** als background goroutine:

### sweepStaleRuntimes()
- Markeert runtimes `offline` als `last_seen_at` > 45 seconden oud (3 gemiste heartbeats)
- Faalt alle dispatched/running tasks van offline runtimes

### sweepStaleTasks()
- **Dispatched > 5 minuten**: dispatched→running zou instant moeten zijn, 5 min = iets kapot
- **Running > 2.5 uur**: default timeout is 2h, 2.5h is safety buffer

### Post-sweep recovery
- Publiceert `task:failed` events
- Reconcileert agent status (working → idle)
- Reset stuck `in_progress` issues naar `todo` als er geen actieve tasks meer zijn
- Respecteert issues die al `in_review` of verder zijn (agent progress behouden)

## Daemon Architecture

### Lifecycle

```
multica daemon start
  → Bind health port 19514 (detecteert al draaiende daemon)
  → Load auth token uit ~/.multica/config.yaml
  → Load watched workspaces
  → Register runtimes per workspace (POST /api/daemon/register)
  → Start background loops:
     - configWatchLoop (5s) — hot-reload workspace changes
     - workspaceSyncLoop (30s) — discover nieuwe workspaces
     - heartbeatLoop (15s) — keep runtimes alive
     - usageScanLoop (5min) — scan lokale usage files, report naar server
     - healthServer (HTTP op port 19514)
  → pollLoop (3s) — claim en execute tasks
  → On shutdown: deregister alle runtimes (5s timeout)
```

### Poll Loop

```
Elke 3 seconden:
  Voor elke geregistreerde runtime:
    Acquire semaphore slot (of skip als op capaciteit)
    POST /api/daemon/runtimes/{id}/tasks/claim
    Als task ontvangen:
      Spawn goroutine → handleTask()
      Break (1 task per poll cycle)
    Anders:
      Release slot, try next runtime
```

Runtimes worden round-robin gepolled. Debug logging elke 20ste lege cycle.

### Execution Environment

Voor elke task schrijft de daemon:
1. **`.agent_context/issue_context.md`** — Task assignment summary
2. **`CLAUDE.md` of `AGENTS.md`** — Volledige runtime config (per provider)
3. **Skills directory** — Elke skill als `{name}/SKILL.md` + supporting files
4. **Environment variables:**
   - `MULTICA_TOKEN`, `MULTICA_SERVER_URL`, `MULTICA_DAEMON_PORT`
   - `MULTICA_WORKSPACE_ID`, `MULTICA_AGENT_NAME`, `MULTICA_AGENT_ID`, `MULTICA_TASK_ID`
   - `PATH` (prepended met multica binary directory)

## Agent Safeguards

| Safeguard | Beschrijving |
|-----------|-------------|
| Agent timeout | 2 uur default, daemon cancelt via context |
| Sweeper timeouts | Dispatched > 5min en running > 2.5h worden force-failed |
| Stale runtime detectie | Runtimes niet heartbeating > 45s → offline, tasks gefaald |
| Issue recovery | Stuck `in_progress` issues zonder tasks → terug naar `todo` |
| Cancellation polling | Elke 5s checkt daemon of task gecancelled is server-side |
| Concurrency cap | Per-agent (6) + per-daemon (20) |
| Unique index | Database-level preventie van duplicate pending tasks |
| Queue coalescing | `HasPendingTaskForIssue` check voor enqueue |
| Archivering | Archived agents krijgen geen nieuwe tasks, lopende worden gecancelled |
| Secret redaction | 11 patronen (API keys, tokens, passwords) gestript uit agent output |
| Output truncation | Tool output max 8192 chars |
