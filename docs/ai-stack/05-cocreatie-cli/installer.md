# `installer.sh` — De 8‑Stappen Install Flow

290 regels bash. Wordt aangeroepen door `cocreatie /installeer`. Installeert het hele COCREATORS platform vanaf scratch of update een bestaande install.

## Overzicht

```bash
#!/bin/bash
set -e

# Path resolution
SCRIPT_DIR="$(cd -P "$(dirname "$SOURCE")" && pwd)"
COCREATORS_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
APP_DIR="$COCREATORS_ROOT/app"
PORT="${PORT:-3000}"
DAEMON_PORT="${DAEMON_PORT:-18800}"

# Logging setup
LOG_DIR="$COCREATORS_ROOT/logs"
mkdir -p "$LOG_DIR"
LOG_FILE="$LOG_DIR/install-$(date +%Y%m%d-%H%M%S).log"

# Banner
echo "   ╔═══════════════════════════════════════════╗"
echo "   ║     ⚡ CoCreatie CLI — COCREATORS Installer  ║"
echo "   ╚═══════════════════════════════════════════╝"

# Reset mode
if [ "$1" = "--reset" ]; then
  rm -f "$APP_DIR/prisma/dev.db"
fi

# [1/8] Prerequisites
# [2/8] Dependencies
# [3/8] Playwright
# [4/8] Environment
# [5/8] Database
# [6/8] Build
# [7/8] PM2 Start
# [8/8] Launch browser
```

## Reset mode

```bash
if [ "$1" = "--reset" ]; then
  step "reset" "${YELLOW}⚠  Reset mode: database wissen${NC}"
  rm -f "$APP_DIR/prisma/dev.db"
  ok "Database gewist"
fi
```

`cocreatie /installeer --reset` wist de SQLite database voor een clean install. Elke andere state (PM2 processes, logs, generated files) blijft bestaan. Alleen DB wordt gereset.

## Stap 1: Prerequisites

```bash
step "prerequisites" "[1/8] Prerequisites checken..."

check_cmd() {
  if command -v "$1" >/dev/null 2>&1; then
    ok "$1 ($version)"
    return 0
  else
    fail "$1 niet gevonden"
    return 1
  fi
}

check_cmd node || { fail "Installeer Node.js 22+ via: brew install node"; exit 1; }
check_cmd npm || exit 1

if ! command -v pm2 >/dev/null 2>&1; then
  warn "PM2 niet gevonden, installeren..."
  run npm install -g pm2
fi
ok "pm2 $(pm2 -v 2>/dev/null)"
```

**Checks**:
- `node` — vereist Node.js 22+. Anders: error + suggestie brew install.
- `npm` — vereist, geen auto-install.
- `pm2` — als niet aanwezig: `npm install -g pm2` automatisch.

**Niet gecheckt**:
- Git — nodig voor `/update` maar niet voor initial install
- Python — nodig voor sommige npm native builds maar niet gecheckt
- Sqlite3 CLI — nodig voor de daemon's `getProviderConnection()` maar niet gecheckt (macOS heeft het standaard, Linux soms niet)

## Stap 2: Dependencies

```bash
step "dependencies" "[2/8] Dependencies installeren..."
cd "$APP_DIR"
if run npm install; then
  ok "npm packages geïnstalleerd"
else
  fail "npm install gefaald — check $LOG_FILE"
  exit 1
fi
```

`npm install` in `cocreators/app/`. Installeert de Next.js app deps. Kan 1-5 minuten duren bij een cold install. Log output gaat naar `$LOG_FILE`.

**Niet gedaan**: `npm install` in `cocreatie-cli/`. De daemon's node_modules moeten apart geïnstalleerd worden. Als je vers clone't en direct `cocreatie /installeer` doet, werkt de daemon niet tot je handmatig naar `cocreatie-cli/` gaat en `npm install` draait. **Gap in de installer.**

## Stap 3: Playwright

```bash
step "playwright" "[3/8] Playwright Chromium installeren..."
if run npx playwright install chromium; then
  ok "Chromium browser klaar"
else
  warn "Playwright install overgeslagen (kan later via: npx playwright install chromium)"
fi
```

