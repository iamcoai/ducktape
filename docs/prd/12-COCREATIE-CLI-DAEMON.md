# PRD 12 — CoCreatie CLI: AI-Powered Admin Daemon

## Status: Design

## Overzicht

De CoCreatie CLI is het hart van het COCREATORS platform. Eén command — `/installeer` — zet alles op: database, dependencies, seeds, start de server met PM2, opent de browser, en de admin doorloopt de onboarding. Daarna draait alles 24/7 op de Mac Mini. De admin bestuurt het platform via twee kanalen: de terminal EN de browser chat interface. Beide praten met dezelfde daemon.

---

## Het Installatie Moment

```bash
# Admin opent terminal op de Mac Mini, runt één command:
cocreatie /installeer

# Wat er gebeurt:
# 1. Check Node.js, PM2, Chromium
# 2. git clone / git pull COCREATORS repo
# 3. npm install
# 4. npx prisma db push
# 5. npm run build
# 6. PM2 start ecosystem (web + daemon + playwright)
# 7. Browser opent http://localhost:3000/setup
# 8. Admin doorloopt onboarding (account, OAuth, website scrape)
# 9. Klaar — alles draait 24/7
```

Na installatie:

```bash
# Admin kan via terminal praten:
cocreatie "hoeveel tokens hebben we deze maand gebruikt?"
cocreatie "scrape https://klant.nl"
cocreatie "voeg een dark mode toe"

# Of via de browser chat (zelfde daemon, zelfde capabilities)
```

---

## Architectuur

```
┌──────────────────────────────────────────────────────────┐
│                      MAC MINI                             │
│                                                           │
│  PM2 Ecosystem (process manager — auto-restart, logs)     │
│  ┌─────────────────────────────────────────────────────┐  │
│  │                                                     │  │
│  │  ┌─────────────────┐    ┌────────────────────────┐  │  │
│  │  │ cocreators-web     │    │ cocreatie-daemon       │  │  │
│  │  │ (Next.js :3000) │◄──►│ (WebSocket :18800)     │  │  │
│  │  │                 │    │                        │  │  │
│  │  │ • User chat     │    │ • claude-private proc  │  │  │
│  │  │ • Admin chat ───┼───►│ • Bash execution       │  │  │
│  │  │ • Dashboard     │    │ • File read/write/edit │  │  │
│  │  │ • Projects      │    │ • Playwright scraping  │  │  │
│  │  │ • Knowledge     │    │ • Database queries     │  │  │
│  │  │ • Agents        │    │ • npm/git/prisma       │  │  │
│  │  │ • Analytics     │    │ • Server management    │  │  │
│  │  │ • Admin panel   │    │ • Self-update          │  │  │
│  │  └─────────────────┘    └────────────────────────┘  │  │
│  │                                                     │  │
│  │  ┌─────────────────┐    ┌────────────────────────┐  │  │
│  │  │ postgresql      │    │ playwright-chromium    │  │  │
│  │  │ (:5432)         │    │ (headless browser)     │  │  │
│  │  └─────────────────┘    └────────────────────────┘  │  │
│  │                                                     │  │
│  └─────────────────────────────────────────────────────┘  │
│                                                           │
│  Terminal: cocreatie "doe iets" ──► zelfde daemon :18800   │
│                                                           │
└──────────────────────────────────────────────────────────┘
```

---

## PM2 Ecosystem

```javascript
// ecosystem.config.js
module.exports = {
  apps: [
    {
      name: 'cocreators-web',
      script: 'node_modules/.bin/next',
      args: 'start',
      cwd: '/Users/admin/cocreators/app',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
    },
    {
      name: 'cocreatie-daemon',
      script: 'cocreatie-cli/daemon.js',
      cwd: '/Users/admin/cocreators',
      env: {
        NODE_ENV: 'production',
        DAEMON_PORT: 18800,
        ANTHROPIC_API_KEY: 'sk-ant-...',
        COCREATORS_ROOT: '/Users/admin/cocreators/app',
      },
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '2G',
      kill_timeout: 10000,
    },
  ],
};
```

