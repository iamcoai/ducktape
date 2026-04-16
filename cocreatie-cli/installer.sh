#!/bin/bash
set -e

# ============================================================
#  CoCreatie CLI — COCREATORS Platform Installer
#  Full logging to $COCREATORS_ROOT/logs/install-YYYYMMDD-HHMMSS.log
# ============================================================

BOLD='\033[1m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Resolve paths
SOURCE="${BASH_SOURCE[0]}"
SCRIPT_DIR="$(cd -P "$(dirname "$SOURCE")" && pwd)"
COCREATORS_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
APP_DIR="$COCREATORS_ROOT/app"
PORT="${PORT:-3000}"
DAEMON_PORT="${DAEMON_PORT:-18800}"

# Setup logging
LOG_DIR="$COCREATORS_ROOT/logs"
mkdir -p "$LOG_DIR"
LOG_FILE="$LOG_DIR/install-$(date +%Y%m%d-%H%M%S).log"

# Log to both file AND terminal
log() {
  local timestamp="$(date '+%Y-%m-%d %H:%M:%S')"
  echo "[$timestamp] $1" >> "$LOG_FILE"
}

step() {
  local timestamp="$(date '+%Y-%m-%d %H:%M:%S')"
  echo -e "$2"
  echo "[$timestamp] [STEP] $1" >> "$LOG_FILE"
}

ok() {
  local timestamp="$(date '+%Y-%m-%d %H:%M:%S')"
  echo -e "  ${GREEN}✓${NC} $1"
  echo "[$timestamp] [OK] $1" >> "$LOG_FILE"
}

warn() {
  local timestamp="$(date '+%Y-%m-%d %H:%M:%S')"
  echo -e "  ${YELLOW}⚠${NC} $1"
  echo "[$timestamp] [WARN] $1" >> "$LOG_FILE"
}

fail() {
  local timestamp="$(date '+%Y-%m-%d %H:%M:%S')"
  echo -e "  ${RED}✗${NC} $1"
  echo "[$timestamp] [FAIL] $1" >> "$LOG_FILE"
}

# Run command with logging
run() {
  log "[CMD] $*"
  local output
  if output=$("$@" 2>&1); then
    log "[CMD OK] $(echo "$output" | tail -3)"
    return 0
  else
    local exit_code=$?
    log "[CMD FAIL] exit=$exit_code $(echo "$output" | tail -5)"
    echo "$output" >> "$LOG_FILE"
    return $exit_code
  fi
}

echo ""
echo -e "${BLUE}${BOLD}"
echo "   ╔═══════════════════════════════════════════╗"
echo "   ║                                           ║"
echo "   ║     ⚡ CoCreatie CLI — COCREATORS Installer  ║"
echo "   ║                                           ║"
echo "   ╚═══════════════════════════════════════════╝"
echo -e "${NC}"
echo -e "  Log: ${LOG_FILE}"
echo ""

log "=== CoCreatie Installer gestart ==="
log "COCREATORS_ROOT=$COCREATORS_ROOT"
log "APP_DIR=$APP_DIR"
log "PORT=$PORT"
log "Node=$(node --version 2>/dev/null || echo 'NOT FOUND')"
log "npm=$(npm --version 2>/dev/null || echo 'NOT FOUND')"
log "OS=$(uname -srm)"
log "User=$(whoami)"
log "PWD=$(pwd)"

# ---- Reset mode ----
if [ "$1" = "--reset" ]; then
  step "reset" "${YELLOW}⚠  Reset mode: database wissen${NC}"
  rm -f "$APP_DIR/prisma/dev.db"
  ok "Database gewist"
fi

# ---- 1. Prerequisites ----
step "prerequisites" "${BOLD}[1/8] Prerequisites checken...${NC}"

