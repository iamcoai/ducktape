# `bin/cocreatie` — Primary Bash Wrapper

241 regels bash script. De globale `cocreatie` command wordt via `package.json` bin naar deze file gemapped. Dit is wat een user typt in de terminal.

## Wat het script doet

Het is een bash `case` statement op het eerste argument dat beslist of het een slash command uitvoert (zoals `/installeer`, `/status`) of dat het delegate naar een externe `claude` CLI.

```bash
#!/bin/bash
# (fragment van bin/cocreatie)

SCRIPT_DIR="$(cd -P "$(dirname "$SOURCE")/.." && pwd)"
COCREATORS_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
APP_DIR="$COCREATORS_ROOT/app"

# Logging
LOG_DIR="$COCREATORS_ROOT/logs"
mkdir -p "$LOG_DIR"
LOG_FILE="$LOG_DIR/cocreatie-$(date +%Y%m%d).log"

case "${1:-}" in
  /installeer)
    shift
    bash "$SCRIPT_DIR/installer.sh" "$@"
    ;;
  
  /status)
    pm2 status
    curl localhost:3000/login
    curl localhost:18800/api/cocreatie/health
    ;;
  
  /logs)
    pm2 logs --lines 50
    ;;
  
  /restart)
    pm2 restart all
    ;;
  
  /update)
    # git fetch + diff check + pull + build + pm2 reload
    ;;
  
  /scrape)
    # node -e "fetch('/api/admin/crawl')..." met SSE reader
    ;;
  
  /backup)
    cp "$APP_DIR/prisma/dev.db" "$BACKUP_DIR/cocreators_$TIMESTAMP.db"
    ;;
  
  /db-studio)
    cd "$APP_DIR" && npx prisma studio
    ;;
  
  /help|--help|-h)
    # Print help text
    ;;
  
  "")
    # No args → interactive mode → delegate to claude-private or claude
    cd "$APP_DIR"
    $CLAUDE_CMD
    ;;
  
  *)
    # Arbitrary prompt → delegate to claude-private -p or claude -p
    cd "$APP_DIR"
    $CLAUDE_CMD -p "$*"
    ;;
esac
```

## Path resolution (regel 7-16)

```bash
SOURCE="${BASH_SOURCE[0]}"
while [ -L "$SOURCE" ]; do
  DIR="$(cd -P "$(dirname "$SOURCE")" && pwd)"
  SOURCE="$(readlink "$SOURCE")"
  [[ $SOURCE != /* ]] && SOURCE="$DIR/$SOURCE"
done
SCRIPT_DIR="$(cd -P "$(dirname "$SOURCE")/.." && pwd)"
COCREATORS_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
APP_DIR="$COCREATORS_ROOT/app"
```

**Doel**: volgt symlinks om de echte locatie van het script te vinden. Nodig omdat `npm link` een symlink maakt van `/usr/local/bin/cocreatie` naar `cocreatie-cli/bin/cocreatie`. Zonder deze readlink-loop zou `COCREATORS_ROOT` verkeerd berekend worden.

Na deze blok:
- `SCRIPT_DIR` = `cocreatie-cli/`
- `COCREATORS_ROOT` = de repo root
- `APP_DIR` = `cocreators/app/`

## Logging (regel 17-28)

```bash
LOG_DIR="$COCREATORS_ROOT/logs"
mkdir -p "$LOG_DIR"
LOG_FILE="$LOG_DIR/cocreatie-$(date +%Y%m%d).log"

log() {
  local msg="[$(date '+%H:%M:%S')] $1"
  echo "$msg" >> "$LOG_FILE"
  echo -e "$msg"
}
```

Elke log regel gaat naar zowel stdout als een per-dag log file in `cocreators/logs/cocreatie-YYYYMMDD.log`. Voor debugging wanneer er iets misgaat.

## Slash commands in detail

### `/installeer`

```bash
/installeer)
  shift
  bash "$SCRIPT_DIR/installer.sh" "$@"
  ;;
```

