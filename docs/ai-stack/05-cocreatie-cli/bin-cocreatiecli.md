# `bin/cocreatiecli` — Alt Bash Wrapper met Banner + Bundled Engine

77 regels bash script. Een alternatieve versie van `bin/cocreatie` met ASCII art banner en die de **bundled `claude-engine.js`** (13MB) gebruikt in plaats van de systeem `claude` CLI.

## Wat het is

Waar `bin/cocreatie` delegeert naar `claude` / `claude-private` binary, gebruikt `bin/cocreatiecli` de bundled `claude-engine.js` die in de repo zelf staat.

```bash
#!/bin/bash
# cocreatie-cli/bin/cocreatiecli (77 regels)

SOURCE="${BASH_SOURCE[0]}"
while [ -L "$SOURCE" ]; do
  DIR="$(cd -P "$(dirname "$SOURCE")" && pwd)"
  SOURCE="$(readlink "$SOURCE")"
  [[ $SOURCE != /* ]] && SOURCE="$DIR/$SOURCE"
done
SCRIPT_DIR="$(cd -P "$(dirname "$SOURCE")/.." && pwd)"
COCREATORS_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
APP_DIR="$COCREATORS_ROOT/app"

# True color ANSI codes (niet normale ANSI)
R='\033[0m'; B='\033[1m'; DIM='\033[2m'
C1='\033[38;2;255;183;77m'
C2='\033[38;2;255;138;48m'
C3='\033[38;2;92;84;112m'
C4='\033[38;2;160;160;170m'
C5='\033[38;2;120;255;180m'
C6='\033[38;2;255;95;95m'

banner() {
  clear
  echo ""
  echo -e "${C1}${B}"
  echo "      ██████╗ ██████╗         ██████╗██████╗ ███████╗ █████╗ ████████╗██╗███████╗"
  echo "     ██╔════╝██╔═══██╗       ██╔════╝██╔══██╗██╔════╝██╔══██╗╚══██╔══╝██║██╔════╝"
  echo "     ██║     ██║   ██║ █████╗██║     ██████╔╝█████╗  ███████║   ██║   ██║█████╗  "
  echo "     ██║     ██║   ██║ ╚════╝██║     ██╔══██╗██╔══╝  ██╔══██║   ██║   ██║██╔══╝  "
  echo "     ╚██████╗╚██████╔╝       ╚██████╗██║  ██║███████╗██║  ██║   ██║   ██║███████╗"
  echo "      ╚═════╝ ╚═════╝         ╚═════╝╚═╝  ╚═╝╚══════╝╚═╝  ╚═╝   ╚═╝  ╚═╝╚══════╝"
  echo -e "${R}"
  echo -e "      ${C2}${B}AI Native Workspace Engine${R}                          ${DIM}${C4}v1.0.0${R}"
  echo ""
  echo -e "      ${C3}────────────────────────────────────────────────────────────────────${R}"
  echo ""
}

status_block() {
  local web_s="${C6}offline${R}" db_s="${C6}no database${R}"
  curl -s -o /dev/null -w "" http://localhost:3000/login 2>/dev/null && web_s="${C5}● live${R}  ${DIM}localhost:3000${R}"
  [ -f "$APP_DIR/prisma/dev.db" ] && db_s="${C5}● connected${R}"
  echo -e "      ${C3}│${R}  ${C4}Dashboard${R}       $(echo -e "$web_s")"
  echo -e "      ${C3}│${R}  ${C4}Database${R}        $(echo -e "$db_s")"
  echo -e "      ${C3}│${R}  ${C4}Project${R}         $(basename "$COCREATORS_ROOT")"
  echo -e "      ${C3}│${R}  ${C4}Engine${R}          Claude Code v2.1.87"
  echo ""
  echo -e "      ${C3}────────────────────────────────────────────────────────────────────${R}"
  echo ""
}

help_block() {
  echo -e "      ${C2}${B}Workspace${R}"
  echo -e "      ${C1}cocreatiecli${R}                         ${C4}Start interactive workspace${R}"
  echo -e "      ${C1}cocreatiecli${R} ${DIM}\"build a form\"${R}          ${C4}Direct AI execution${R}"
  echo ""
  echo -e "      ${C2}${B}Platform${R}"
  echo -e "      ${C1}/installeer${R}                          ${C4}Full setup → PM2 → browser${R}"
  echo -e "      ${C1}/status${R}                              ${C4}System health check${R}"
  # ... etc
}

case "${1:-}" in
  /installeer) banner; shift; bash "$SCRIPT_DIR/installer.sh" "$@" ;;
  /status)     banner; echo "System Status"; status_block; pm2 status ;;
  /logs)       banner; pm2 logs --lines 30 ;;
  /restart)    banner; pm2 restart all ;;
  /update)     banner; bash "$SCRIPT_DIR/bin/cocreatie" /update ;;
  /scrape)     banner; bash "$SCRIPT_DIR/bin/cocreatie" /scrape "$2" ;;
  /backup)     banner; bash "$SCRIPT_DIR/bin/cocreatie" /backup ;;
  /db-studio)  banner; cd "$APP_DIR" && npx prisma studio ;;
  /help|--help|-h) banner; status_block; help_block ;;
  "")
    banner
    status_block
    echo "Launching workspace..."
    cd "$APP_DIR"
    exec node "$SCRIPT_DIR/claude-engine.js"  # ← KEY DIFFERENCE
    ;;
  *)
    banner
    echo "$*"
    cd "$APP_DIR"
    exec node "$SCRIPT_DIR/claude-engine.js" -p "$*"  # ← KEY DIFFERENCE
    ;;
esac
```

