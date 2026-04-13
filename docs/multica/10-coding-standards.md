# 10 — Coding Standards (CLAUDE.md regels)

Multica's CLAUDE.md (309 regels) definieert de coding standaarden voor AI agents die aan de codebase werken.

## Verification Loop (NIET ONDERHANDELBAAR)

```
write code → make check → fix failures → repeat until green → THEN consider complete
```

`make check` runt: typecheck + unit tests + Go tests + E2E tests.

## State Management Regels

### TanStack Query = Server State
- Issues, users, workspaces, inbox — ALLES via React Query
- WS events houden het fresh via invalidation
- Geen polling, geen staleTime workarounds

### Zustand = Client State
- UI selections, filters, drafts, modal state
- Stores leven ALLEEN in `packages/core/`
- NOOIT in `packages/views/`

### Harde Regels
1. **NOOIT** server data dupliceren naar Zustand
2. Workspace-scoped queries MOETEN keyen op `wsId`
3. Mutations zijn **optimistic by default** (apply → send → rollback on error → invalidate)
4. WS events invalideren queries — **nooit direct naar stores schrijven**
5. Persist user preferences/drafts; NIET ephemeral UI state of server data
6. Zustand selectors: stable references (geen verse objecten/arrays)

## Package Boundaries (HARD)

```
packages/core/   → zero react-dom, zero localStorage, zero process.env, zero UI
packages/ui/     → zero @multica/core imports (pure UI)
packages/views/  → zero next/*, zero react-router-dom, zero stores
apps/web/        → Next.js APIs ALLEEN in platform/
apps/desktop/    → react-router-dom ALLEEN in platform/
```

### No-Duplication Rule
Als dezelfde logica in beide apps bestaat → MOET naar shared package.
Uitzondering: code die afhangt van Next.js of Electron APIs.

## Cross-Platform Rules

1. Nieuwe page component → `packages/views/<domain>/`
2. Wire in BEIDE apps (web + desktop)
3. Navigatie via `useNavigation().push()` of `<AppLink>`, NOOIT framework-specifiek
4. Guards via `DashboardGuard` uit `packages/views/layout/`
5. Platform-specifieke UI in de betreffende app

## TypeScript & Go

- TypeScript strict mode, expliciete types
- Go: standaard conventions (gofmt, go vet)
- Comments: alleen Engels
- Prefer bestaande patronen boven nieuwe abstracties

## Wat NIET te doen

- GEEN backward compatibility layers tenzij expliciet gevraagd
- GEEN fallback paths of dual-write logica
- GEEN legacy adapters of tijdelijke shims
- GEEN brede refactors tenzij vereist door de taak
- Als een flow/API vervangen wordt en product nog niet live: verwijder het oude pad

## UI/UX Rules

- Prefer shadcn components (Base UI primitives)
- Gebruik shadcn design tokens — GEEN hardcoded kleuren
- Geen extra state tenzij expliciet vereist
- Let op overflow, alignment, spacing
- Identiek component tussen apps → shared package

## CSS

- Semantic tokens (`bg-background`, `text-muted-foreground`) — NOOIT hardcoded Tailwind kleuren
- Shared styles in `packages/ui/styles/`
- NOOIT scrollbar styling, keyframes, of base layer rules dupliceren

## Testing

- Shared business logic → `packages/core/*.test.ts` (geen DOM)
- Shared UI components → `packages/views/*.test.tsx` (jsdom)
- Platform wiring → `apps/web/` of `apps/desktop/`
- E2E flows → `e2e/*.spec.ts` (Playwright)
- NOOIT shared component behavior testen in een app's test file
- Mocking: `vi.hoisted()` + `Object.assign(selectorFn, { getState })` voor Zustand
- Mock `@multica/core/api` voor API calls
- In `packages/views/` tests: nooit next/* of react-router-dom mocken
- TDD: failing test → implement → green

## Commits

Conventional format:
- `feat(scope)` — nieuwe feature
- `fix(scope)` — bug fix
- `refactor(scope)` — code restructuring
- `docs` — documentatie
- `test(scope)` — tests
- `chore(scope)` — tooling/config

## Agent-Specifieke Regels

### Runtimes
- MOETEN de `multica` CLI op PATH hebben
- Agent output gaat door `redact.Text()` voor comment posting

### Multi-tenancy
- Alle queries filteren op `workspace_id`
- `X-Workspace-ID` header routeert requests
- Membership checks op elk endpoint

### Polymorphic Assignees
- `assignee_type` + `assignee_id` op issues
- Kan member of agent zijn
- Agents renderen met paars achtergrond + robot icon

## CLI Release

- Elke productie deployment gaat samen met een CLI release
- Tag op main: `git tag v0.x.x` → `git push origin v0.x.x`
- GitHub Actions triggert GoReleaser
- Default: bump patch version