Delegeert naar `installer.sh`. Past extra arguments door (zoals `--reset` voor database wipe). Zie `installer.md` voor de 8-stappen flow.

### `/status`

```bash
/status)
  echo ""
  echo -e "${BLUE}${BOLD}⚡ CoCreatie Status${NC}"
  echo ""
  pm2 status
  echo ""
  echo -e "${BOLD}Ports:${NC}"
  echo -n "  :3000 (web)    → "
  curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/login 2>/dev/null || echo "offline"
  echo ""
  echo -n "  :18800 (daemon) → "
  curl -s -o /dev/null -w "%{http_code}" http://localhost:18800/api/cocreatie/health 2>/dev/null || echo "offline"
  echo ""
  ;;
```

**Output voorbeeld**:
```
⚡ CoCreatie Status

┌─────┬────────────────────┬─────────┬─────────┬──────────┬────────┬──────┐
│ id  │ name               │ mode    │ ↺       │ status   │ cpu    │ mem  │
├─────┼────────────────────┼─────────┼─────────┼──────────┼────────┼──────┤
│ 0   │ cocreators-web        │ fork    │ 0       │ online   │ 0%     │ 120m │
│ 1   │ cocreatie-daemon   │ fork    │ 0       │ online   │ 0%     │ 60m  │
└─────┴────────────────────┴─────────┴─────────┴──────────┴────────┴──────┘

Ports:
  :3000 (web)    → 200
  :18800 (daemon) → 200
```

**Observatie**: de HTTP check gebruikt `curl -s -o /dev/null -w "%{http_code}"` wat alleen de HTTP status code teruggeeft. Als de server draait maar `/login` geeft 500, zie je `500` in plaats van `online`. Niet perfect maar werkbaar.

### `/logs`

```bash
/logs)
  pm2 logs --lines 50
  ;;
```

Toont de laatste 50 regels van alle PM2 processen. Standaard blocking (streaming updates tot Ctrl+C). Gebruikt wanneer je wilt debuggen wat er in de web app of daemon gebeurt.

### `/restart`

```bash
/restart)
  echo -e "${YELLOW}Herstarten...${NC}"
  pm2 restart all
  echo -e "${GREEN}✓${NC} Alle services herstart"
  ;;
```

Herstart alle PM2 processes. Niet zero-downtime — er is een korte window waar 3000 en 18800 beide niet reachable zijn.

### `/update`

```bash
/update)
  cd "$COCREATORS_ROOT"
  
  # Check for updates
  git fetch origin main 2>/dev/null
  LOCAL=$(git rev-parse HEAD)
  REMOTE=$(git rev-parse origin/main 2>/dev/null || echo "$LOCAL")
  
  if [ "$LOCAL" = "$REMOTE" ]; then
    echo "Alles is up-to-date"
    exit 0
  fi
  
  COMMITS=$(git log --oneline HEAD..origin/main | wc -l)
  echo "$COMMITS nieuwe commits beschikbaar"
  git log --oneline HEAD..origin/main | head -10
  
  read -p "Doorgaan met update? [j/n] " -n 1 -r
  if [[ ! $REPLY =~ ^[Jj]$ ]]; then
    exit 0
  fi
  
  echo "[1/4] Code ophalen..."
  git pull origin main
  
  echo "[2/4] Dependencies..."
  cd "$APP_DIR" && npm install --silent
  
  echo "[3/4] Database sync..."
  npx prisma db push --skip-generate
  npx prisma generate
  
  echo "[4/4] Bouwen..."
  if npm run build 2>&1 | tail -3; then
    cd "$COCREATORS_ROOT"
    pm2 reload cocreators-web --update-env
    pm2 reload cocreatie-daemon --update-env 2>/dev/null || true
    echo "✅ Update voltooid!"
  else
    echo "✗ Build gefaald! Rollback..."
    git checkout HEAD~1
    npm run build 2>/dev/null
    pm2 reload cocreators-web --update-env
    echo "⚠ Rollback naar vorige versie"
  fi
  ;;
```