check_cmd() {
  if command -v "$1" >/dev/null 2>&1; then
    local version=$("$1" --version 2>/dev/null | head -1 || echo "installed")
    ok "$1 ($version)"
    log "  $1 found at $(which "$1") — $version"
    return 0
  else
    fail "$1 niet gevonden"
    log "  $1 NOT FOUND"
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
log "PM2 version: $(pm2 -v 2>/dev/null)"

echo ""

# ---- 2. Dependencies ----
step "dependencies" "${BOLD}[2/8] Dependencies installeren...${NC}"
cd "$APP_DIR"
log "Running npm install in $APP_DIR"
if run npm install; then
  ok "npm packages geïnstalleerd"
else
  fail "npm install gefaald — check $LOG_FILE"
  exit 1
fi
echo ""

# ---- 3. Playwright ----
step "playwright" "${BOLD}[3/8] Playwright Chromium installeren...${NC}"
if run npx playwright install chromium; then
  ok "Chromium browser klaar"
else
  warn "Playwright install overgeslagen (kan later via: npx playwright install chromium)"
fi
echo ""

# ---- 4. Environment ----
step "environment" "${BOLD}[4/8] Environment configureren...${NC}"
if [ ! -f "$APP_DIR/.env" ]; then
  SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
  cat > "$APP_DIR/.env" << EOF
NEXTAUTH_SECRET=$SECRET
NEXTAUTH_URL=http://localhost:$PORT
NEXT_PUBLIC_APP_URL=http://localhost:$PORT
AUTH_TRUST_HOST=true
EOF
  ok ".env aangemaakt met random secret"
  log ".env created with secret ${SECRET:0:8}..."
else
  ok ".env bestaat al"
  log ".env already exists"
fi
echo ""

# ---- 5. Database ----
step "database" "${BOLD}[5/8] Database opzetten...${NC}"
cd "$APP_DIR"
log "Running prisma db push"
if run npx prisma db push; then
  ok "Schema gesynchroniseerd"
else
  fail "Prisma db push gefaald"
  exit 1
fi

log "Running prisma generate"
run npx prisma generate
ok "Prisma client gegenereerd"
echo ""

# ---- 6. Build ----
step "build" "${BOLD}[6/8] Production build...${NC}"
cd "$APP_DIR"
log "Starting Next.js build"
BUILD_START=$(date +%s)

if npm run build >> "$LOG_FILE" 2>&1; then
  BUILD_END=$(date +%s)
  BUILD_TIME=$((BUILD_END - BUILD_START))
  ok "Next.js build succesvol (${BUILD_TIME}s)"
  log "Build completed in ${BUILD_TIME}s"
else
  fail "Build gefaald — check log: $LOG_FILE"
  echo ""
  echo -e "  Laatste 10 regels uit de build log:"
  tail -10 "$LOG_FILE" | sed 's/^/    /'
  exit 1
fi
echo ""

# ---- 7. PM2 Start ----
step "pm2" "${BOLD}[7/8] Services starten met PM2...${NC}"
cd "$COCREATORS_ROOT"

log "Stopping existing PM2 processes"
pm2 delete cocreators-web 2>/dev/null || true
pm2 delete cocreatie-daemon 2>/dev/null || true

log "Starting cocreators-web via PM2"
if pm2 start ecosystem.config.js --only cocreators-web >> "$LOG_FILE" 2>&1; then
  ok "cocreators-web gestart via PM2"
else
  fail "PM2 start gefaald"
  exit 1
fi

log "Starting cocreatie-daemon via PM2"
if pm2 start ecosystem.config.js --only cocreatie-daemon >> "$LOG_FILE" 2>&1; then
  ok "cocreatie-daemon gestart via PM2"
else
  warn "cocreatie-daemon start gefaald (niet kritiek)"
fi

pm2 save >> "$LOG_FILE" 2>&1
log "PM2 config saved"

echo ""

# ---- 8. Open browser ----
step "launch" "${BOLD}[8/8] Server starten...${NC}"

echo -n "  Wachten op server"
TRIES=0
until curl -s http://localhost:$PORT/login > /dev/null 2>&1; do
  echo -n "."
  sleep 1
  TRIES=$((TRIES + 1))
  log "Waiting for server... attempt $TRIES"
  if [ $TRIES -gt 60 ]; then
    echo ""
    fail "Server niet bereikbaar na 60 seconden"
    echo ""
    echo -e "  ${BOLD}PM2 logs:${NC}"
    pm2 logs cocreators-web --nostream --lines 20 2>/dev/null | sed 's/^/    /'
    echo ""
    echo -e "  ${BOLD}Volledige log:${NC} $LOG_FILE"
    log "Server startup FAILED after 60s"
    exit 1
  fi
done
echo ""
ok "Server is live op http://localhost:$PORT (${TRIES}s)"
log "Server is live after ${TRIES}s"

# Open browser
open "http://localhost:$PORT/setup" 2>/dev/null || true
log "Browser opened to http://localhost:$PORT/setup"

# ---- Done ----
echo ""
echo -e "${GREEN}${BOLD}═══════════════════════════════════════════════${NC}"
echo ""
echo -e "  ${GREEN}${BOLD}✅ COCREATORS is live!${NC}"
echo ""
echo -e "  ${BOLD}Dashboard:${NC}   http://localhost:$PORT"
echo -e "  ${BOLD}Onboarding:${NC}  http://localhost:$PORT/setup"
echo -e "  ${BOLD}Install log:${NC} $LOG_FILE"
echo ""
echo -e "  ${BOLD}PM2:${NC}"
echo -e "    pm2 status          Processen bekijken"
echo -e "    pm2 logs            Live logs"
echo -e "    pm2 monit           Resource monitor"
echo ""
echo -e "  ${BOLD}CoCreatie CLI:${NC}"
echo -e "    cocreatie                     Interactieve AI modus"
echo -e "    cocreatie \"doe iets\"          Directe opdracht"
echo -e "    cocreatie /status             Systeem status"
echo -e "    cocreatie /update             Update platform"
echo -e "    cocreatie /logs               Live server logs"
echo ""
echo -e "${GREEN}${BOLD}═══════════════════════════════════════════════${NC}"
echo ""

log "=== Installation COMPLETED ==="
log "Total time: $(($(date +%s) - ${SECONDS:-0}))s"