**PM2 voordelen:**
- Auto-restart bij crash
- Log management (`pm2 logs`)
- Process monitoring (`pm2 monit`)
- Graceful restart bij updates (`pm2 reload`)
- Startup script (draait na reboot automatisch)
- Zero-downtime deploys

---

## CoCreatie CLI Commands

### Installatie & Setup

```bash
cocreatie /installeer              # Volledige installatie + onboarding
cocreatie /installeer --reset      # Wis alles, opnieuw beginnen
cocreatie /status                  # PM2 status van alle processen
cocreatie /logs                    # Live logs (pm2 logs)
cocreatie /restart                 # Herstart web + daemon
cocreatie /update                  # Git pull → build → PM2 reload
```

### Interactieve Modus

```bash
cocreatie                          # Open interactieve chat (zoals claude)
cocreatie "vraag of opdracht"      # Eenmalige opdracht
cocreatie -p "prompt"              # Non-interactive mode
```

### Platform Management

```bash
cocreatie /scrape https://klant.nl # Playwright website scrape
cocreatie /seed                    # Database seeden
cocreatie /backup                  # Database backup
cocreatie /db-studio               # Open Prisma Studio
```

---

## `/installeer` Command — Volledige Flow

```bash
#!/bin/bash
# cocreatie /installeer

echo "🚀 CoCreatie CLI — COCREATORS Installer"
echo ""

# 1. Check prerequisites
echo "Checking prerequisites..."
command -v node >/dev/null || { echo "❌ Node.js niet gevonden. Installeer via nvm."; exit 1; }
command -v npm >/dev/null || { echo "❌ npm niet gevonden."; exit 1; }

# 2. Install PM2 globally
echo "Installing PM2..."
npm install -g pm2 2>/dev/null

# 3. Install Playwright browsers
echo "Installing Playwright Chromium..."
npx playwright install chromium 2>/dev/null

# 4. Setup project
COCREATORS_ROOT="${COCREATORS_ROOT:-$HOME/cocreators}"
echo "Project root: $COCREATORS_ROOT"

if [ ! -d "$COCREATORS_ROOT/app" ]; then
  echo "Cloning COCREATORS..."
  git clone <repo-url> "$COCREATORS_ROOT"
fi

cd "$COCREATORS_ROOT/app"

# 5. Install dependencies
echo "Installing dependencies..."
npm install

# 6. Setup environment
if [ ! -f .env ]; then
  echo "Creating .env..."
  cp .env.example .env
  # Generate random secret
  SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
  sed -i '' "s/generate_a_random_secret_here/$SECRET/" .env
fi

# 7. Setup database
echo "Setting up database..."
npx prisma db push
npx prisma generate

# 8. Build
echo "Building COCREATORS..."
npm run build

# 9. Start with PM2
echo "Starting services with PM2..."
cd "$COCREATORS_ROOT"
pm2 start ecosystem.config.js
pm2 save
pm2 startup  # Auto-start after reboot

# 10. Wait for server
echo "Waiting for server..."
until curl -s http://localhost:3000/login > /dev/null 2>&1; do
  sleep 1
done

# 11. Open browser
echo ""
echo "✅ COCREATORS is live op http://localhost:3000"
echo ""
echo "Opening browser voor onboarding..."
open http://localhost:3000/setup

echo ""
echo "Na de onboarding kun je de CoCreatie CLI gebruiken:"
echo "  cocreatie                    # Interactieve modus"
echo '  cocreatie "doe iets"         # Directe opdracht'
echo "  cocreatie /status            # Systeem status"
echo "  cocreatie /logs              # Live logs"
echo ""
```

---

## Daemon: WebSocket Server

De daemon draait als PM2 process en accepteert verbindingen van:
1. **Browser** — admin chat interface via `ws://localhost:18800`
2. **Terminal** — `cocreatie` CLI via `ws://localhost:18800`

Beide kanalen praten met dezelfde claude-private instance.

### Protocol

**Client → Daemon:**
```json
{
  "type": "message",
  "content": "Voeg een export knop toe aan analytics",
  "sessionId": "admin-browser-1",
  "source": "browser"  // of "terminal"
}
```

