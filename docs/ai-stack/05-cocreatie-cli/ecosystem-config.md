# `ecosystem.config.js` — PM2 Process Configuration

53 regels JavaScript. Defines de twee PM2 processen die COCREATORS draait: `cocreators-web` (Next.js) en `cocreatie-daemon` (Admin Chat server.js).

## Volledige file

```javascript
const path = require('path')
const fs = require('fs')

const ROOT = __dirname
const APP = path.join(ROOT, 'app')
const CLI = path.join(ROOT, 'cocreatie-cli')

// Docker standalone build produces server.js; local dev uses next start
const hasStandaloneServer = fs.existsSync(path.join(APP, 'server.js'))

module.exports = {
  apps: [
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
    },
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
    },
  ],
}
```

## Path resolution (regel 1-6)

```javascript
const ROOT = __dirname
const APP = path.join(ROOT, 'app')
const CLI = path.join(ROOT, 'cocreatie-cli')
```

Relatief aan de locatie van `ecosystem.config.js` zelf, dat in de repo root staat. Dus:
- `ROOT` = `/Users/christianbleeker/Desktop/cocreators/`
- `APP` = `/Users/christianbleeker/Desktop/cocreators/app/`
- `CLI` = `/Users/christianbleeker/Desktop/cocreators/cocreatie-cli/`

## Docker vs local dev detection (regel 8-9)

```javascript
const hasStandaloneServer = fs.existsSync(path.join(APP, 'server.js'))
```

**Docker build** produceert een `app/server.js` file (Next.js standalone output). **Local dev** heeft dit niet — Next.js wordt gedraaid via `next start` van de cli.

Afhankelijk van welke situatie, wordt `script` en `args` voor `cocreators-web` anders gezet:

- Docker: `script: 'server.js'`, `args: ''` — run de standalone server direct
- Local: `script: 'node_modules/.bin/next'`, `args: 'start'` — run `next start`

Beide starten effectief de Next.js server op port 3000, maar via andere paden.

## App 1: `cocreators-web`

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

**Velden**:

- **`name`**: `'cocreators-web'` — wordt gebruikt in `pm2 restart cocreators-web`, `pm2 logs cocreators-web`, etc.
- **`script`**: wisselt per Docker/local (zie boven)
- **`cwd`**: `cocreators/app/` — Next.js draait uit deze directory
- **`env.NODE_ENV`**: `production` — belangrijk voor Next.js build detection
- **`env.PORT`**: `3000` — hardcoded. Geen env var fallback
- **`env.HOSTNAME`**: `0.0.0.0` — luistert op alle interfaces (niet alleen localhost). **Dit maakt de server bereikbaar van andere machines in het LAN**. Voor lokaal dev ok, voor self-hosted op een VPS is dit **gevaarlijk** als er geen firewall is
- **`instances: 1`**: geen cluster mode, één proces
- **`autorestart: true`**: PM2 restart bij crash
- **`watch: false`**: geen file watching voor auto-reload (dat zou `next dev` zijn)
- **`max_memory_restart: '1G'`**: als het proces meer dan 1 GB gebruikt, restart. Safety net tegen memory leaks
- **`log_date_format`**: timestamp format in PM2 logs

**Missing**:
- Geen `error_file` of `out_file` — default PM2 log locaties
- Geen `env_file` — env vars worden uit de PM2 config gelezen, niet uit `.env`. Dit betekent dat wijzigingen aan `.env` **niet** automatisch door PM2 opgepikt worden. Je moet `pm2 reload --update-env` draaien na `.env` change.

## App 2: `cocreatie-daemon`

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

**Verschillen met `cocreators-web`**:

- **`script: 'server.js'`** — directe script naam (in cwd)
- **`cwd: CLI`** — draait uit `cocreatie-cli/` directory
- **`env.DAEMON_PORT: 18800`** — voor `server.js` te lezen via `process.env.DAEMON_PORT`
- **`env.COCREATORS_ROOT: APP`** — absoluut pad naar `cocreators/app/`, voor de daemon's DB access + file tools
- **`env.NEXTAUTH_SECRET`** — cruciaal: moet match met de web app voor encryption compatibility
- **`env.DATABASE_URL`** — voor Docker Postgres mode (fallback "")
- **`env.ANTHROPIC_API_KEY`** en **`env.OPENAI_API_KEY`** — fallback voor Docker mode waar de sqlite3 shell-exec niet werkt. In local dev worden deze niet gebruikt (daemon leest uit DB)
- **`max_memory_restart: '2G'`** — hogere limit dan web. Rationale onbekend (misschien omdat tool loops context groei?)
- **`kill_timeout: 10000`** — 10 seconden voor graceful shutdown. Belangrijk voor de daemon om open Socket.IO connecties af te ronden

**Missing**:
- Geen `GOOGLE_API_KEY` env var fallback — inconsistent met Anthropic/OpenAI. Betekent dat in Docker mode Google niet werkt als daemon provider fallback.

