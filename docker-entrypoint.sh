#!/bin/sh
set -e

echo "==> COCREATORS Docker Entrypoint"

# Run Prisma migrations against PostgreSQL
echo "==> Running database migrations..."
cd /cocreators/app
npx prisma db push --schema=./prisma/schema.prisma --skip-generate
echo "==> Database ready"

# Back to root
cd /cocreators

# Start PM2 with both processes (Next.js + CoCreatie daemon)
echo "==> Starting PM2 processes..."
exec pm2-runtime start ecosystem.config.js