**Features**:
- Checkt of er nieuwe commits zijn op origin/main
- Toont de laatste 10 commits
- Vraagt bevestiging
- `git pull` → `npm install` → `prisma db push` → `npm run build`
- **Zero-downtime reload** via `pm2 reload --update-env`
- **Auto-rollback** als build faalt: `git checkout HEAD~1` + rebuild + reload

**Zwakheid**: de rollback is alleen 1 commit terug. Als HEAD~1 ook gefaald is, blijf je in een kapotte state.

### `/scrape`

```bash
/scrape)
  if [ -z "$2" ]; then
    echo "Usage: cocreatie /scrape https://website.nl"
    exit 1
  fi
  echo "Scraping $2 met Playwright..."
  cd "$APP_DIR"
  node -e "
    fetch('http://localhost:3000/api/admin/crawl', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({url: '$2'})
    }).then(r => {
      const reader = r.body.getReader()
      const decoder = new TextDecoder()
      ;(async () => {
        while (true) {
          const {done, value} = await reader.read()
          if (done) break
          const text = decoder.decode(value)
          for (const line of text.split('\n')) {
            if (line.startsWith('data: ')) {
              const event = JSON.parse(line.slice(6))
              if (event.type === 'page-done') console.log('  ✓', event.title, '[' + event.category + ']')
              else if (event.type === 'page-error') console.log('  ✗', event.url, event.error)
              else if (event.type === 'complete') console.log('\n✅ Klaar:', event.pages.length, 'paginas gevonden')
              else if (event.type === 'phase') console.log('  [' + event.phase + ']', event.progress + '%')
            }
          }
        }
      })()
    })
  "
  ;;
```

**Interessant detail**: dit is een mini Node.js SSE client embedded in bash. Het roept de web app's `/api/admin/crawl` endpoint aan, leest de SSE stream met `reader.read()`, en formatteert events naar console.

**Observatie**: dit werkt alleen als de web app al draait (port 3000 responsive) en de gebruiker is ingelogd. Er is **geen auth check** in de curl — dus dit roept effectief een API aan die normaal auth vereist. Waarschijnlijk werkt het alleen omdat de API route authcheck mist of omdat er een localhost bypass is. Niet geverifieerd in deze sessie.

### `/backup`

```bash
/backup)
  BACKUP_DIR="$COCREATORS_ROOT/backups"
  mkdir -p "$BACKUP_DIR"
  TIMESTAMP=$(date +%Y%m%d_%H%M%S)
  cp "$APP_DIR/prisma/dev.db" "$BACKUP_DIR/cocreators_$TIMESTAMP.db" && \
    echo "✓ Backup: $BACKUP_DIR/cocreators_$TIMESTAMP.db" || \
    echo "✗ Geen SQLite database gevonden"
  ;;
```

**Simpel**: `cp` de SQLite database naar een timestamped file. Werkt alleen voor SQLite, niet Postgres.

### `/db-studio`

```bash
/db-studio)
  cd "$APP_DIR" && npx prisma studio
  ;;
```

Start Prisma Studio op port 5555 (default). Visuele DB browser.

### `/help`

```bash
/help|--help|-h)
  echo "CoCreatie CLI — COCREATORS AI Admin"
  echo
  echo "Setup:"
  echo "  cocreatie /installeer          Installeer alles + start onboarding"
  echo "  cocreatie /installeer --reset  Wis alles, opnieuw beginnen"
  echo
  echo "Management:"
  echo "  cocreatie /status              Systeem status"
  echo "  cocreatie /logs                Live logs (PM2)"
  echo "  cocreatie /restart             Herstart alle services"
  echo "  cocreatie /update              Git pull + build + reload"
  echo "  cocreatie /backup              Database backup"
  echo "  cocreatie /db-studio           Open Prisma Studio"
  echo
  echo "Scraping:"
  echo "  cocreatie /scrape <url>        Website scrapen met Playwright"
  echo
  echo "AI Chat:"
  echo "  cocreatie                      Interactieve AI modus"
  echo "  cocreatie \"vraag of opdracht\"  Eenmalige opdracht"
  ;;
```

