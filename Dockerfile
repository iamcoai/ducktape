FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat python3 make g++ git

# ── Stage 1: App dependencies ──────────────────────────────────────
FROM base AS app-deps
WORKDIR /cocreators/app
COPY app/package.json app/package-lock.json* ./
RUN npm ci

# Generate Prisma client for PostgreSQL
COPY app/prisma ./prisma
RUN cp prisma/schema.prod.prisma prisma/schema.prisma
RUN npx prisma generate

# ── Stage 2: CLI dependencies ──────────────────────────────────────
FROM base AS cli-deps
WORKDIR /cocreators/cocreatie-cli
COPY cocreatie-cli/package.json cocreatie-cli/package-lock.json* ./
RUN npm ci --omit=dev 2>/dev/null || npm ci

# ── Stage 3: Build Next.js app ─────────────────────────────────────
FROM base AS builder
WORKDIR /cocreators/app
COPY --from=app-deps /cocreators/app/node_modules ./node_modules
COPY app .
# Use production schema (PostgreSQL)
COPY --from=app-deps /cocreators/app/prisma/schema.prisma ./prisma/schema.prisma
RUN npm run build

# ── Stage 4: Production image ──────────────────────────────────────
FROM base AS runner
WORKDIR /cocreators

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Install PM2 globally
RUN npm install -g pm2

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 cocreators

# Next.js standalone output
RUN mkdir -p app/.next
COPY --from=builder --chown=cocreators:nodejs /cocreators/app/public ./app/public
COPY --from=builder --chown=cocreators:nodejs /cocreators/app/.next/standalone ./app/
COPY --from=builder --chown=cocreators:nodejs /cocreators/app/.next/static ./app/.next/static
COPY --from=builder --chown=cocreators:nodejs /cocreators/app/prisma ./app/prisma

# CoCreatie CLI daemon
COPY --chown=cocreators:nodejs cocreatie-cli/server.js ./cocreatie-cli/server.js
COPY --chown=cocreators:nodejs cocreatie-cli/package.json ./cocreatie-cli/package.json
COPY --from=cli-deps --chown=cocreators:nodejs /cocreators/cocreatie-cli/node_modules ./cocreatie-cli/node_modules

# PM2 ecosystem config
COPY --chown=cocreators:nodejs ecosystem.config.js ./ecosystem.config.js

# Entrypoint
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 3000 18800

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV AUTH_TRUST_HOST=true

ENTRYPOINT ["docker-entrypoint.sh"]