**Daemon → Client (streaming):**
```json
{ "type": "text", "content": "Even de code bekijken..." }
{ "type": "tool_start", "tool": "read_file", "path": "src/app/analytics/page.tsx" }
{ "type": "tool_result", "tool": "read_file", "summary": "248 regels gelezen" }
{ "type": "text", "content": "Ik voeg de export knop toe..." }
{ "type": "tool_start", "tool": "edit_file", "path": "src/app/analytics/page.tsx" }
{ "type": "diff", "file": "src/app/analytics/page.tsx", "additions": 12, "deletions": 0 }
{ "type": "tool_start", "tool": "bash", "command": "npm run build" }
{ "type": "bash_output", "content": "✓ Compiled successfully" }
{ "type": "text", "content": "✅ Export knop toegevoegd. Refresh je browser." }
{ "type": "done", "duration_ms": 4200 }
```

**Status events (broadcast naar alle clients):**
```json
{ "type": "status", "daemon": "idle", "uptime": 86400, "web": "running", "db": "connected" }
{ "type": "notification", "title": "Build completed", "body": "Geen errors" }
{ "type": "update_available", "commits": 3, "message": "3 nieuwe commits op main" }
```

---

## Frontend: Admin Chat Mode

### Toggle in Chat Interface

De admin ziet een toggle bovenaan de chat:

```
[💬 AI Chat]  [⚡ CoCreatie CLI]
```

**AI Chat mode** = normaal chatten via OpenRouter (zoals alle gebruikers)
**CoCreatie CLI mode** = direct verbonden met de daemon

### CoCreatie Chat UI

Verschilt van normale chat:
- **Terminal-achtige output** — code blocks, file diffs, bash output
- **Tool indicators** — toont welke bestanden gelezen/geschreven worden
- **Apply/Reject knoppen** — bij voorgestelde code wijzigingen
- **System status bar** — daemon status, uptime, laatst aktie
- **Quick commands** — knoppen voor /status, /logs, /restart, /update

### Alleen voor ADMIN role

De toggle is alleen zichtbaar voor users met `role: "ADMIN"`. Gewone users zien alleen de normale AI Chat.

---

## Self-Update Flow

```
Admin (browser of terminal): "cocreatie /update"

CoCreatie CLI:
1. git fetch origin main
2. Vergelijk: 3 nieuwe commits
3. "3 updates beschikbaar. Doorgaan? [ja/nee]"
4. Admin: "ja"
5. git pull origin main
6. cd app && npm install
7. npx prisma db push (als schema changed)
8. npm run build
9. pm2 reload cocreators-web --update-env
10. "✅ Update voltooid. Web server herstart, geen downtime."

// Daemon herstart zichzelf:
11. pm2 reload cocreatie-daemon
```

**Bij een gefaalde build:**
```
CoCreatie CLI:
1. npm run build → FAILED
2. "❌ Build gefaald. Rollback naar vorige versie..."
3. git stash (of git checkout HEAD~1)
4. npm run build → OK
5. "Rollback succesvol. Vorige versie draait weer."
6. Notificatie naar admin
```

---

## Socket.IO Integratie

We gebruiken Socket.IO (al in het project) in plaats van raw WebSocket voor:
- Auto-reconnect bij connectie verlies
- Room-based messaging (admin sessies)
- Fallback naar long-polling
- Binary support voor file transfers

```typescript
// Frontend: connect naar daemon
const socket = io('ws://localhost:18800', {
  auth: { token: sessionToken, role: 'ADMIN' },
});

socket.on('text', (data) => { /* stream tekst */ });
socket.on('tool_start', (data) => { /* toon tool indicator */ });
socket.on('diff', (data) => { /* toon file diff */ });
socket.on('bash_output', (data) => { /* toon terminal output */ });
socket.on('done', (data) => { /* klaar */ });
socket.on('status', (data) => { /* update status bar */ });

// Stuur bericht
socket.emit('message', {
  content: 'Voeg een export knop toe',
  sessionId: currentSessionId,
});
```

---

## Terminal CLI Client