Downloadt Chromium via Playwright. ~150 MB. Nodig voor de `/scrape` command en de onboarding website scrape flow.

**Niet kritiek** — als dit faalt, installer gaat door. De scrape feature werkt dan niet, maar de rest van COCREATORS wel.

## Stap 4: Environment

```bash
step "environment" "[4/8] Environment configureren..."
if [ ! -f "$APP_DIR/.env" ]; then
  SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
  cat > "$APP_DIR/.env" << EOF
NEXTAUTH_SECRET=$SECRET
NEXTAUTH_URL=http://localhost:$PORT
NEXT_PUBLIC_APP_URL=http://localhost:$PORT
AUTH_TRUST_HOST=true
EOF
  ok ".env aangemaakt met random secret"
else
  ok ".env bestaat al"
fi
```

**Als `.env` nog niet bestaat**:
- Genereer random 32-byte hex string als `NEXTAUTH_SECRET`
- Schrijf 4 env vars

**Als `.env` wel bestaat**: niks — respecteert bestaande config.

**Wat niet in de env komt**:
- `DATABASE_URL` — default wordt Prisma `dev.db` gebruikt (SQLite). Voor Postgres moet admin handmatig DB URL toevoegen.
- Provider API keys — die komen via OAuth flows in de browser
- OpenRouter key — admin invoert via `/admin` UI
- Google OAuth client ID — als je Google provider wilt, moet `GOOGLE_CLIENT_ID` hier bij

**Kritisch**: `NEXTAUTH_SECRET` is de **master encryption key**. Als hij wijzigt, worden alle ProviderConnection credentials onleesbaar. De installer zet hem slechts één keer, daarna nooit aanraken.

## Stap 5: Database

```bash
step "database" "[5/8] Database opzetten..."
cd "$APP_DIR"
if run npx prisma db push; then
  ok "Schema gesynchroniseerd"
else
  fail "Prisma db push gefaald"
  exit 1
fi
run npx prisma generate
ok "Prisma client gegenereerd"
```

**`prisma db push`** — pusht de Prisma schema naar de database zonder een migration te maken. Voor een SQLite dev database creëert dit de file en alle tabellen. Voor een bestaande database doet het een incremental sync (voegt nieuwe kolommen toe, maar kan data verlies veroorzaken bij incompatibele wijzigingen).

**`prisma generate`** — genereert de TypeScript client in `node_modules/@prisma/client`. Nodig voor de Next.js build.

**Niet gedaan**:
- Seeding — geen `npx tsx prisma/seed.ts` aanroep. De installer laat de DB leeg. De admin moet later zelf users aanmaken via `/setup`.
- Database migraties — alleen `db push`. Voor production met Postgres zou `prisma migrate deploy` juister zijn.

## Stap 6: Build

```bash
step "build" "[6/8] Production build..."
cd "$APP_DIR"
BUILD_START=$(date +%s)

if npm run build >> "$LOG_FILE" 2>&1; then
  BUILD_END=$(date +%s)
  BUILD_TIME=$((BUILD_END - BUILD_START))
  ok "Next.js build succesvol (${BUILD_TIME}s)"
else
  fail "Build gefaald — check log: $LOG_FILE"
  tail -10 "$LOG_FILE"
  exit 1
fi
```

**`npm run build`** → `next build`. Produceert de optimized production build in `.next/`. Op een Mac Mini 2020 duurt dit 30-60 seconden.

**Output naar log file**, niet naar stdout. User ziet alleen "Build succesvol" of "Build gefaald". Bij falen: laatste 10 regels van de log.

**Kritische check**: als build faalt, stopt de installer. **Geen rollback** — de app is in een half-geïnstalleerde state. User moet handmatig fixen voordat installer opnieuw draait.

## Stap 7: PM2 Start

