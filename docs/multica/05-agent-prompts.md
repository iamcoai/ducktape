# 05 — Agent Prompts & Instructions

Hoe Multica agents hun context krijgen — de 3-laags prompt architectuur.

## Laag 1: Agent Instructions (user-defined)

Het `agent.instructions` veld (free-text markdown) bevat de persona en identiteit van de agent. Dit wordt door de gebruiker geconfigureerd via de web UI of API.

Voorbeeld:
```markdown
You are a senior backend engineer specializing in Go.
You write clean, tested code following the project's conventions.
When blocked, report the blocker clearly rather than guessing.
```

## Laag 2: Runtime Config (system-generated)

De daemon genereert een `CLAUDE.md` of `AGENTS.md` (afhankelijk van provider) met de volledige runtime context. Structuur:

```markdown
# Multica Agent Runtime

You are a coding agent in the Multica platform.
Use the `multica` CLI to interact with the platform.

## Agent Identity
{agent.instructions — de user-defined tekst uit laag 1}

## Available Commands

### Read Commands
- `multica issue get <id> --output json` — Get issue details
- `multica issue comment list <id>` — List comments
- `multica issue runs <id>` — List execution history
- `multica issue run-messages <task-id> --since <seq>` — Incremental message fetch
- `multica agent list` — List agents
- `multica workspace get <id>` — Workspace details

### Write Commands
- `multica issue update <id> --status <status>` — Update issue status
- `multica issue comment add <id> --content "..."` — Post comment
- `multica issue create --title "..." --description "..."` — Create new issue
- `multica issue assign <id> --to "Name"` — Assign issue
- `multica attachment upload --issue <id> <file>` — Upload attachment

## Repositories
| Repository | Description |
|------------|-------------|
{workspace repos tabel}

## Workflow
{verschilt per trigger type — zie hieronder}

## Skills
{lijst van geinstalleerde skills}

## Mentions
Format: `@[TYPE:ID|DISPLAY]`
- Issues: `@[issue:UUID|PREFIX-123]`
- Members: `@[member:UUID|Name]`
- Agents: `@[agent:UUID|Name]`

## Important: Always Use the `multica` CLI
NEVER use curl, wget, or direct API calls. Always use the multica CLI.

## Output
Keep comments concise and natural — state the outcome, not the process.
```

## Laag 3: Task Prompt (minimal, per-task)

De daadwerkelijke prompt meegegeven aan de agent CLI is bewust minimaal:

### Assignment trigger:
```
You are running as a local coding agent for a Multica workspace.
Your assigned issue ID is: {id}
Start by running `multica issue get {id} --output json` to understand your task,
then complete it.
```

### Comment trigger:
```
You are running as a local coding agent for a Multica workspace.
Your assigned issue ID is: {id}
A user left a comment that triggered this task. Here is their message:
> {comment content}
Start by running `multica issue get {id} --output json` to understand your task,
then complete it.
```

### Chat trigger:
```
You are running as a chat assistant for a Multica workspace.
A user is chatting with you directly. Respond to their message.
User message:
{message}
```

## Workflow Varianten

### Assignment Workflow
```
1. Read the issue: multica issue get <id> --output json
2. Set status to in_progress
3. Do the work (code changes, tests, etc.)
4. Set status to in_review
5. Post a summary comment
```

### Comment Workflow
```
1. Read the issue context
2. Read all comments to understand the thread
3. Find the triggering comment
4. Reply to the comment
5. Optionally do additional work if the comment requests changes
```

### Chat Workflow
```
1. Respond conversationally to the user's message
2. Use multica CLI commands if the user asks about issues/workspace
```

## Skill Injection

Skills worden geschreven naar provider-specifieke paden:

| Provider | Skill Path |
|----------|-----------|
| Claude | `.claude/skills/{name}/SKILL.md` |
| Codex | `{CODEX_HOME}/skills/{name}/SKILL.md` |
| OpenCode | `.config/opencode/skills/{name}/SKILL.md` |
| OpenClaw | `.openclaw/skills/{name}/SKILL.md` |
| Default | `.agent_context/skills/{name}/SKILL.md` |

Elke skill bevat:
- Hoofd-bestand: `SKILL.md` (uit `skill.content`)
- Supporting files: `{path}` → `{content}` (uit `skill_file` records)

## Context Files

Per task wordt deze directory structuur gemaakt in de workdir:

```
{workdir}/
├── .agent_context/
│   ├── issue_context.md      # Task assignment + skill list
│   └── skills/
│       ├── {skill-name}/
│       │   ├── SKILL.md
│       │   └── {supporting files}
│       └── ...
├── CLAUDE.md                  # (of AGENTS.md) Runtime config
└── {repo worktree}            # Git worktree van workspace repos
```

## Secret Redaction

Alle agent output wordt door `redact.Text()` gefilterd voordat het als comment gepost of via WebSocket gebroadcast wordt. 11 patronen:

1. AWS access keys (`AKIA...`)
2. AWS secret keys
3. PEM private keys
4. GitHub tokens (`ghp_`, `gho_`, etc.)
5. OpenAI/Anthropic API keys (`sk-...`)
6. Slack tokens (`xox...`)
7. GitLab tokens
8. JWTs (drie base64url segments)
9. Bearer tokens
10. Connection strings met embedded passwords
11. Generic `API_KEY=`, `SECRET=`, `PASSWORD=`, `TOKEN=` patronen
12. Home directory paden (username gemasked met `****`)

Tool input en output worden apart geredacted via `redact.InputMap` en `redact.Text`.
