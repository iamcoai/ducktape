# FRONT-END PRD — COCREATORS AI Native Workspace

## 1. Overview
COCREATORS is a Next.js-based AI Native Workspace dashboard that combines the best UI patterns from Open-WebUI (chat interface, model management), OpenClaw (gateway dashboard, real-time sessions), Context-Hub (knowledge management), and OpenViking (agent context organization) into a unified, modern web application.

## 2. Tech Stack
| Layer | Technology |
|-------|-----------|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript (strict mode) |
| Styling | Tailwind CSS v4 |
| Components | ShadCN/UI (all components) |
| State Management | Zustand + React Context |
| Forms | React Hook Form + Zod |
| Data Fetching | TanStack Query v5 |
| AI SDK | Vercel AI SDK (@ai-sdk/openai, @ai-sdk/ui) |
| Charts | Recharts |
| DnD | @dnd-kit (Kanban) |
| Icons | Lucide React |
| WebSockets | Socket.IO client |

## 3. Design System

### 3.1 Units
- ALL measurements in `rem` — zero `px` values anywhere
- Base font: 1rem = 16px equivalent
- Spacing scale: 0.25rem increments (matching Tailwind)

### 3.2 Layout Philosophy
- **No container-in-container-in-container** — maximum 2 levels of nesting
- Flat component hierarchy with CSS Grid and Flexbox
- Left sidebar (16rem width) + main content area
- Sidebar collapses to icon-only (4rem) on smaller screens
- Full collapse to bottom nav on mobile (<48rem)

### 3.3 Responsive Breakpoints
| Breakpoint | Width | Behavior |
|-----------|-------|----------|
| Mobile | < 48rem | Bottom navigation, stacked layout |
| Tablet | 48–64rem | Collapsed sidebar (icons), content adapts |
| Desktop | > 64rem | Full sidebar + content |

### 3.4 Theme
- Dark mode default with light mode toggle
- CSS variables for brand colors (customizable per client)
- ShadCN theme tokens for consistency

## 4. Page Structure

### 4.1 Shell Layout (`/app/layout.tsx`)
```
┌─────────────────────────────────────────┐
│ Sidebar │ Header (breadcrumb + user)    │
│         │───────────────────────────────│
│ Nav     │                               │
│ Items   │     Main Content Area         │
│         │                               │
│         │                               │
│ User    │                               │
│ Avatar  │                               │
└─────────────────────────────────────────┘
```

### 4.2 Pages
| Route | Page | Key Components |
|-------|------|---------------|
| `/` | Dashboard | MetricCards, AgentStatusGrid, ActivityFeed, QuickActions |
| `/chat` | Chat Interface | ChatSidebar, MessageList, InputArea, ModelSelector, StreamingIndicator |
| `/chat/[sessionId]` | Chat Session | Same as above, loaded session |
| `/kanban` | Kanban Board | KanbanColumn, TaskCard, FilterBar, CreateTaskDialog |
| `/knowledge` | Knowledge Base | FileExplorer, DocumentEditor, SearchBar, TagFilter |
| `/agents` | Agent Management | AgentCard, OrgChart, CreateAgentDialog, AgentDetailPanel |
| `/analytics` | Usage Analytics | UsageCharts, TokenConsumption, CostBreakdown, DateRangePicker |
| `/settings` | Settings | SettingsTabs, ApiKeyManager, ThemeSelector, ProfileForm |
| `/admin` | Admin Panel | UrlScraper, BrandingEditor, ContentManager, DeploymentStatus |

## 5. Component Architecture

### 5.1 Shared Components (`/src/components/`)
- `AppSidebar` — Main navigation sidebar using ShadCN Sidebar
- `AppHeader` — Breadcrumbs, search, notifications, user menu
- `ThemeProvider` — Dark/light mode context
- `WebSocketProvider` — Real-time connection context
- `StreamingMessage` — Token-by-token message rendering

### 5.2 Component Rules
1. Server Components by default
2. `"use client"` only for: interactivity, browser APIs, useState/useEffect
3. No prop drilling beyond 2 levels — use context or Zustand
4. Every component has explicit TypeScript interfaces
5. Colocate route-specific components in their route folder

## 6. State Management

### 6.1 Zustand Stores
- `useChatStore` — messages, sessions, active model, streaming state
- `useKanbanStore` — boards, columns, tasks, filters
- `useAgentStore` — agent definitions, status, orchestration state
- `useWebSocketStore` — connection status, real-time events
- `useThemeStore` — theme preferences, sidebar state

### 6.2 Server State
- TanStack Query for all API data fetching
- Optimistic updates for Kanban drag-and-drop
- Stale-while-revalidate for dashboard metrics

## 7. Real-time Architecture
- Socket.IO for WebSocket connections
- Events: `agent:status`, `agent:output`, `chat:stream`, `task:update`
- Visual indicators: live typing, agent activity dots, task progress bars
- Reconnection with exponential backoff

## 8. Accessibility
- WCAG 2.1 AA compliance
- Keyboard navigation for all interactions
- ARIA labels on all interactive elements
- Focus management for modals and drawers
- Screen reader support via ShadCN defaults

## 9. Performance Targets
| Metric | Target |
|--------|--------|
| FCP | < 1.2s |
| LCP | < 2.5s |
| CLS | < 0.1 |
| TTI | < 3.5s |
| Bundle (initial) | < 200KB gzipped |