```bash
step "pm2" "[7/8] Services starten met PM2..."
cd "$COCREATORS_ROOT"

# Stop existing processes
pm2 delete cocreators-web 2>/dev/null || true
pm2 delete cocreatie-daemon 2>/dev/null || true

# Start cocreators-web
if pm2 start ecosystem.config.js --only cocreators-web >> "$LOG_FILE" 2>&1; then
  ok "cocreators-web gestart via PM2"
else
  fail "PM2 start gefaald"
  exit 1
fi

# Start cocreatie-daemon (non-kritiek)
if pm2 start ecosystem.config.js --only cocreatie-daemon >> "$LOG_FILE" 2>&1; then
  ok "cocreatie-daemon gestart via PM2"
else
  warn "cocreatie-daemon start gefaald (niet kritiek)"
fi

pm2 save
```

**Twee PM2 processen**:

1. **`cocreators-web`** — Next.js server op port 3000. Kritiek — installer faalt als dit niet start.

2. **`cocreatie-daemon`** — Admin Chat server.js op port 18800. Non-kritiek — installer gaat door ook als dit faalt. De COCREATORS app werkt zonder de daemon, alleen admin chat niet.

**`pm2 delete` eerst** — voor idempotency. Als je `cocreatie /installeer` draait op een bestaande installatie, worden oude PM2 processen eerst verwijderd voordat nieuwe starten. Anders zou je duplicates hebben.

**`pm2 save`** — persisteert de PM2 config zodat het via `pm2 resurrect` na een reboot terugkomt. Vereist dat `pm2 startup` eerder is uitgevoerd (niet gedaan in de installer — gap).

**Not done**:
- `pm2 startup` — de PM2 boot-on-startup wordt niet automatisch ingesteld. User moet handmatig draaien. **Gap** voor "install and forget" scenario.

## Stap 8: Launch browser

```bash
step "launch" "[8/8] Server starten..."

echo -n "  Wachten op server"
TRIES=0
until curl -s http://localhost:$PORT/login > /dev/null 2>&1; do
  echo -n "."
  sleep 1
  TRIES=$((TRIES + 1))
  if [ $TRIES -gt 60 ]; then
    fail "Server niet bereikbaar na 60 seconden"
    pm2 logs cocreators-web --nostream --lines 20
    exit 1
  fi
done
ok "Server is live op http://localhost:$PORT (${TRIES}s)"

# Open browser
open "http://localhost:$PORT/setup" 2>/dev/null || true
```

**Wait loop**: polls `curl http://localhost:3000/login` elke seconde. Max 60 seconden. Als de server niet binnen 60s responsive is: error + laatste 20 regels PM2 logs.

**Browser open**: `open "http://localhost:3000/setup"` werkt op macOS. Op Linux: `xdg-open`, maar dat wordt niet gebruikt hier. **macOS-only** voor deze flow.

**De `/setup` URL** brengt de user naar de onboarding wizard (`app/src/app/setup/page.tsx`). Vanaf hier gaat alles verder in de browser:
1. Account aanmaken
2. Provider kiezen (OAuth of API key)
3. Team setup (optioneel)
4. Website scrape (optioneel)
5. Complete

Zie `../06-onboarding/` voor de browser-zijde.

## Final output

```bash
echo -e "═══════════════════════════════════════════════"
echo -e "  ${GREEN}${BOLD}✅ COCREATORS is live!${NC}"
echo
echo -e "  Dashboard:   http://localhost:$PORT"
echo -e "  Onboarding:  http://localhost:$PORT/setup"
echo -e "  Install log: $LOG_FILE"
echo
echo -e "  PM2:"
echo -e "    pm2 status          Processen bekijken"
echo -e "    pm2 logs            Live logs"
echo -e "    pm2 monit           Resource monitor"
echo
echo -e "  CoCreatie CLI:"
echo -e "    cocreatie                     Interactieve AI modus"
echo -e "    cocreatie \"doe iets\"          Directe opdracht"
echo -e "    cocreatie /status             Systeem status"
echo -e "    cocreatie /update             Update platform"
echo -e "    cocreatie /logs               Live server logs"
```

Toont URLs en volgende steps. User kan nu naar `localhost:3000/setup` in de browser en onboarding starten.

## Logging patroon

Alle steps gebruiken deze helpers:

