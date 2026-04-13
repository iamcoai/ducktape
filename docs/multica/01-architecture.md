# 01 — Architecture & Build System

## Monorepo Structure

```
multica/
├── apps/
│   ├── web/          # Next.js 16.2.3 (App Router) — port 3000
│   ├── desktop/      # Electron 39.2.6 (electron-vite) — tabs UI
│   └── docs/         # Fumadocs documentation site — port 4000
├── packages/
│   ├── core/         # Headless business logic (zero react-dom)
│   ├── ui/           # Atomic UI components (zero business logic)
│   ├── views/        # Shared page components (zero framework imports)
│   ├── tsconfig/     # Shared TypeScript config
│   └── eslint-config/# Shared ESLint config
├── server/           # Go backend
│   ├── cmd/
│   │   ├── server/   # HTTP API server (port 8080)
│   │   ├── multica/  # CLI binary
│   │   └── migrate/  # Database migration runner
│   ├── internal/     # Private Go packages
│   │   ├── handler/  # HTTP handlers (29 files)
│   │   ├── middleware/# Auth, CSP, CORS, workspace
│   │   ├── daemon/   # Daemon runtime + execution environment
│   │   ├── realtime/ # WebSocket hub
│   │   ├── auth/     # JWT, cookies, CloudFront
│   │   ├── storage/  # S3 + local file storage
│   │   ├── sanitize/ # HTML sanitization
│   │   ├── events/   # In-process event bus
│   │   ├── cli/      # CLI client library
│   │   └── service/  # Task service (enqueue, claim, lifecycle)
│   ├── pkg/
│   │   ├── db/       # sqlc generated code + queries
│   │   ├── agent/    # Agent CLI detection (claude, codex, etc.)
│   │   ├── protocol/ # WebSocket event types
│   │   └── redact/   # Secret redaction patterns
│   └── migrations/   # 39 migration pairs (up/down SQL)
├── e2e/              # Playwright E2E tests
├── scripts/          # Dev/build/install scripts
└── docker/           # Docker entrypoint
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Go 1.26, Chi router, sqlc, pgx/v5, gorilla/websocket |
| Database | PostgreSQL 17 + pgvector + pg_bigm |
| Frontend | Next.js 16.2.3 (App Router), React 19.2.3 |
| Desktop | Electron 39.2.6, electron-vite, react-router-dom 7.6 |
| State | TanStack Query v5 (server), Zustand v5 (client) |
| Styling | Tailwind CSS v4, shadcn/ui (Base UI primitives) |
| Real-time | Native WebSocket (gorilla server, custom client) |
| Editor | Tiptap v3.22.1 (Markdown-first) |
| DnD | @dnd-kit (Kanban board + sidebar pins + desktop tabs) |
| Testing | Vitest (unit), Playwright (E2E) |
| Build | Turborepo, pnpm workspaces, GoReleaser |
| CI | GitHub Actions (frontend + backend parallel jobs) |

## Internal Packages Pattern

Alle shared packages exporteren raw `.ts`/`.tsx` — geen pre-compilatie. De consuming app's bundler compileert ze direct. Dit geeft:
- Zero-config HMR (wijzigingen in packages zijn instant zichtbaar)
- Go-to-definition werkt direct naar broncode
- Geen build stap per package nodig

## Package Dependency Rules (HARD)

```
apps/web ──────┐
apps/desktop ──┤
               ├─→ packages/views ──→ packages/core
               │                  ──→ packages/ui
               │
               └─→ packages/core (directly)
                   packages/ui   (directly)

packages/core  ←→ GEEN react-dom, GEEN localStorage, GEEN process.env
packages/ui    ←→ GEEN @multica/core imports
packages/views ←→ GEEN next/*, GEEN react-router-dom
```

## Build Commands

| Command | What it does |
|---------|-------------|
| `make dev` | Auto-detect env, install deps, ensure postgres, migrate, start backend + frontend |
| `make check` | typecheck + unit tests + Go tests + E2E tests |
| `make build` | Build server + CLI + migrate Go binaries |
| `make selfhost` | Generate .env, start Docker Compose full stack |
| `make test` | Go tests with DB |
| `pnpm typecheck` | TypeScript typecheck all packages |
| `pnpm test` | Vitest unit tests |
| `make sqlc` | Regenerate sqlc Go code from SQL queries |

## API Proxy Architecture

De Next.js frontend is een pure UI shell. Alle API calls worden geproxied naar de Go backend:

```
Browser → localhost:3000/api/* → (Next.js rewrite) → localhost:8080/api/*
Browser → localhost:3000/ws    → (Next.js rewrite) → localhost:8080/ws
```

Dit wordt geconfigureerd in `apps/web/next.config.ts` via `rewrites()`. De `REMOTE_API_URL` env var bepaalt de backend URL (default `http://localhost:8080`).

## Worktree Support

Het project ondersteunt Git worktrees voor parallelle ontwikkeling. `make worktree-env` genereert een `.env.worktree` met unieke database naam en poorten per worktree. Alle scripts detecteren automatisch of ze in een worktree draaien.

## Release Process

1. Push `v*` tag naar main
2. GitHub Actions runt Go tests
3. GoReleaser bouwt binaries voor darwin/amd64, darwin/arm64, linux/amd64, linux/arm64
4. Publiceert naar GitHub Releases + Homebrew tap (`multica-ai/homebrew-tap`)
