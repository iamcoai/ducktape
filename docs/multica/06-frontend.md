# 06 — Frontend

Next.js 16.2.3 App Router, React 19, TanStack Query v5, Zustand v5.

## App Structure

De web frontend is een **dunne shell** — de meeste logica zit in shared packages:
- `packages/core/` — alle stores, alle API calls, alle types
- `packages/views/` — alle page components, forms, modals
- `packages/ui/` — atomic UI components (shadcn/Base UI)
- `apps/web/` — Next.js wiring, landing pages, auth callbacks

## Pages & Routes

### Dashboard (authenticated)
| Route | Component | Description |
|-------|-----------|-------------|
| `/issues` | `IssuesPage` | Board/list view met filters, DnD kanban |
| `/issues/[id]` | `IssueDetail` | Resizable detail met timeline + sidebar |
| `/my-issues` | `MyIssuesPage` | Persoonlijke issue view |
| `/projects` | `ProjectsPage` | Project list met progress rings |
| `/projects/[id]` | `ProjectDetail` | Project detail met embedded issue board |
| `/agents` | `AgentsPage` | Agent management (list + detail panels) |
| `/inbox` | `InboxPage` | Notificatie inbox met issue detail |
| `/runtimes` | `RuntimesPage` | Runtime monitoring + usage charts |
| `/skills` | `SkillsPage` | Skill library management |
| `/settings` | `SettingsPage` | Workspace settings (tabs) |

### Public
| Route | Description |
|-------|-------------|
| `/` | Landing page |
| `/login` | Email/code + Google login |
| `/auth/callback` | Google OAuth callback |

## State Management

### Server State: TanStack Query v5
Alle API data leeft in de React Query cache. Nooit gedupliceerd naar Zustand.

**Query key hierarchie:**
```
["issues", wsId, "list"]              — issue list
["issues", wsId, "detail", issueId]   — single issue
["issues", "timeline", issueId]       — comments + activity
["inbox", wsId]                       — inbox items
["workspaces", wsId, "agents"]        — agent list
["runtimes", wsId]                    — runtime list
["chat", "messages", sessionId]       — chat messages
```

**Mutations zijn optimistic by default:**
1. `onMutate`: cancel in-flight queries, snapshot cache, apply optimistic update
2. `onError`: rollback naar snapshot
3. `onSettled`: invalidate om server truth te garanderen

### Client State: Zustand v5
Alle stores in `packages/core/`. Nooit in `packages/views/`.

| Store | Purpose |
|-------|---------|
| `useAuthStore` | User, login/logout |
| `useWorkspaceStore` | Current workspace |
| `useChatStore` | Chat panel state |
| `useIssueViewStore` | Board/list view, filters, sort (persisted per workspace) |
| `useIssueSelectionStore` | Multi-select voor batch ops |
| `useIssueDraftStore` | Issue creation draft (overleeft navigatie) |
| `useSearchStore` | Search command open/close |
| `useModalStore` | Global modal state |
| `useNavigationStore` | Last visited path |

**Workspace-scoped persistence:** `createWorkspaceAwareStorage()` prefixt keys met workspace ID.

### Real-Time: Native WebSocket

**56 event types** gedefinieerd in `packages/core/types/events.ts`.

`useRealtimeSync` hook koppelt WS events aan React Query cache:
- **Generic prefix-based invalidation** (100ms debounced): `agent:*` → invalidate agent queries
- **Specific handlers:** `issue:created/updated/deleted` direct cache manipulatie
- **Reconnect:** invalidate ALL query keys om gemiste events te recoveren

## Key UI Features

### Issue Board (Kanban)
- DnD Kit drag-and-drop tussen status kolommen
- Sortable cards binnen kolommen
- Status kolommen: backlog, todo, in_progress, in_review, done, blocked
- Drag switched automatisch naar "Manual" sort mode

### Issue Detail
- Resizable two-panel layout (react-resizable-panels)
- Links: titel (editable) + description (Tiptap) + timeline (comments + activity + reactions)
- Rechts: Status, Priority, Assignee (mens of agent), Project, Due Date, Subscribers, Sub-issues, Agent live card, Usage stats

### Batch Operations
- Multi-select in list view
- Batch status/priority/delete
- Selection overleeft filter changes

### Rich Text Editor (Tiptap v3.22.1)
- Markdown-first: load via `@tiptap/markdown`, save via `editor.getMarkdown()`
- Extensions: StarterKit, CodeBlockLowlight, Image, Link, Table, Typography
- Custom Mention extension met suggestion popup
- File upload via drag-drop

### Search Command (`Cmd+K`)
- Pages (statische navigatie) + Issues (API search) + Projects (API search)
- 300ms debounced met abort controller
- Recent issues sectie

### Chat Interface
- Floating panel of half-screen
- Agent selector dropdown
- Real-time message streaming via WebSocket
- Timeline items: text, thinking, tool_use, tool_result, error
- Stop button voor running tasks

## Platform Bridge Pattern

`NavigationAdapter` interface:
```typescript
interface NavigationAdapter {
  push(path: string): void
  replace(path: string): void
  back(): void
  pathname: string
  searchParams: URLSearchParams
}
```

Web: Next.js router adapter. Desktop: react-router-dom adapter. `AppLink` component gebruikt dit ipv framework-specifieke `<Link>`.

## API Client

**`ApiClient`** class in `packages/core/api/client.ts`. Single class met typed methods voor elk endpoint.

Headers per request:
- `Content-Type: application/json`
- `X-Request-ID: <random>` (tracing)
- `Authorization: Bearer <token>` (token mode)
- `X-Workspace-ID: <wsId>` (multi-tenancy)
- `X-CSRF-Token: <csrf>` (van cookie)
- `credentials: "include"` (voor HttpOnly cookies)

Error handling: 401 → auto-clear token, 404 → warning, anders → parsed JSON error.
