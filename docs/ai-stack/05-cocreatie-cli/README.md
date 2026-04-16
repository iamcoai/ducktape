# cocreatie-cli

De hele `cocreatie-cli/` directory: bash wrappers, installer, daemon, bundled Claude Code engine. Dit is de CLI‑zijde van COCREATORS.

## Fysieke inhoud

```
cocreatie-cli/                          (1 package, 1 daemon, 2 binaries, 1 engine)
├── bin/
│   ├── cocreatie           7.3 KB      Primary bash wrapper (slash cmds + delegate to claude)
│   └── cocreatiecli        5.9 KB      Alternatieve wrapper met ASCII banner + bundled engine
├── installer.sh            8.2 KB      8-stappen install flow voor /installeer
├── server.js               43  KB   813 regels daemon (Socket.IO op port 18800)
├── claude-engine.js        13  MB       Bundled Claude Code v2.1.87 fork
├── commands/                            LEEG folder (placeholder)
├── vendor/
│   ├── audio-capture/                   Voice input voor claude-engine
│   └── ripgrep/                         Ripgrep binary voor claude-engine's grep tool
├── sdk-tools.d.ts          117 KB       TypeScript types voor claude-engine (niet gebruikt in runtime)
├── CLAUDE.md               3.8 KB       Instructies voor de daemon
├── package.json            688 bytes    bin: "cocreatie" → bin/cocreatie
├── package-lock.json       151 KB
└── node_modules/           (~180 deps)
```

## Subdocs

| Document | Onderwerp |
|---|---|
| `bin-cocreatie.md` | De primary bash wrapper: slash commands, delegate naar `claude` binary |
| `bin-cocreatiecli.md` | De alt wrapper met banner en `claude-engine.js` direct |
| `installer.md` | `installer.sh` 8-stappen flow |
| `server-daemon.md` | `server.js` 813 regels deep dive |
| `slash-commands.md` | De 27 slash commands in de daemon (functioneel vs stub) |
| `tools.md` | De 8 tools in de daemon |
| `claude-engine.md` | De 13MB bundled Claude Code fork |
| `ecosystem-config.md` | `ecosystem.config.js` PM2 process config |

## Hoe deze onderdelen samenwerken

```
┌───────────────────────────────────────────────────────────┐
│   Terminal                                                  │
└────────────────┬──────────────────────────────────────────┘
                 │
                 │ $ cocreatie /installeer
                 │ $ cocreatie /status
                 │ $ cocreatie "hello"
                 │ $ cocreatie
                 │
                 ▼
  ┌────────────────────────┐          ┌────────────────────────┐
  │  bin/cocreatie         │          │  bin/cocreatiecli      │
  │                        │          │                        │
  │  bash wrapper          │          │  Alt wrapper           │
  │                        │          │                        │
  │  case $1 in            │          │  case $1 in            │
  │   /installeer)         │          │   /installeer)         │
  │   /status)             │          │   /status)             │
  │   /update)             │          │   /update)             │
  │   "") → claude CLI     │          │   "") → claude-engine  │
  │   *) → claude -p       │          │   *) → claude-engine -p│
  │  esac                  │          │  esac                  │
  └──────┬─────────────────┘          └──────┬─────────────────┘
         │                                    │
         │ /installeer                        │
         ▼                                    ▼
  ┌────────────────────────┐          ┌────────────────────────┐
  │  installer.sh          │          │  claude-engine.js      │
  │                        │          │                        │
  │  [1] Prerequisites     │          │  13MB bundled fork van │
  │  [2] npm install       │          │  Claude Code v2.1.87   │
  │  [3] playwright        │          │                        │
  │  [4] .env + secret     │          │  Eigen tool system     │
  │  [5] prisma db push    │          │  Eigen memory          │
  │  [6] next build        │          │  Subagents             │
  │  [7] pm2 start         │          │                        │
  │      ecosystem.config  │          │  Gebruikt              │
  │  [8] open browser      │          │   vendor/ripgrep/      │
  │      http://localhost: │          │   vendor/audio-capture/│
  │      3000/setup        │          │                        │
  └──────┬─────────────────┘          └────────────────────────┘
         │
         ▼
  ┌────────────────────────┐
  │  ecosystem.config.js   │
  │                        │
  │  {                     │
  │    apps: [             │
  │      cocreators-web       │ ── PM2 start → Next.js :3000
  │      cocreatie-daemon  │ ── PM2 start → server.js :18800
  │    ]                   │
  │  }                     │
  └────────────────────────┘
                          │
                          ▼
  ┌──────────────────────────────────────────────────────────┐
  │  cocreatie-daemon (server.js)                             │
  │                                                             │
  │  Express + Socket.IO :18800                                │
  │  pi-ai streamSimple met tool loop                          │
  │  8 tools: read/write/edit/bash/glob/grep/ls/dbQuery        │
  │  27 slash commands                                          │
  │                                                             │
  │  ← Browser cocreatie-chat.tsx via Socket.IO                 │
  │  ← bash "cocreatie /status" via HTTP GET /api/cocreatie/    │
  │    health                                                   │
  └──────────────────────────────────────────────────────────┘
```