## Wat er anders is t.o.v. `bin/cocreatie`

### 1. ASCII banner via `banner()` functie

Grote COCREATORS ASCII art wordt getoond bij elke invocation. Visueel aanzienlijk meer "serieus/pro" gevoel dan `bin/cocreatie`'s simpele text.

### 2. Status block met meer context

`status_block()` toont:
- Dashboard URL (live of offline)
- Database status (connected of no database)
- Project naam (basename van COCREATORS_ROOT)
- Engine versie ("Claude Code v2.1.87")

Wordt automatisch getoond bij `/status` én bij `/help` én bij no-args start.

### 3. Delegatie naar `claude-engine.js` in plaats van systeem `claude`

**De grote verschil**:

```bash
# bin/cocreatie (oude aanpak)
"") exec claude-private ;;  of  exec claude ;;

# bin/cocreatiecli (nieuwe aanpak)
"") exec node "$SCRIPT_DIR/claude-engine.js" ;;
```

`$SCRIPT_DIR` = `cocreatie-cli/`, dus wordt `cocreatie-cli/claude-engine.js` aangeroepen.

**Gevolg**:
- `cocreatiecli` is **self-contained** — geen externe `claude` binary vereist
- `cocreatiecli` heeft consistent gedrag — altijd dezelfde engine versie
- `cocreatiecli` heeft de bundled engine's tools + memory + subagents

Maar:
- **13 MB extra** binary moet met de repo meekomen
- Dubbele engine drift — als `claude` upstream updated, `claude-engine.js` blijft oud

### 4. True color ANSI codes

```bash
C1='\033[38;2;255;183;77m'  # Oranje
C2='\033[38;2;255;138;48m'  # Donker oranje
C3='\033[38;2;92;84;112m'   # Paars
```

Waar `bin/cocreatie` standaard 16-color ANSI gebruikt (`\033[0;31m` = red), gebruikt `cocreatiecli` 24-bit true color (`\033[38;2;R;G;Bm`). Mooiere kleuren maar alleen in moderne terminals (macOS Terminal.app, iTerm2, kitty, wezterm).

### 5. Sommige commands delegeren terug naar `bin/cocreatie`

```bash
/update)    banner; bash "$SCRIPT_DIR/bin/cocreatie" /update ;;
/scrape)    banner; bash "$SCRIPT_DIR/bin/cocreatie" /scrape "$2" ;;
/backup)    banner; bash "$SCRIPT_DIR/bin/cocreatie" /backup ;;
```

Voor complexe commands (update, scrape, backup) delegeert `cocreatiecli` terug naar `bin/cocreatie`. Dit voorkomt code duplicatie maar is verwarrend — waarom heb je twee binaries als ze elkaar aanroepen?

## Niet via npm bin registered