## Env var cascade voor NEXTAUTH_SECRET

```javascript
NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET || 'cocreators-dev-secret-change-in-production',
```

**Lees volgorde**:
1. `process.env.NEXTAUTH_SECRET` — als gezet in shell voor `pm2 start`
2. Fallback: `'cocreators-dev-secret-change-in-production'`

**Belangrijke gotcha**: PM2 moet gestart worden met de env var gezet. `installer.sh` doet dit niet expliciet — het writes de env var naar `app/.env` (regel 154) maar die file wordt door de daemon **niet** gelezen (de daemon heeft geen dotenv load).

**Gevolg**: in local dev, `installer.sh` genereert een random `NEXTAUTH_SECRET` in `app/.env`. De web app leest dit via Next.js `.env` loading. Maar de daemon start via PM2 met de fallback `'cocreators-dev-secret-change-in-production'`. Dit betekent **twee verschillende secrets** tussen web en daemon, wat decryption zou breken.

**Dit werkt in de praktijk** omdat:
1. PM2 wordt gestart vanuit de shell waar de user eerst `source .env` of dergelijke doet
2. Of Next.js set de env var voor de PM2 child (niet de realiteit)
3. Of de installer doet iets extra wat ik niet heb gezien

**Niet geverifieerd** — dit is een latent bug risico. Als je COCREATORS deployed en de web werkt maar de daemon faalt om credentials te decrypten, is dit de meest waarschijnlijke oorzaak.

## `instances: 1` — geen cluster mode

PM2 kan cluster mode aanzetten met `instances: 'max'` (alle CPU cores). COCREATORS doet dit **niet** — één proces per app.

**Redenen**:
- Next.js with clustering requires extra configuratie (sticky sessions, Redis for shared state)
- De daemon has Socket.IO connections die niet gedeeld worden tussen instances
- Voor een self-hosted Mac Mini is één instance genoeg

**Gevolg**: geen horizontale schaling. Voor high-traffic deployments zou je dit moeten aanpassen.

## Niet in deze config

- **`pm2 startup`** — auto-start-at-boot wordt **niet** geconfigureerd door `installer.sh`. User moet handmatig `pm2 startup` en `pm2 save` draaien (en installer.sh doet wel `pm2 save` op regel 228).

- **`pm2 resurrect`** — na een systeem reboot, de opgeslagen config wordt niet automatisch teruggezet tenzij `pm2 startup` eerst is gedaan.

- **Log rotation** — PM2 logs groeien oneindig tenzij `pm2 install pm2-logrotate` wordt gedaan. Niet in installer.

- **Health check** — geen custom health check, alleen PM2's default "proces crashed" detection.

## Docker mode

In Docker:
- `app/server.js` bestaat (Next.js standalone output)
- Postgres via `DATABASE_URL` env var
- Daemon valt terug op `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` env vars omdat `sqlite3 -json` niet werkt tegen Postgres
- Env vars worden door docker-compose of Kubernetes secrets geïnjecteerd

De `env` block in de PM2 config has pass-through voor deze env vars (`process.env.DATABASE_URL || ''` etc.) zodat ze van de container environment naar de PM2 processes komen.

## Observaties

### 1. Twee aparte processen is architecturaal keuze

Als de vision (zie `../11-vision/`) wordt gerealiseerd en de daemon wordt geïntegreerd in Next.js, zou `ecosystem.config.js` simpelweg één app bevatten:

```javascript
apps: [{
  name: 'cocreatie',  // hernoemd van cocreators-web
  script: 'server.js',  // Next.js standalone
  cwd: APP,
  env: { NODE_ENV: 'production', PORT: 3000 },
}]
```

Geen aparte daemon, geen port 18800. Minder complexiteit.

### 2. Port hardcoded

Port 3000 en 18800 zijn hardcoded in `ecosystem.config.js`. Als een user op een andere port wil draaien (bv. 8080), moet de config wijzigen. Geen env var override.

### 3. Geen file watching

`watch: false` — in production is dit correct. Maar voor dev mode zou `watch: true` handig zijn. De PM2 ecosystem file dekt alleen production. Dev mode wordt handmatig via `npm run dev` gedraaid.

### 4. `HOSTNAME: '0.0.0.0'` exposed op netwerk

Op een Mac Mini op het LAN is port 3000 bereikbaar vanaf andere devices (Chris's laptop, andere mensen in huis). Bedoeld? Ja, waarschijnlijk voor dev. Voor self-hosted deployment moet de user een firewall configureren.

## File:line reference

| Item | File:line |
|---|---|
| Hele file | `ecosystem.config.js:1-53` |
| Path constants | `:1-6` |
| Docker detection | `:8-9` |
| `cocreators-web` app definition | `:12-27` |
| `cocreatie-daemon` app definition | `:29-51` |
| NEXTAUTH_SECRET fallback | `:37` |
| DATABASE_URL pass-through | `:40` |
| API key env fallbacks | `:41-42` |