```typescript
// cocreatie (terminal command)
// Verbindt met dezelfde daemon via Socket.IO

#!/usr/bin/env node

import { io } from 'socket.io-client';
import readline from 'readline';

const socket = io('ws://localhost:18800', {
  auth: { source: 'terminal' },
});

// Slash commands
if (process.argv[2]?.startsWith('/')) {
  const command = process.argv[2];
  socket.emit('command', { command, args: process.argv.slice(3) });
  socket.on('done', () => process.exit(0));
}

// Eenmalige prompt
else if (process.argv[2]) {
  const prompt = process.argv.slice(2).join(' ');
  socket.emit('message', { content: prompt, source: 'terminal' });
  socket.on('text', (d) => process.stdout.write(d.content));
  socket.on('done', () => { console.log(''); process.exit(0); });
}

// Interactieve modus
else {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log('CoCreatie CLI — typ je opdracht (quit om te stoppen)\n');

  socket.on('text', (d) => process.stdout.write(d.content));
  socket.on('tool_start', (d) => console.log(`\n[${d.tool}] ${d.path || d.command || ''}`));
  socket.on('done', () => { console.log('\n'); rl.prompt(); });

  rl.on('line', (input) => {
    if (input === 'quit') process.exit(0);
    socket.emit('message', { content: input, source: 'terminal' });
  });
  rl.prompt();
}
```

---

## File Structure

```
cocreators/
├── app/                          # Next.js web applicatie (bestaand)
├── cocreatie-cli/
│   ├── bin/
│   │   └── cocreatie             # CLI entry point (symlinked naar /usr/local/bin)
│   ├── daemon.ts                 # WebSocket server + claude-private process manager
│   ├── executor.ts               # Command execution (bash, file ops, etc.)
│   ├── installer.sh              # /installeer command
│   ├── updater.ts                # Self-update logic (git pull, build, pm2 reload)
│   ├── health.ts                 # Health checks voor alle services
│   ├── commands/
│   │   ├── installeer.ts         # Volledige setup flow
│   │   ├── status.ts             # PM2 + service status
│   │   ├── scrape.ts             # Playwright website scrape
│   │   ├── backup.ts             # Database backup
│   │   └── update.ts             # Self-update
│   ├── CLAUDE.md                 # System prompt — kent heel COCREATORS
│   └── package.json
├── ecosystem.config.js           # PM2 process config
├── claude-private                # Binary (niet in git, geïnstalleerd bij /installeer)
└── docs/
    └── prd/12-COCREATIE-CLI-DAEMON.md
```

---

## Implementatiefasen

### Fase 1: PM2 + Installer Script
- `ecosystem.config.js` aanmaken
- `cocreatie-cli/installer.sh` — de `/installeer` flow
- PM2 startup configuratie (auto-start na reboot)
- `cocreatie` symlink naar `/usr/local/bin`
- Test: `cocreatie /installeer` → alles draait

### Fase 2: Daemon + Socket.IO Server
- `daemon.ts` — Socket.IO server op :18800
- claude-private als child process spawnen
- Message routing: client → claude-private → client
- Streaming responses
- Health endpoint

### Fase 3: Terminal Client
- `bin/cocreatie` — CLI met Socket.IO client
- Interactieve modus (readline)
- Eenmalige prompt modus
- Slash commands (/status, /logs, /restart)

### Fase 4: Frontend Admin Chat Mode
- Toggle component: AI Chat ↔ CoCreatie CLI
- Socket.IO client in de chat page
- Streaming rendering (text, code, diffs, bash output)
- Tool indicators + Apply/Reject knoppen
- Alleen zichtbaar voor ADMIN role

### Fase 5: Self-Update + Management
- `/update` command (git pull, build, pm2 reload)
- Rollback bij failed build
- `/backup` command (database dump)
- `/scrape` command (Playwright via daemon)
- Update notificaties in dashboard

### Fase 6: Production Hardening
- PM2 log rotation
- Graceful shutdown handlers
- Auto-recovery bij crash
- SSL/HTTPS setup (voor remote access)
- Firewall configuratie (alleen localhost of LAN)