`package.json` registreert alleen `cocreatie` als bin:
```json
"bin": {
  "cocreatie": "bin/cocreatie"
}
```

`cocreatiecli` is **niet** in het `bin` veld. Dat betekent dat `npm link` het niet globaal installeert. Je moet het via volledig pad aanroepen:
```bash
$ /Users/christianbleeker/Desktop/cocreators/cocreatie-cli/bin/cocreatiecli
```

Of manueel op PATH zetten:
```bash
$ ln -s /Users/christianbleeker/Desktop/cocreators/cocreatie-cli/bin/cocreatiecli /usr/local/bin/cocreatiecli
```

Dit verklaart waarom `cocreatie` (niet `cocreatiecli`) in de docs en het installer als primary command wordt gebruikt.

## Geen logging

`bin/cocreatie` heeft een `log()` functie die naar `logs/cocreatie-YYYYMMDD.log` schrijft. `bin/cocreatiecli` heeft dit **niet** — alles gaat alleen naar stdout/stderr. Debug na-feit is moeilijker.

## `clear` voor elke banner

```bash
banner() {
  clear
  echo ""
  ...
}
```

Elke invocation clear't het terminal. Voor interactive start is dat mooi, maar voor oneshot commands (zoals `cocreatiecli /status`) is het disruptief — je verliest de vorige terminal output.

## Waarom bestaat deze file?

Speculatie (niet verifieerbaar uit de code alleen):

1. **Experimenteel** — mogelijk de "development" of "polished" versie die nog niet main-ready was
2. **Self-contained focus** — iemand wilde de CLI self-contained maken voor distributie (Chris's visie van "curl install, geen externe dependencies")
3. **Pro look** — het ASCII art suggereert marketing/branding aandacht

Maar het is nooit de primary geworden. `package.json` wijst nog steeds naar `bin/cocreatie`.

## Volgorde van wie-wat-aanroept

```
$ cocreatiecli               (must be manually on PATH)
  ↓
  exec node $SCRIPT_DIR/claude-engine.js
  ↓
  (de 13MB bundled Claude Code runs)
  ↓
  (gebruikt vendor/ripgrep voor grep tool)
  ↓
  (gebruikt vendor/audio-capture voor voice input)
  ↓
  (verbindt met Anthropic API rechtstreeks via @anthropic-ai/claude-agent-sdk)
  
$ cocreatie                  (via npm bin link)
  ↓
  exec claude-private OF claude
  ↓
  (externe CLI runs — moet al geïnstalleerd zijn)
  ↓
  (configuratie van die externe CLI bepaalt AI access)
```

## Wat `cocreatiecli` kan wat `cocreatie` niet kan

✅ **Self-contained** — werkt zonder externe Claude CLI
✅ **Mooiere visuele output** — ASCII art, true color, status block
✅ **Consistente engine versie** — bundled is fixed

## Wat `cocreatie` kan wat `cocreatiecli` niet kan

✅ **Via `cocreatie` command globaal aangeroepen** (via `npm link`)
✅ **Logging naar file** voor debug
✅ **Volledig `/scrape` en `/backup` commands** (niet alleen delegatie)

## Conclusie: drift zonder resolutie

De twee binaries zijn ontstaan door onafgemaakte experimenten. Noch `cocreatie` noch `cocreatiecli` is volledig of zelf‑voldoende. Ze delen veel code maar beide hebben ook unique features.

**Voor de visie (self-hosted COCREATORS) is** `cocreatiecli` **het juiste pad** (self-contained, no external deps), maar het is niet geofficialiseerd als de primary.

**Aanbeveling bij opruimen**:
- Kies één: waarschijnlijk `cocreatie` omdat het in `package.json bin` staat
- Verwijder de ander
- Als `cocreatiecli`'s self-contained-ness gewenst is: merge de `claude-engine.js` delegate in `bin/cocreatie`

## File:line reference

| Sectie | Regels |
|---|---|
| Path resolution | 2-10 |
| Color constants (true color) | 12-14 |
| `banner()` functie | 16-30 |
| `status_block()` functie | 32-41 |
| `help_block()` functie | 43-63 |
| Case statement | 65-77 |
| No-args → claude-engine.js | 75 |
| Prompt → claude-engine.js -p | 76 |
