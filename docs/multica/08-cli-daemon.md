# 08 — CLI & Daemon

## Installation

```bash
# Homebrew (aanbevolen)
brew tap multica-ai/tap && brew install multica

# Of via install script
curl -fsSL https://raw.githubusercontent.com/multica-ai/multica/main/scripts/install.sh | bash

# Self-host modus
curl -fsSL https://raw.githubusercontent.com/multica-ai/multica/main/scripts/install.sh | bash -s -- --local

# Update
multica update
```

## Setup Flow

```bash
multica setup              # Cloud: configure + login + start daemon
multica setup --local      # Self-hosted: configure for localhost
```

1. Configureert server URL
2. Opent browser voor OAuth login
3. Creert 90-dagen PAT
4. Ontdekt workspaces
5. Start daemon automatisch

## CLI Commands

### Auth
| Command | Description |
|---------|-------------|
| `multica login` | Browser OAuth, creert PAT |
| `multica login --token` | Paste token direct (headless) |
| `multica auth status` | Server, user, token validiteit |
| `multica auth logout` | Verwijder opgeslagen token |

### Issues
| Command | Description |
|---------|-------------|
| `multica issue list` | List (filters: --status, --priority, --assignee, --limit) |
| `multica issue get <id>` | Details (--output json) |
| `multica issue create --title "..."` | Create (--description, --status, --priority, --assignee, --parent, --due-date) |
| `multica issue update <id>` | Update velden |
| `multica issue assign <id> --to "Name"` | Toewijzen |
| `multica issue status <id> <status>` | Status wijzigen |
| `multica issue comment list <id>` | List comments |
| `multica issue comment add <id> --content "..."` | Comment (--parent voor reply) |
| `multica issue close <id>` | Status → done |
| `multica issue runs <id>` | Execution historie |
| `multica issue run-messages <task-id>` | Messages (--since <seq> voor incremental) |

### Projects
| Command | Description |
|---------|-------------|
| `multica project list/create/view/update/delete` | Project CRUD |

### Agents & Skills
| Command | Description |
|---------|-------------|
| `multica agent list/view/create` | Agent management |
| `multica skill list/view/create/update/delete/import` | Skill management |

### Workspace
| Command | Description |
|---------|-------------|
| `multica workspace list` | Workspaces (watched gemarkeerd met *) |
| `multica workspace watch/unwatch <id>` | Watch/unwatch |
| `multica workspace get <id>` | Details |
| `multica workspace members <id>` | Members |
| `multica workspace context` | Get/set workspace context |
| `multica repo list/add/remove` | Repo management |

### Daemon
| Command | Description |
|---------|-------------|
| `multica daemon start` | Start (background, logs naar ~/.multica/daemon.log) |
| `multica daemon start --foreground` | Foreground voor debugging |
| `multica daemon stop` | Stop |
| `multica daemon status` | PID, uptime, agents, workspaces |
| `multica daemon logs [-f] [-n 100]` | Logs |
| `multica daemon token` | Genereer daemon token |

### Runtime
| Command | Description |
|---------|-------------|
| `multica runtime list/ping/update/delete` | Runtime management |

### Config
| Command | Description |
|---------|-------------|
| `multica config show` | Huidige config |
| `multica config local [--port N]` | Configure voor localhost |
| `multica config set <key> <value>` | Set waarde |

### Other
| Command | Description |
|---------|-------------|
| `multica attachment upload --issue <id> <file>` | File upload |
| `multica update` | Self-update |
| `multica version` | Versie info |

Output: `--output table` (default) of `--output json`.

## Daemon Configuration

| Setting | Default | Env Var |
|---------|---------|---------|
| Poll interval | 3s | `MULTICA_POLL_INTERVAL` |
| Heartbeat interval | 15s | `MULTICA_HEARTBEAT_INTERVAL` |
| Agent timeout | 2h | `MULTICA_AGENT_TIMEOUT` |
| Max concurrent tasks | 20 | `MULTICA_MAX_CONCURRENT_TASKS` |
| Health port | 19514 | `MULTICA_HEALTH_PORT` |
| Workspaces root | ~/multica_workspaces | `MULTICA_WORKSPACES_ROOT` |

Per-agent overrides: `MULTICA_<AGENT>_PATH`, `MULTICA_<AGENT>_MODEL`

## Profiles

Meerdere daemons op dezelfde machine (bijv. staging + production):
```bash
multica --profile staging login
multica --profile staging daemon start
```

Elk profiel krijgt eigen config directory, daemon state, health port, en workspace root: `~/.multica/profiles/<name>/`.

## Supported Agent Runtimes

| Runtime | CLI | Detection |
|---------|-----|-----------|
| Claude Code | `claude` | `claude --version` |
| Codex | `codex` | `codex --version` |
| OpenClaw | `openclaw` | `openclaw --version` |
| OpenCode | `opencode` | `opencode --version` |
| Hermes | `hermes` | `hermes --version` |

De daemon detecteert automatisch welke CLIs geinstalleerd zijn en registreert een runtime per gevonden CLI per watched workspace.