## Verwarringspunt: twee binaries

Let op: `bin/cocreatie` en `bin/cocreatiecli` zijn **twee verschillende** bash scripts met veel overlap maar belangrijke verschillen:

| | `cocreatie` | `cocreatiecli` |
|---|---|---|
| Bestand | 7.3 KB, 241 regels | 5.9 KB, 77 regels |
| Banner | Simpele tekst | Groot ASCII art blok |
| Slash commands | Volledig (/installeer, /status, /logs, /restart, /update, /scrape, /backup, /db-studio, /help) | Delegeert meestal naar bin/cocreatie |
| No-args interactieve modus | Delegeert naar **systeem `claude`** of `claude-private` CLI (niet in de repo) | Delegeert naar **bundled `claude-engine.js`** (13MB in de repo) |
| Prompt modus (`cocreatie "..."`) | `claude-private -p "..."` | `claude-engine.js -p "..."` |
| Eindgebruiker | Waarschijnlijk de "officiële" versie | Waarschijnlijk een alternatief experiment |

**Het `bin` veld in `package.json`** is:
```json
"bin": {
  "cocreatie": "bin/cocreatie"
}
```

Dus `cocreatie` is de globale command. `cocreatiecli` is **niet** via `npm` geïnstalleerd als global command — je moet hem via volledig pad aanroepen of manueel op `PATH` zetten.

## Package.json overzicht

```json
{
  "name": "cocreatie-cli",
  "version": "1.0.0",
  "description": "CoCreatie CLI — AI-Powered Admin Daemon voor COCREATORS",
  "bin": {
    "cocreatie": "bin/cocreatie"
  },
  "scripts": {
    "start": "node claude-engine.js",
    "daemon": "node server.js",
    "install-global": "npm link"
  },
  "engines": {
    "node": ">=22"
  },
  "type": "module",
  "dependencies": {
    "@ai-sdk/anthropic": "^3.0.64",
    "@ai-sdk/google": "^3.0.54",
    "@ai-sdk/openai": "^3.0.49",
    "@anthropic-ai/claude-agent-sdk": "^0.2.87",
    "@mariozechner/pi-ai": "^0.64.0",
    "ai": "^6.0.142",
    "cors": "^2.8.6",
    "express": "^5.2.1",
    "socket.io": "^4.8.3",
    "zod": "^4.3.6"
  }
}
```

