# USERFLOW PRD — COCREATORS AI Native Workspace

## 1. Overview
This document describes all user journeys through the COCREATORS workspace, from initial setup through daily usage and admin operations.

## 2. User Roles
| Role | Capabilities |
|------|-------------|
| **Admin** | Full access: scraping, branding, user management, agent config, all features |
| **User** | Chat, Kanban, Knowledge Base, view agents, view analytics |

## 3. Core User Flows

### 3.1 First-Time Setup (Admin)
```
1. Deploy Docker container
2. Navigate to localhost:3000
3. Redirect to /setup (first-run wizard)
4. Create admin account (email + password)
5. Configure OpenRouter API key
6. Optional: Enter client website URL → auto-scrape
7. Review extracted branding (logo, colors, content)
8. Confirm → redirect to Dashboard
```

### 3.2 Login Flow
```
1. Navigate to / → redirect to /login (if unauthenticated)
2. Enter email + password
3. Authenticated → redirect to /
4. Session persists via secure HTTP-only cookie
```

### 3.3 Dashboard Overview
```
1. User lands on / (Dashboard)
2. Sees:
   - Quick metrics: active agents, open tasks, total chats, token usage
   - Agent status grid (live indicators via WebSocket)
   - Recent activity feed (chats, tasks, agent actions)
   - Quick action buttons (New Chat, New Task, Launch Agent)
3. Clicks quick action → navigates to respective page
```

### 3.4 Chat Flow
```
1. Navigate to /chat
2. Left panel: session list (searchable, sortable by date)
3. Click "New Chat" → creates session
4. Select model from dropdown (OpenRouter models)
5. Type message → send
6. See streaming response (token-by-token)
7. Optional: attach documents, switch models mid-conversation
8. Chat auto-saves to session
9. Can rename/delete sessions from sidebar
```

### 3.5 Kanban Flow
```
1. Navigate to /kanban
2. See columns: Backlog | Todo | In Progress | Review | Done
3. Click "+" on column → create task (title, description, priority, labels, assignee)
4. Drag-and-drop tasks between columns
5. Click task → detail panel slides in from right
6. Edit task details, add comments, assign to agent
7. Filter bar: by priority, label, assignee
8. Agent-assigned tasks show live progress indicators
```

### 3.6 Knowledge Base Flow
```
1. Navigate to /knowledge
2. Left panel: file tree (folders and documents)
3. Create folder / document via context menu or buttons
4. Click document → editor opens in main area
5. Rich text editing with markdown support
6. Save (auto-save enabled)
7. Search across all documents via search bar
8. Tag documents for organization
9. Documents available as context for agents
```

### 3.7 Agents Flow
```
1. Navigate to /agents
2. See org chart: Orchestrator at top → specialist agents below
3. Click "Create Agent" → dialog:
   - Name, description
   - System prompt (template suggestions provided)
   - Model selection
   - Tool permissions
   - Parent agent (hierarchy)
4. Created agent appears in org chart
5. Click agent → detail panel:
   - Configuration editing
   - Live status (via WebSocket)
   - Activity log / output stream
   - Performance metrics
6. "Run Agent" → triggers execution, streams output in real-time
```

### 3.8 Analytics Flow
```
1. Navigate to /analytics
2. Date range picker (default: last 7 days)
3. See:
   - Token consumption chart (by model, by agent)
   - Cost breakdown (daily/weekly/monthly)
   - Most active agents
   - Chat session stats
   - API call volume
4. Export data as CSV
```

### 3.9 Admin: Website Scraping Flow
```
1. Navigate to /admin
2. "Client Setup" tab
3. Enter website URL
4. Click "Analyze" → background job starts
5. Progress indicator shows scraping status
6. Results populate:
   - Extracted logo and colors
   - Company name and description
   - Blog articles (titles, summaries, URLs)
   - Service/product pages
   - Contact information
   - Tone of voice analysis
7. Admin reviews and adjusts
8. Click "Apply" → branding updates across workspace
9. Extracted content populates Knowledge Base
```

### 3.10 Admin: Branding Customization
```
1. Navigate to /admin → "Branding" tab
2. Upload logo / favicon
3. Set primary and secondary colors (with preview)
4. Set company name
5. Configure tone of voice for AI agents
6. Preview changes in real-time
7. Save → all pages update immediately
```

## 4. Navigation Structure
```
Sidebar:
  ├── Dashboard (/)
  ├── Chat (/chat)
  ├── Kanban (/kanban)
  ├── Knowledge (/knowledge)
  ├── Agents (/agents)
  ├── Analytics (/analytics)
  ├── ─────────────
  ├── Settings (/settings)
  └── Admin (/admin) [admin only]
```

## 5. Mobile Adaptations
- Sidebar collapses to bottom tab bar
- Chat: full-screen message view, swipe for sessions
- Kanban: horizontal scroll columns, tap to expand cards
- Knowledge: drawer-based file tree
- All modals become full-screen sheets
