#!/usr/bin/env bash
# Verify the SOLARIF Docker image builds successfully.
# Based on paperclip-reference/scripts/docker-build-test.sh
# Skips gracefully when docker is not available.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# Detect container runtime
if command -v docker >/dev/null 2>&1; then
  RUNTIME=docker
else
  echo "SKIP: docker not found — skipping build test"
  exit 0
fi

# Verify the daemon is reachable
if ! "$RUNTIME" info >/dev/null 2>&1; then
  echo "SKIP: docker is installed but not running — skipping build test"
  exit 0
fi

IMAGE_TAG="solarif-build-test:$$"
trap '"$RUNTIME" rmi "$IMAGE_TAG" >/dev/null 2>&1 || true' EXIT

echo "==> Testing SOLARIF Docker build with $RUNTIME"
"$RUNTIME" build \
  -f "$REPO_ROOT/Dockerfile" \
  -t "$IMAGE_TAG" \
  "$REPO_ROOT"

echo "==> Verifying key binaries and files in image"
"$RUNTIME" run --rm "$IMAGE_TAG" sh -c '
  set -e
  echo "node: $(node --version)"
  echo "npm: $(npm --version)"
  echo "pm2: $(pm2 --version)"
  # Verify Next.js standalone server
  test -f /solarif/app/server.js && echo "Next.js standalone: OK" || { echo "FAIL: /solarif/app/server.js missing"; exit 1; }
  # Verify cocreatie daemon
  test -f /solarif/cocreatie-cli/server.js && echo "Cocreatie daemon: OK" || { echo "FAIL: cocreatie-cli/server.js missing"; exit 1; }
  # Verify PM2 ecosystem config
  test -f /solarif/ecosystem.config.js && echo "PM2 ecosystem: OK" || { echo "FAIL: ecosystem.config.js missing"; exit 1; }
  # Verify Prisma schema (should be PostgreSQL version)
  test -f /solarif/app/prisma/schema.prisma && echo "Prisma schema: OK" || { echo "FAIL: prisma/schema.prisma missing"; exit 1; }
  grep -q "postgresql" /solarif/app/prisma/schema.prisma && echo "Prisma provider: postgresql OK" || { echo "FAIL: schema.prisma is not PostgreSQL"; exit 1; }
'

echo "PASS: SOLARIF Docker build test succeeded"