**Observaties**:
1. **Node ≥ 22** — vereist moderne Node, wat een limitatie is voor oudere Mac Minis
2. **@ai-sdk/*** dependencies — de daemon heeft de Vercel AI SDK packages **wel** geïnstalleerd maar gebruikt ze **niet**. `server.js` gebruikt alleen `pi-ai streamSimple`. De AI SDK packages zijn dode gewicht.
3. **`@anthropic-ai/claude-agent-sdk`** — voor de bundled claude-engine.js
4. **Geen Prisma** — daemon gebruikt sqlite3 shell, niet Prisma client
5. **`"type": "module"`** — ES modules
6. **Script `start`** wijst naar `claude-engine.js`, niet naar de daemon. Verwarrend.
7. **Script `daemon`** is het juiste commando voor de server

## `install-global` script

`"install-global": "npm link"` — maakt de `cocreatie` command globaal beschikbaar door een symlink te maken van `/usr/local/bin/cocreatie` naar `cocreatie-cli/bin/cocreatie`. Dit moet handmatig worden uitgevoerd na git clone.

In de installer.sh wordt dit **niet** automatisch gedaan. De installer start de daemon als PM2 process, maar linkt de cocreatie command niet globaal. Als je `cocreatie /installeer` wilt draaien vanaf een fresh clone, moet je eerst `cd cocreatie-cli && npm link` doen. Dit is een gap in de installer flow.

## Vendor binaries

### `vendor/audio-capture/`

Voor voice input in `claude-engine.js`. Platform-specifiek audio capture binary. Niet gebruikt door `bin/cocreatie` of de `server.js` daemon — alleen door de alt `cocreatiecli` binary via de bundled engine.

### `vendor/ripgrep/`

Platform-specifiek ripgrep binary. Gebruikt door claude-engine's grep tool voor snellere text search dan `grep -r`. **Niet** gebruikt door de daemon (die gebruikt `execSync('grep -rn ...')`).

## `sdk-tools.d.ts`

117 KB TypeScript types file. Bevat type definitions voor de tools en interfaces die de bundled `claude-engine.js` gebruikt. Wordt **niet** compiled of runtime gebruikt — puur voor als iemand TypeScript wil schrijven die praat met de claude engine.

Dit is verwaarloosbare documentatie waarde, maar is een signaal dat de bundled engine veel interne structuur heeft.

## `commands/` lege folder

```
cocreatie-cli/commands/
(empty)
```

Placeholder suggereert dat slash commands als losse files geladen kunnen worden (plugin-achtig pattern). Nooit geïmplementeerd — alle commands zijn hardcoded in `server.js:406-574` en `bin/cocreatie` case statements.

## `CLAUDE.md`

3.8 KB document specifiek voor de daemon. Inhoud (fragment):

```markdown
# Admin Chat CLI — COCREATORS AI Native Workspace Admin

Je bent de Admin Chat CLI, de AI-powered admin daemon van het COCREATORS platform.
Je draait 24/7 en beheert het hele systeem.

## Daemon Server (server.js)
- Start: cd cocreatie-cli && node server.js
- Port: 18800 (configurable via DAEMON_PORT)
- Protocol: Socket.IO (WebSocket) voor streaming chat
- AI Library: pi-ai streamSimple() — zelfde library als OpenClaw
- Tool Loop: Max 10 iteraties

[...]
```

**Let op**: dit is een **aparte** CLAUDE.md van de hoofdrepo's CLAUDE.md. Wordt gebruikt door agents/tools die deze folder als werkdirectory hebben.

## Dependencies analysis

**Wel gebruikt**:
- `express` — HTTP server in server.js
- `socket.io` — WebSocket server in server.js
- `cors` — HTTP CORS middleware
- `@mariozechner/pi-ai` — `streamSimple` voor alle AI calls in daemon

**Niet gebruikt (dode gewicht)**:
- `@ai-sdk/openai`, `@ai-sdk/anthropic`, `@ai-sdk/google` — geïnstalleerd maar niet geïmporteerd door server.js
- `ai` (Vercel AI SDK) — idem
- `zod` — idem
- `@anthropic-ai/claude-agent-sdk` — misschien gebruikt door bundled claude-engine.js, niet door server.js direct

Dit betekent dat de daemon `node_modules` grote overhead heeft (~500 MB+) waarvan 80% niet gebruikt wordt. Voor "curl | bash install on Mac Mini" scenarios is dit aanzienlijk.

## Cross-references

- PM2 config: `ecosystem-config.md`
- Daemon internals: `server-daemon.md`
- Slash commands lijst: `slash-commands.md`
- Tools lijst: `tools.md`
- Installer flow: `installer.md`
- Daemon chat flow: `../04-chat-paths/admin-chat-daemon.md`
- Hoe dit in de vision past: `../11-vision/target-architecture.md`
