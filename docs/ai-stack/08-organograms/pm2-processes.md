# PM2 Process Layout

Hoe de twee PM2 processen op de host draaien.

```
┌──────────────────────────────────────────────────────────────────┐
│  Mac Mini / VPS / self-hosted server                              │
│                                                                    │
│  ┌──────────────────┐                                              │
│  │  pm2 daemon       │                                              │
│  │  (system wide)    │                                              │
│  └────────┬──────────┘                                              │
│           │                                                          │
│           │ spawns + monitors                                        │
│           ▼                                                          │
│  ┌────────────────────────────┐    ┌────────────────────────────┐  │
│  │  Process 1                  │    │  Process 2                  │  │
│  │  Name: cocreators-web          │    │  Name: cocreatie-daemon     │  │
│  │                              │    │                              │  │
│  │  Script:                     │    │  Script: server.js           │  │
│  │    Docker: server.js         │    │  Cwd: cocreatie-cli/         │  │
│  │    Local: next start         │    │                              │  │
│  │  Cwd: app/                   │    │  Port: 18800                 │  │
│  │                              │    │   (DAEMON_PORT env)          │  │
│  │  Port: 3000                  │    │                              │  │
│  │   (PORT=3000 hardcoded)      │    │  Runtime: Node.js 22+        │  │
│  │  Hostname: 0.0.0.0           │    │                              │  │
│  │   (exposed op LAN)           │    │  Memory: max 2G              │  │
│  │                              │    │  Restart: auto               │  │
│  │  Runtime: Node.js 22+        │    │  Kill timeout: 10s           │  │
│  │   (Next.js 15)               │    │                              │  │
│  │                              │    │  Env:                        │  │
│  │  Memory: max 1G              │    │    NEXTAUTH_SECRET           │  │
│  │  Restart: auto               │    │    COCREATORS_ROOT=../app       │  │
│  │                              │    │    DATABASE_URL              │  │
│  │  Env:                        │    │    ANTHROPIC_API_KEY         │  │
│  │    NODE_ENV=production       │    │    OPENAI_API_KEY            │  │
│  │    PORT=3000                 │    │                              │  │
│  │    HOSTNAME=0.0.0.0          │    │  Status: online              │  │
│  │                              │    │  CPU: laag                   │  │
│  │  Status: online              │    │  Mem: ~60 MB                 │  │
│  │  CPU: variabel               │    │                              │  │
│  │  Mem: ~120 MB                │    │                              │  │
│  └──────────────┬───────────────┘    └──────────────┬───────────────┘  │
│                 │                                    │                 │
│                 │ listens on                         │ listens on      │
│                 │ port 3000                          │ port 18800      │
│                 │                                    │                 │
└─────────────────┼────────────────────────────────────┼─────────────────┘
                  │                                    │
                  ▼                                    ▼
        ┌──────────────────┐                ┌──────────────────┐
        │  HTTP :3000      │                │  Socket.IO :18800│
        │                  │                │                  │
        │  /               │                │  ws:// endpoint  │
        │  /login          │                │  HTTP health     │
        │  /setup          │                │    /api/cocreatie│
        │  /admin          │                │      /health     │
        │  /chat           │                │      /commands   │
        │  /knowledge      │                │                  │
        │  /api/*          │                │                  │
        └──────────────────┘                └──────────────────┘
                ▲                                    ▲
                │                                    │
                │ HTTPS (of HTTP local)             │ WebSocket
                │                                    │
        ┌───────┴────────┐                  ┌────────┴─────────┐
        │  Browser       │                  │  Browser         │
        │  Dashboard     │                  │  Admin Chat      │
        │  Chat          │                  │  via cocreatie-  │
        │  Admin         │                  │  chat.tsx        │
        └────────────────┘                  └──────────────────┘
```

## Process metadata (uit ecosystem.config.js)

### `cocreators-web`

```javascript
{
  name: 'cocreators-web',
  script: hasStandaloneServer ? 'server.js' : 'node_modules/.bin/next',
  args: hasStandaloneServer ? '' : 'start',
  cwd: APP,
  env: {
    NODE_ENV: 'production',
    PORT: 3000,
    HOSTNAME: '0.0.0.0',
  },
  instances: 1,
  autorestart: true,
  watch: false,
  max_memory_restart: '1G',
  log_date_format: 'YYYY-MM-DD HH:mm:ss',
}
```

### `cocreatie-daemon`