```bash
step() {
  echo -e "$2"
  echo "[$timestamp] [STEP] $1" >> "$LOG_FILE"
}

ok() {
  echo -e "  ${GREEN}✓${NC} $1"
  echo "[$timestamp] [OK] $1" >> "$LOG_FILE"
}

warn() {
  echo -e "  ${YELLOW}⚠${NC} $1"
  echo "[$timestamp] [WARN] $1" >> "$LOG_FILE"
}

fail() {
  echo -e "  ${RED}✗${NC} $1"
  echo "[$timestamp] [FAIL] $1" >> "$LOG_FILE"
}

run() {
  local output
  if output=$("$@" 2>&1); then
    return 0
  else
    log "[CMD FAIL] $output"
    return 1
  fi
}
```

**Dubbele output**: alles gaat naar stdout (user visible) **en** naar `$LOG_FILE`. Voor debug na-feit — je kunt de volledige install history terugzien in `logs/install-YYYYMMDD-HHMMSS.log`.

## Kritische observaties

### 1. Niet self-contained voor een fresh clone

De installer assumeert:
- Node.js 22+ is al geïnstalleerd
- `cocreatie` command is via `npm link` al gemapped (of de user typt `bash cocreatie-cli/installer.sh`)
- Git is niet nodig voor install zelf (wel voor `/update`)

Voor een **echte `curl | bash`** scenario moet het Installer script eerst Node bootstrappen. Dit wordt niet gedaan. Dus de visie van "MKB ondernemer typt één command en alles werkt" is nog niet haalbaar met de huidige installer.

### 2. Geen upgrade pad

Als COCREATORS's schema wijzigt (nieuwe Prisma models), doet `prisma db push` een incremental sync die **data kan verliezen** bij non-backward-compatible wijzigingen. Er is geen migration versioning.

### 3. `cocreatie-cli/` niet mee gebootstrapt

`npm install` gebeurt alleen in `app/`, niet in `cocreatie-cli/`. Als je vers clone't, is `cocreatie-cli/node_modules/` leeg en start de daemon niet. Installer zou ook `cd $SCRIPT_DIR && npm install` moeten doen.

### 4. OS-specific browser open

`open` is macOS. Voor Linux werkt dit niet. De installer faalt niet (`|| true` fallback), maar de user moet de browser handmatig openen. Voor een VPS zonder GUI is dit sowieso niet relevant.

### 5. Geen provider pre-configuratie

De installer doet geen provider setup. Na install heeft COCREATORS **geen enkele AI provider** verbonden. User moet via `/setup` browser flow handmatig OAuth of API key doen. Dit is de verwachte flow maar betekent dat "install" alleen infra opzet, geen gebruikservaring.

### 6. `cocreatie` command niet via link

`npm link` wordt niet aangeroepen in de installer. Als user vers clone't en `cocreatie /installeer` wil draaien, faalt het (command niet in PATH). Workaround: `bash cocreatie-cli/bin/cocreatie /installeer` of handmatig eerst `cd cocreatie-cli && npm link`.

## Wat wel werkt in de installer

✅ **Idempotent** — kun je meerdere keren draaien zonder breken (behalve reset mode)
✅ **Logging** — alles naar file voor debug
✅ **Prerequisites check** — node, npm, pm2 duidelijk
✅ **Auto-install pm2** — als niet aanwezig
✅ **Random secret** — cryptographically secure
✅ **Graceful failures voor non-kritiek** — playwright en daemon kunnen falen zonder hele install te breken
✅ **Build rollback via /update** — niet in installer zelf, maar in `bin/cocreatie /update`
✅ **Server wait loop** — waits tot de server echt reachable is voor "done" zegt

## File:line reference

| Sectie | Regels |
|---|---|
| Shebang + setup | 1-32 |
| Logging helpers | 30-72 |
| Banner | 74-83 |
| Reset mode | 96-100 |
| [1/8] Prerequisites | 102-127 |
| [2/8] Dependencies | 130-140 |
| [3/8] Playwright | 142-149 |
| [4/8] Environment | 151-167 |
| [5/8] Database | 169-183 |
| [6/8] Build | 185-203 |
| [7/8] PM2 Start | 205-230 |
| [8/8] Launch + wait loop | 233-262 |
| Final output | 264-289 |