## No-args interactieve modus

```bash
"")
  echo "⚡ CoCreatie CLI — Interactieve Modus"
  echo "  Platform: COCREATORS @ $(hostname)"
  echo "  Web:      http://localhost:3000"
  echo ""
  
  if command -v claude-private >/dev/null 2>&1; then
    CLAUDE_CMD="claude-private"
  elif command -v claude >/dev/null 2>&1; then
    CLAUDE_CMD="claude"
  else
    echo "claude-private of claude niet gevonden."
    echo "Installeer claude-private of gebruik: ANTHROPIC_BASE_URL=... cocreatie"
    exit 1
  fi
  
  cd "$APP_DIR"
  $CLAUDE_CMD
  ;;
```

**Delegatie pattern**:
1. Check of `claude-private` in PATH staat
2. Zo niet, check `claude`
3. Zo niet, error met suggestie
4. CD naar app directory
5. Exec de gevonden CLI

**Kritische observaties**:

1. **Externe afhankelijkheid** — COCREATORS's interactieve CLI modus werkt alleen als de user **ook Claude Code CLI** geïnstalleerd heeft op de machine. Dit is NIET een dependency in `package.json` van COCREATORS. Het is een assumption dat de user het al heeft.

2. **`claude-private` is een custom naming** — waarschijnlijk een rename van `claude` CLI voor een specifieke configuratie (bv. met andere base URL of API key). Niet gedocumenteerd in de repo.

3. **`cd "$APP_DIR"`** — zorgt dat de Claude CLI draait met de Next.js app als werkdirectory, zodat file operations relatief zijn aan `cocreators/app/`.

4. **Gebruikt `$CLAUDE_CMD` niet de bundled `claude-engine.js`** — dit is waar `bin/cocreatie` en `bin/cocreatiecli` divergeren.

## Prompt modus

```bash
*)
  PROMPT="$*"
  
  if command -v claude-private >/dev/null 2>&1; then
    CLAUDE_CMD="claude-private"
  elif command -v claude >/dev/null 2>&1; then
    CLAUDE_CMD="claude"
  else
    echo "claude-private of claude niet gevonden."
    exit 1
  fi
  
  cd "$APP_DIR"
  $CLAUDE_CMD -p "$PROMPT"
  ;;
```

`cocreatie "doe iets"` → `claude-private -p "doe iets"`.

Dit is een one-shot mode — Claude CLI draait, krijgt de prompt, genereert het antwoord, sluit af.

## Gap: `cocreatie` werkt niet self-contained

Het probleem met deze delegate aanpak:

1. **`cocreatie` is een dunne wrapper** — hij heeft zelf geen AI engine
2. **Claude Code CLI is niet bundled** — moet apart geïnstalleerd worden
3. **Voor MKB ondernemer die `curl | bash` doet**: hij heeft geen `claude` CLI → `cocreatie` interactieve modus faalt

Dit is inconsistent met de visie van een "self-contained CLI". `bin/cocreatiecli` probeert dit op te lossen door `claude-engine.js` te gebruiken (zie `bin-cocreatiecli.md`), maar dan heb je twee binaries met drift.

## File:line reference

Alle regels in `cocreatie-cli/bin/cocreatie`:

| Sectie | Regels |
|---|---|
| Shebang + comment | 1-5 |
| Path resolution (symlink follow) | 7-16 |
| Logging setup | 18-28 |
| Color constants | 29-34 |
| `case "${1:-}"` start | 37 |
| `/installeer` | 39-42 |
| `/status` | 44-57 |
| `/logs` | 59-61 |
| `/restart` | 63-67 |
| `/update` | 69-127 |
| `/scrape` | 129-162 |
| `/backup` | 164-171 |
| `/db-studio` | 173-176 |
| `/help` | 178-201 |
| `""` (no args interactive) | 203-222 |
| `*` (prompt) | 224-239 |
| `esac` | 241 |