```javascript
{
  name: 'cocreatie-daemon',
  script: 'server.js',
  cwd: CLI,
  env: {
    NODE_ENV: 'production',
    DAEMON_PORT: 18800,
    COCREATORS_ROOT: APP,
    NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET || 'cocreators-dev-secret-change-in-production',
    DATABASE_URL: process.env.DATABASE_URL || '',
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || '',
    OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  },
  instances: 1,
  autorestart: true,
  watch: false,
  max_memory_restart: '2G',
  kill_timeout: 10000,
  log_date_format: 'YYYY-MM-DD HH:mm:ss',
}
```

## Start / stop commands

```bash
# Start beide
pm2 start ecosystem.config.js
# Start alleen een
pm2 start ecosystem.config.js --only cocreators-web
pm2 start ecosystem.config.js --only cocreatie-daemon

# Status
pm2 status
pm2 list

# Logs
pm2 logs                  # Alle processen
pm2 logs cocreators-web      # Alleen web
pm2 logs cocreatie-daemon # Alleen daemon
pm2 logs --lines 100      # Laatste 100 regels

# Restart
pm2 restart all           # Beide (downtime!)
pm2 reload cocreators-web    # Zero-downtime
pm2 reload cocreatie-daemon --update-env  # Met env refresh

# Stop
pm2 stop all
pm2 delete all           # Volledig verwijderen uit PM2 lijst

# Save config voor resurrect on reboot
pm2 save
pm2 startup               # Installeer system startup script (handmatig)
pm2 resurrect             # Manual restart saved processes
```

## Monitoring

```bash
pm2 monit                 # Real-time CPU/memory per proces
pm2 show cocreators-web      # Details van één proces
pm2 info cocreators-web      # Idem
```

## Logs locaties

Default PM2 log paden (macOS/Linux):
- `~/.pm2/logs/cocreators-web-out.log` — stdout
- `~/.pm2/logs/cocreators-web-error.log` — stderr
- `~/.pm2/logs/cocreatie-daemon-out.log`
- `~/.pm2/logs/cocreatie-daemon-error.log`
- `~/.pm2/pm2.log` — PM2 daemon zelf

Plus custom logs via `bin/cocreatie`: `cocreators/logs/cocreatie-YYYYMMDD.log`.

## Kill timeout verschil

- `cocreators-web`: geen `kill_timeout` → default 1600ms. Next.js kan meestal snel stoppen.
- `cocreatie-daemon`: `kill_timeout: 10000` (10 seconden). Omdat de daemon open Socket.IO connecties heeft die graceful afgerond moeten worden.

## Memory limits

- `cocreators-web`: 1 GB. Next.js is relatief lean in production.
- `cocreatie-daemon`: 2 GB. Hoger omdat tool loops grote context kunnen genereren.

Bij overschrijding → PM2 restart het proces automatisch. Rudimentary memory leak protection.

## Instance count

Beide `instances: 1` — geen cluster mode. Voor een self-hosted Mac Mini is één proces genoeg. Voor high-load VPS zou cluster mode overwogen kunnen worden, maar vereist extra config (sticky sessions voor Socket.IO, shared state).

## Bij een restart

```
user: cocreatie /restart
  ↓
bash: pm2 restart all
  ↓
PM2 sends SIGTERM to cocreators-web
  ↓ (max 1600ms wait)
PM2 sends SIGKILL if not done
  ↓
cocreators-web restart via script
  ↓
PM2 sends SIGTERM to cocreatie-daemon
  ↓ (max 10000ms wait)
server.js handles SIGTERM → server.close() → exit
  ↓
cocreatie-daemon restart
```

**Downtime**: ~2-3 seconden voor web, ~5-15 seconden voor daemon. Voor production zou je `pm2 reload` moeten gebruiken in plaats van `restart` voor zero-downtime.

## File:line reference

| Item | File:line |
|---|---|
| `ecosystem.config.js` | Hele file (53 regels) |
| `cocreators-web` definition | `:12-27` |
| `cocreatie-daemon` definition | `:29-51` |
| Docker detection | `:8-9` |
| `installer.sh` PM2 start | `installer.sh:205-230` |
| `bin/cocreatie /restart` | `bin/cocreatie:63-67` |
| `bin/cocreatie /status` | `bin/cocreatie:44-57` |
| `bin/cocreatie /logs` | `bin/cocreatie:59-61` |
