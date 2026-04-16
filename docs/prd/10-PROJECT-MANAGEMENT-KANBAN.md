# PRD-010: Project Management & Kanban Upgrade — COCREATORS AI Native Workspace

## Status: Not Started

## Pre-requisite: PRD-011 (Cross-Feature Integration) Laag 1-4 moet EERST gebouwd zijn

Dit PRD bouwt voort op de fundamenten uit PRD-011:
- **Laag 1** (Access Control) — permissions per project/board/taak
- **Laag 2** (Knowledge → Agents) — agents die bedrijfskennis kunnen raadplegen
- **Laag 3** (Chat → Agent Dispatch) — agents die vanuit chat taken uitvoeren
- **Laag 4** (Task Queue) — `AgentTask` model en `task-tracker.ts` library

## Broncode Referenties

| Repo | Pad | Wat we gebruiken |
|------|-----|-----------------|
| OpenClaw | `openclaw-reference/src/tasks/` | `TaskRecord` type (task-registry.types.ts:52-75), status lifecycle, task executor |
| OpenViking | `openviking-reference/openviking/service/task_tracker.py` | TaskStatus enum, create/start/complete/fail pattern |
| OpenViking | `openviking-reference/openviking/storage/queuefs/semantic_dag.py` | DAG-based task execution, DagStats, concurrency control |
| Open-WebUI | `open-webui-reference/backend/open_webui/models/access_grants.py` | AccessGrant model voor project/board permissions |
| Open-WebUI | `open-webui-reference/backend/open_webui/tools/builtin.py` | `query_knowledge_files()` (regels 1989-2167) voor agent-taak knowledge injectie |

## 1. Overview

Upgrade het huidige basis Kanban-systeem (1 board, 5 kolommen, simpele taakkaarten) naar een volwaardig projectmanagement platform geinspireerd op Asana, Linear en Notion. Het systeem ondersteunt afdelings-gebaseerde organisatie, volledige taak-hierarchie, comments, notificaties, meerdere views, en AI-agent taak integratie met live progress tracking.

## 2. Probleemstelling

Het huidige Kanban is een MVP zonder:
- Projecten of afdelingen (alles op 1 bord)
- Subtaken, checklists, of taak nummering
- Comments of activiteitenlog per taak
- Notificatiesysteem
- Timeline, kalender of lijst views
- Agent-taak delegatie met goedkeuringsflow
- Voortgangsindicatoren op project/taak niveau

## 3. Doelen

1. **Afdelings-gebaseerde organisatie** — Projecten binnen bedrijfsafdelingen (Sales, Marketing, HR, etc.)
2. **Volledige taak-hierarchie** — Projecten > Boards > Kolommen > Taken > Subtaken > Checklists
3. **Samenwerking** — Comments per taak, @mentions, activiteitenlog
4. **Notificaties** — Taak toewijzing, mentions, deadlines, agent updates
5. **Meerdere views** — Board (Kanban), List, Timeline (Gantt), Calendar
6. **AI Agent integratie** — Taken delegeren aan agents met live progress en approve/reject
7. **Voortgang** — Project/taak progress tracking met visuele indicatoren

---

## 4. Database Schema

### 4.1 Nieuwe Models

#### Department
| Veld | Type | Beschrijving |
|------|------|-------------|
| id | String @id @default(cuid()) | Primary key |
| name | String @unique | "Sales", "Marketing", etc. |
| slug | String @unique | "sales", "marketing" |
| description | String? | Optionele beschrijving |
| icon | String @default("Building2") | Lucide icon naam |
| color | String @default("#6366F1") | Hex kleur |
| order | Int @default(0) | Sorteervolgorde |
| projects | Project[] | Relatie naar projecten |
| createdAt | DateTime @default(now()) | |
| updatedAt | DateTime @updatedAt | |

#### Project
| Veld | Type | Beschrijving |
|------|------|-------------|
| id | String @id @default(cuid()) | Primary key |
| name | String | Projectnaam |
| description | String? | Beschrijving |
| prefix | String @unique | "MKT", "ENG" — voor taak nummering |
| status | String @default("ACTIVE") | ACTIVE / ON_HOLD / COMPLETED / ARCHIVED |
| color | String @default("#3B82F6") | Hex kleur |
| icon | String @default("Folder") | Lucide icon |
| startDate | DateTime? | Startdatum |
| endDate | DateTime? | Einddatum |
| departmentId | String | FK naar Department |
| ownerId | String | FK naar User |
| members | ProjectMember[] | Relatie naar leden |
| boards | KanbanBoard[] | Relatie naar boards |
| taskCounter | Int @default(0) | Auto-increment voor taak nummering |
| createdAt | DateTime @default(now()) | |
| updatedAt | DateTime @updatedAt | |

#### ProjectMember
| Veld | Type | Beschrijving |
|------|------|-------------|
| id | String @id @default(cuid()) | Primary key |
| projectId | String | FK naar Project |
| userId | String | FK naar User |
| role | String @default("MEMBER") | OWNER / ADMIN / MEMBER / VIEWER |
| createdAt | DateTime @default(now()) | |
| @@unique | [projectId, userId] | Compound unique |

#### TaskComment
| Veld | Type | Beschrijving |
|------|------|-------------|
| id | String @id @default(cuid()) | Primary key |
| content | String | Markdown content |
| taskId | String | FK naar KanbanTask |
| authorId | String | FK naar User |
| agentId | String? | Indien geplaatst door agent |
| createdAt | DateTime @default(now()) | |
| updatedAt | DateTime @updatedAt | |

#### TaskActivity
| Veld | Type | Beschrijving |
|------|------|-------------|
| id | String @id @default(cuid()) | Primary key |
| taskId | String | FK naar KanbanTask |
| userId | String? | FK naar User (of null bij agent actie) |
| agentId | String? | Agent die actie uitvoerde |
| action | String | CREATED / ASSIGNED / MOVED / PRIORITY_CHANGED / COMMENTED / STATUS_CHANGED / DUE_DATE_SET / SUBTASK_COMPLETED / AGENT_STARTED / AGENT_COMPLETED / AGENT_FAILED |
| field | String? | Welk veld gewijzigd |
| oldValue | String? | Oude waarde |
| newValue | String? | Nieuwe waarde |
| metadata | String? | JSON string voor extra context |
| createdAt | DateTime @default(now()) | |

#### ChecklistItem
| Veld | Type | Beschrijving |
|------|------|-------------|
| id | String @id @default(cuid()) | Primary key |
| title | String | Item tekst |
| completed | Boolean @default(false) | Afgevinkt? |
| order | Int | Sorteervolgorde |
| taskId | String | FK naar KanbanTask |
| createdAt | DateTime @default(now()) | |
| updatedAt | DateTime @updatedAt | |

#### Notification
| Veld | Type | Beschrijving |
|------|------|-------------|
| id | String @id @default(cuid()) | Primary key |
| type | String | TASK_ASSIGNED / MENTIONED / DUE_SOON / COMMENT / STATUS_CHANGED / AGENT_COMPLETED / AGENT_FAILED |
| title | String | Notificatie titel |
| body | String? | Extra tekst |
| link | String? | Relatieve URL, bijv. "/projects/xyz/tasks/abc" |
| read | Boolean @default(false) | Gelezen? |
| userId | String | FK naar ontvanger (User) |
| actorId | String? | FK naar User die triggerde |
| taskId | String? | FK naar gerelateerde taak |
| metadata | String? | JSON string |
| createdAt | DateTime @default(now()) | |

#### AgentTaskExecution
| Veld | Type | Beschrijving |
|------|------|-------------|
| id | String @id @default(cuid()) | Primary key |
| taskId | String | FK naar KanbanTask |
| agentId | String | Agent ID |
| status | String @default("PENDING") | PENDING / IN_PROGRESS / AWAITING_APPROVAL / COMPLETED / FAILED |
| progress | Int @default(0) | 0-100 percentage |
| input | String? | Prompt naar agent |
| output | String? | Agent resultaat |
| errorMessage | String? | Foutmelding bij failure |
| startedAt | DateTime? | Start uitvoering |
| completedAt | DateTime? | Einde uitvoering |
| approvedBy | String? | User ID die goedkeurde |
| createdAt | DateTime @default(now()) | |
| updatedAt | DateTime @updatedAt | |

### 4.2 Aanpassingen Bestaande Models

#### KanbanBoard — toevoegen:
| Veld | Type | Beschrijving |
|------|------|-------------|
| projectId | String? | FK naar Project (nullable voor backward compat) |

#### KanbanTask — toevoegen:
| Veld | Type | Beschrijving |
|------|------|-------------|
| taskNumber | String? | "MKT-42" format |
| startDate | DateTime? | Startdatum voor timeline |
| estimatedHours | Float? | Geschatte uren |
| parentTaskId | String? | Self-relation voor subtaken |
| subtasks | KanbanTask[] | @relation("SubTasks") |
| dependencies | String @default("") | Comma-separated task IDs |
| comments | TaskComment[] | Relatie |
| activities | TaskActivity[] | Relatie |
| checklist | ChecklistItem[] | Relatie |
| agentExecutions | AgentTaskExecution[] | Relatie |

#### User — toevoegen relaties:
- ownedProjects: Project[] @relation("ProjectOwner")
- projectMembers: ProjectMember[] @relation("ProjectMemberships")
- taskComments: TaskComment[] @relation("TaskComments")
- taskActivities: TaskActivity[] @relation("TaskActivities")
- notifications: Notification[] @relation("Notifications")
- actedNotifications: Notification[] @relation("NotificationActors")

### 4.3 Pre-built Afdelingen (Seed Data)

12 standaard afdelingen voor MKB bedrijven:

| Afdeling | Slug | Icon | Kleur |
|----------|------|------|-------|
| Sales | sales | Receipt | #22C55E (green) |
| Marketing | marketing | Megaphone | #8B5CF6 (purple) |
| Administratie | administratie | Building | #64748B (slate) |
| Finance | finance | Coins | #10B981 (emerald) |
| Growth | growth | TrendingUp | #F97316 (orange) |
| PR | pr | Newspaper | #06B6D4 (cyan) |
| HR | hr | Users | #EC4899 (pink) |
| Operations | operations | Settings | #F59E0B (amber) |
| Engineering | engineering | Code | #3B82F6 (blue) |
| Klantenservice | klantenservice | Headphones | #14B8A6 (teal) |
| Legal | legal | Scale | #EF4444 (red) |
| Product | product | Layout | #7C3AED (violet) |

---

## 5. API Routes

### 5.1 Afdelingen

| Method | Route | Beschrijving |
|--------|-------|-------------|
| GET | `/api/departments` | Lijst afdelingen met project counts |
| POST | `/api/departments` | Maak afdeling (admin only) |
| PATCH | `/api/departments` | Update afdeling naam/kleur/icon |
| GET | `/api/departments/[id]` | Afdeling met projecten |

### 5.2 Projecten

| Method | Route | Beschrijving |
|--------|-------|-------------|
| GET | `/api/projects` | Lijst projecten (filter: departmentId, status, membership) |
| POST | `/api/projects` | Maak project (auto-prefix, default board met 5 kolommen) |
| GET | `/api/projects/[id]` | Project detail met boards, members, progress stats |
| PATCH | `/api/projects/[id]` | Update project |
| DELETE | `/api/projects/[id]` | Archiveer project (status=ARCHIVED) |
| GET | `/api/projects/[id]/members` | Lijst projectleden |
| POST | `/api/projects/[id]/members` | Voeg lid toe |
| DELETE | `/api/projects/[id]/members/[userId]` | Verwijder lid |
| GET | `/api/projects/[id]/progress` | Voortgangsstatistieken |
| GET | `/api/projects/[id]/timeline` | Taken met start/end dates voor Gantt |
| GET | `/api/projects/[id]/calendar` | Taken per due date voor kalender |

### 5.3 Taken (uitbreiding bestaand)

| Method | Route | Beschrijving |
|--------|-------|-------------|
| GET | `/api/kanban/tasks` | + filters: projectId, assigneeId, startDate, endDate |
| POST | `/api/kanban/tasks` | + velden: startDate, estimatedHours, parentTaskId, auto taskNumber |
| PATCH | `/api/kanban/tasks` | + alle nieuwe velden, activity logging bij wijzigingen |
| DELETE | `/api/kanban/tasks` | Nieuw: verwijder taak met cascade |
| GET | `/api/kanban/tasks/[id]` | Nieuw: volledig detail (comments, activities, subtasks, checklist) |

### 5.4 Taak Sub-resources

| Method | Route | Beschrijving |
|--------|-------|-------------|
| GET | `/api/kanban/tasks/[id]/comments` | Lijst comments |
| POST | `/api/kanban/tasks/[id]/comments` | Comment plaatsen (parse @mentions, maak notificaties) |
| PATCH | `/api/kanban/tasks/[id]/comments/[commentId]` | Comment bewerken |
| DELETE | `/api/kanban/tasks/[id]/comments/[commentId]` | Comment verwijderen |
| GET | `/api/kanban/tasks/[id]/activity` | Activiteitenlog |
| GET | `/api/kanban/tasks/[id]/checklist` | Lijst checklist items |
| POST | `/api/kanban/tasks/[id]/checklist` | Item toevoegen |
| PATCH | `/api/kanban/tasks/[id]/checklist/[itemId]` | Item toggle/update |
| DELETE | `/api/kanban/tasks/[id]/checklist/[itemId]` | Item verwijderen |

### 5.5 Notificaties

| Method | Route | Beschrijving |
|--------|-------|-------------|
| GET | `/api/notifications` | Gebruiker notificaties (paginated, unread eerst) |
| GET | `/api/notifications/unread-count` | Unread count voor badge |
| PATCH | `/api/notifications/[id]` | Markeer als gelezen |
| POST | `/api/notifications/mark-all-read` | Alles gelezen markeren |

### 5.6 Agent Taak Uitvoering

| Method | Route | Beschrijving |
|--------|-------|-------------|
| POST | `/api/kanban/tasks/[id]/agent-execute` | Start agent uitvoering |
| POST | `/api/kanban/tasks/[id]/agent-approve` | Goedkeuren agent resultaat |
| POST | `/api/kanban/tasks/[id]/agent-reject` | Afwijzen, optioneel opnieuw uitvoeren |
| GET | `/api/kanban/tasks/[id]/agent-status` | Laatste uitvoering status/progress |

---

## 6. Frontend Architectuur

### 6.1 Routing Structuur

```
/projects                              → Afdelingen/projecten overzicht
/projects/[projectId]                  → Redirect naar /board
/projects/[projectId]/board            → Kanban board view (DnD)
/projects/[projectId]/list             → Tabel/lijst view
/projects/[projectId]/timeline         → Gantt timeline view
/projects/[projectId]/calendar         → Kalender view
/projects/[projectId]/settings         → Project instellingen (leden, details)
/projects/[projectId]/tasks/[taskId]   → Taak detail (ook als slide-over panel)
```

### 6.2 Sidebar Transformatie

Huidige flat "Kanban" link → collapsible tree:

```
Projects (icon: Kanban)
  ├─ [Afdeling: Sales]           (collapsible)
  │   ├─ Project Alpha
  │   └─ Project Beta
  ├─ [Afdeling: Engineering]     (collapsible)
  │   └─ Project Gamma
  └─ + Nieuw Project (actie knop)
```

- ShadCN `Collapsible` component
- Lazy loading: tree laadt alleen bij expand
- TanStack Query met 5 min staleTime

### 6.3 View Switcher

Tab-style component in project layout:
```
[Board] [List] [Timeline] [Calendar]
```
- Gebruikt `usePathname()` voor actieve tab
- `<Link>` navigatie, elke view is eigen page met code splitting

### 6.4 Task Detail Panel

Dubbele implementatie:
1. **Route** (`/projects/[projectId]/tasks/[taskId]`) voor direct linking
2. **Slide-over** (ShadCN Sheet) bij klik op task card

Tabs in panel: **Details** | **Comments** | **Activity** | **Checklist**

### 6.5 Component Hierarchie

```
src/components/
├── projects/
│   ├── department-list.tsx             Afdeling kaarten grid
│   ├── project-card.tsx                Project kaart met progress ring
│   ├── project-header.tsx              Naam, status badge, member avatars
│   ├── view-switcher.tsx               Board|List|Timeline|Calendar tabs
│   ├── create-project-dialog.tsx       Afdeling, naam, prefix, leden
│   └── project-sidebar-tree.tsx        Collapsible dept → project tree
├── tasks/
│   ├── task-detail-panel.tsx           Slide-over: volledig taak overzicht
│   ├── task-card-enhanced.tsx          Task#, subtask count, progress
│   ├── task-comments.tsx               Comment thread met @mention
│   ├── task-activity-feed.tsx          Timeline van wijzigingen
│   ├── task-checklist.tsx              Checkbox lijst sub-items
│   ├── task-create-enhanced.tsx        Alle velden: dates, assignee, agent
│   ├── subtask-list.tsx                Inline subtask beheer
│   └── agent-execution-panel.tsx       Progress bar, approve/reject
├── views/
│   ├── list-view.tsx                   Tabel: task#, titel, status, assignee
│   ├── timeline-view.tsx               Horizontale Gantt bars
│   └── calendar-view.tsx               Maand grid met taak kaarten
├── notifications/
│   ├── notification-bell.tsx           Header bel met unread count
│   ├── notification-dropdown.tsx       Popover met recente notificaties
│   └── notification-item.tsx           Enkele notificatie rij
└── layout/
    └── app-sidebar.tsx                 Aangepast: collapsible project tree
```

---

## 7. State Management

### 7.1 Nieuwe Zustand Stores

#### project-store.ts
```typescript
interface ProjectStore {
  expandedDepartments: string[];
  expandedProjects: string[];
  toggleDepartment: (id: string) => void;
  toggleProject: (id: string) => void;
  activeProjectId: string | null;
  activeView: 'board' | 'list' | 'timeline' | 'calendar';
  setActiveProject: (id: string | null) => void;
  setActiveView: (view: string) => void;
}
```

#### notification-store.ts
```typescript
interface NotificationStore {
  unreadCount: number;
  isDropdownOpen: boolean;
  setUnreadCount: (count: number) => void;
  setDropdownOpen: (open: boolean) => void;
  decrementUnread: () => void;
}
```

#### task-detail-store.ts
```typescript
interface TaskDetailStore {
  selectedTaskId: string | null;
  isPanelOpen: boolean;
  activeTab: 'details' | 'comments' | 'activity' | 'checklist';
  openTask: (taskId: string) => void;
  closePanel: () => void;
  setTab: (tab: string) => void;
}
```

### 7.2 TanStack Query Keys

```typescript
const projectKeys = {
  all: ['projects'],
  list: (filters) => ['projects', 'list', filters],
  detail: (id) => ['projects', id],
  progress: (id) => ['projects', id, 'progress'],
  members: (id) => ['projects', id, 'members'],
};

const taskKeys = {
  columns: (boardId) => ['tasks', 'columns', boardId],
  detail: (id) => ['tasks', id],
  comments: (id) => ['tasks', id, 'comments'],
  activity: (id) => ['tasks', id, 'activity'],
  timeline: (projectId) => ['tasks', 'timeline', projectId],
  calendar: (projectId, month) => ['tasks', 'calendar', projectId, month],
};

const notificationKeys = {
  list: ['notifications'],
  unreadCount: ['notifications', 'unread-count'],  // refetchInterval: 30000
};

const departmentKeys = {
  all: ['departments'],
};
```

---

## 8. Notificatie Architectuur

### 8.1 Triggers

| Event | Type | Ontvanger |
|-------|------|-----------|
| Taak toegewezen aan user | TASK_ASSIGNED | Assignee |
| Taak toegewezen aan agent | AGENT_STARTED | Task creator |
| @mention in comment | MENTIONED | Genoemde gebruiker |
| Comment op jouw taak | COMMENT | Assignee + creator |
| Due date < 24 uur | DUE_SOON | Assignee |
| Agent klaar met taak | AGENT_COMPLETED | Task creator |
| Agent gefaald | AGENT_FAILED | Task creator |
| Taak status gewijzigd | STATUS_CHANGED | Assignee |

### 8.2 Delivery

1. **Primair**: TanStack Query pollt `/api/notifications/unread-count` elke 30 seconden
2. **Enhanced**: Socket.IO real-time push wanneer server-side is aangesloten
3. **Due date reminders**: Periodieke check voor taken met deadline < 24u

### 8.3 Utility

```typescript
// src/lib/notifications.ts
async function createNotification(params: {
  type: string;
  userId: string;    // ontvanger
  actorId?: string;  // wie triggerde
  taskId?: string;
  title: string;
  body?: string;
  link?: string;
})
```

---

## 9. Agent Taak Integratie

### 9.1 Executie Flow

```
1. Gebruiker wijst taak toe aan agent (of klikt "Run Agent")
2. POST /api/kanban/tasks/[id]/agent-execute
   → Maak AgentTaskExecution record (PENDING)
   → Stel prompt samen uit: taak titel + beschrijving + checklist
   → Status → IN_PROGRESS
   → Voer agent uit via bestaande orchestrator.ts
   → Stream response, update progress (0-100%)
   → Emit Socket.IO: AGENT_TASK_PROGRESS { taskId, progress, status }
3. Bij voltooiing:
   → Status → AWAITING_APPROVAL
   → Output opgeslagen
   → TaskComment aangemaakt met agent resultaat
   → TaskActivity gelogd: AGENT_COMPLETED
   → Notification naar task creator
4. Gebruiker reviewt in task detail panel:
   → Approve: execution → COMPLETED, taak verplaatst naar volgende kolom
   → Reject: execution → FAILED, optioneel opnieuw uitvoeren met feedback
```

### 9.2 Socket.IO Events (uitbreiden events.ts)

```typescript
AGENT_TASK_PROGRESS: 'agent:task:progress'    // { taskId, executionId, progress, status }
AGENT_TASK_COMPLETE: 'agent:task:complete'     // { taskId, executionId, status }
TASK_COMMENT_NEW: 'task:comment:new'           // { taskId, comment }
NOTIFICATION_NEW: 'notification:new'           // { userId, notification }
```

### 9.3 Agent Execution Panel (in task detail)
- Progress bar (0-100%)
- Status badge met kleur per status
- Output preview (markdown rendered)
- Approve/Reject knoppen
- Live updates via Socket.IO of polling fallback

---

## 10. Views

### 10.1 Board View (bestaand, verbeterd)
- Huidige DnD kanban, gerefactored naar `/projects/[projectId]/board`
- Enhanced task cards met task nummer, subtask count, agent badge

### 10.2 List View
- ShadCN Table component
- Kolommen: Task#, Titel, Status (kolom naam), Assignee, Priority, Due Date
- Sorteerbare headers
- Inline editing

### 10.3 Timeline View (Gantt)
- Horizontale bars per taak op datum-as
- X-as = datum range, taken geplot startDate → dueDate
- Kleur per priority
- Drag om datums aan te passen
- Scrollbaar

### 10.4 Calendar View
- Maand grid
- Taken als kleine kaartjes op due date
- Navigeer per maand
- Klik opent task detail

---

## 11. Implementatiefasen

> **Vereiste:** PRD-011 Laag 1-4 moet EERST afgerond zijn. Dit levert: AccessGrant model, knowledge-query.ts, agent-dispatch.ts, AgentTask model, task-tracker.ts.

### Fase 1: Foundation — Schema + Afdelingen + Projecten

**Code referenties:**
- OpenClaw `task-registry.types.ts:52-75` — TaskRecord patroon voor status lifecycle
- Open-WebUI `access_grants.py:21-41` — AccessGrant patroon (al gebouwd in PRD-011 Laag 1)

**Taken:**
- [ ] Update `schema.prisma`: Department, Project, ProjectMember + KanbanBoard.projectId
- [ ] `npx prisma db push && npx prisma generate`
- [ ] Update `seed.ts`: 12 afdelingen + sample projecten
- [ ] AccessGrants aanmaken voor elk nieuw project (via PRD-011 `setAccessGrants()`)
- [ ] API routes: `/api/departments` (GET, POST, PATCH)
- [ ] API routes: `/api/projects` (GET, POST, GET/[id], PATCH/[id], DELETE/[id])
- [ ] API routes: `/api/projects/[id]/members` (GET, POST, DELETE/[userId])
- [ ] `/projects` overzichtspagina met department grid
- [ ] Sidebar: collapsible department/project tree (ShadCN Collapsible)
- [ ] CreateProjectDialog met afdeling selectie, naam, prefix, leden
- [ ] Permissions: project CRUD alleen voor project owner/admin
- [ ] TypeScript build check
- [ ] Commit

**Deliverable**: Afdelingen en projecten navigeerbaar in sidebar, project CRUD werkend met access control.

### Fase 2: Enhanced Task Systeem

**Code referenties:**
- OpenClaw `task-executor.ts:21-102` — `createQueuedTaskRun()` patroon voor taak aanmaak met auto-nummering
- OpenViking `task_tracker.py` — TaskStatus enum (PENDING/RUNNING/COMPLETED/FAILED) + create/start/complete/fail methods

**Taken:**
- [ ] Schema: nieuwe KanbanTask velden (taskNumber, startDate, estimatedHours, parentTaskId, dependencies)
- [ ] Schema: ChecklistItem model
- [ ] Task nummering: `{project.prefix}-{project.taskCounter++}` in POST route (Prisma atomic increment)
- [ ] Subtaak support: parentTaskId self-relation + `subtasks` query
- [ ] Task detail panel: ShadCN Sheet met tabs (Details | Comments | Activity | Checklist)
- [ ] Enhanced task cards: task nummer, subtask count, checklist progress, agent badge
- [ ] Checklist CRUD routes: `/api/kanban/tasks/[id]/checklist` (GET, POST, PATCH/[itemId], DELETE/[itemId])
- [ ] Refactor `kanban/page.tsx` → `projects/[projectId]/board/page.tsx`
- [ ] `/kanban` redirect naar `/projects`
- [ ] TypeScript build check
- [ ] Commit

**Deliverable**: Taken met nummering, subtaken, checklists. Task detail slide-over.

### Fase 3: Comments + Activity

**Code referenties:**
- OpenViking `message/part.py` — TextPart + ContextPart + ToolPart message systeem
- OpenClaw `task-executor.ts:85-122` — completeTaskRunByRunId/failTaskRunByRunId voor activity logging

**Taken:**
- [ ] Schema: TaskComment model (content, taskId, authorId, agentId)
- [ ] Schema: TaskActivity model (action, field, oldValue, newValue, metadata)
- [ ] Comment routes: `/api/kanban/tasks/[id]/comments` (GET, POST, PATCH/[commentId], DELETE/[commentId])
- [ ] Activity logging: automatisch bij task PATCH (status changed, priority changed, assigned, moved)
- [ ] Activity route: `/api/kanban/tasks/[id]/activity` (GET, paginated)
- [ ] @mention parsing in comments: detecteer `@username`, maak notificatie (via PRD-011 Laag 7)
- [ ] UI: comment thread in task detail panel
- [ ] UI: activity feed timeline in task detail panel
- [ ] TypeScript build check
- [ ] Commit

**Deliverable**: Comments op taken, volledige activiteitenlog.

> **Notificaties** zijn al gebouwd in PRD-011 Laag 7. Triggers voor kanban events toevoegen aan bestaande `createNotification()` calls.

### Fase 4: Meerdere Views

**Taken:**
- [ ] View switcher component (Board | List | Timeline | Calendar tabs)
- [ ] Project layout met breadcrumb + view tabs: `/projects/[projectId]/board|list|timeline|calendar`
- [ ] List view: ShadCN Table (task#, titel, status, assignee, priority, due date), sorteerbaar
- [ ] Timeline view: horizontale bars per taak (startDate → dueDate), kleur per priority
- [ ] Calendar view: maand grid met taken op due date
- [ ] API routes: `/api/projects/[id]/timeline` (GET, taken met start/end dates)
- [ ] API routes: `/api/projects/[id]/calendar` (GET, taken per due date, maand filter)
- [ ] TypeScript build check
- [ ] Commit

**Deliverable**: 4 views (Board, List, Timeline, Calendar) per project.

### Fase 5: Agent Taak Integratie

**Code referenties:**
- OpenClaw `subagent-spawn.ts:70-124` — `SpawnSubagentParams` type voor agent delegatie
- OpenClaw `task-executor.ts:21-102` — Task creation met delivery context
- OpenViking `semantic_dag.py` — DAG executor met concurrency control + progress tracking
- Open-WebUI `tools/builtin.py:1989-2167` — `query_knowledge_files()` voor knowledge injectie

**Taken:**
- [ ] Koppel `AgentTask` (PRD-011) aan `KanbanTask` via `kanbanTaskId`
- [ ] "Run Agent" knop op task detail panel → start agent met taak beschrijving als prompt
- [ ] Agent krijgt knowledge context via `queryKnowledgeForAgent()` (PRD-011 Laag 2)
- [ ] Agent output als TaskComment + TaskActivity gelogd
- [ ] Status flow: QUEUED → RUNNING (progress 0-100%) → AWAITING_APPROVAL → COMPLETED/FAILED
- [ ] Approve/Reject knoppen in task detail panel
- [ ] Bij approve: kanban taak verplaatst naar volgende kolom
- [ ] Bij reject: optioneel opnieuw uitvoeren met feedback
- [ ] Notificatie bij completion/failure (via PRD-011 Laag 7)
- [ ] Agent execution panel in task detail: progress bar, status badge, output preview
- [ ] TypeScript build check
- [ ] Commit

**Deliverable**: End-to-end agent taak executie met live progress en goedkeuringsflow.

### Fase 6: Progress Tracking + Polish

**Taken:**
- [ ] Project progress API: `/api/projects/[id]/progress` (completed/total taken percentage)
- [ ] Progress rings op project cards (ShadCN Progress)
- [ ] Department-level voortgangsbalken (aggregatie over projecten)
- [ ] Subtask/checklist completion indicatoren op task cards
- [ ] Responsive audit: rem only, mobile support, bottom tab nav
- [ ] Loading states + error boundaries per component
- [ ] Seed data uitbreiden: sample projecten met taken, comments, checklists
- [ ] CLAUDE.md updaten met alle nieuwe routes, models, componenten
- [ ] Full build test: `npm run build`
- [ ] Commit

**Deliverable**: Visuele voortgangstracking, productie-klare polish.

<!-- Oude fasen 5-6 vervangen door bovenstaande versies met code referenties -->

---

## 12. Nieuwe ShadCN Components

```bash
npx shadcn@latest add table sheet collapsible tabs popover progress calendar command
```

---

## 13. Kritieke Bestanden

| Bestand | Actie |
|---------|-------|
| `app/prisma/schema.prisma` | 8 nieuwe models + 2 model aanpassingen |
| `app/prisma/seed.ts` | 12 afdelingen + sample projecten/taken |
| `app/src/components/layout/app-sidebar.tsx` | Flat nav → collapsible project tree |
| `app/src/app/kanban/page.tsx` | Decompose 718-regels → projects/[id]/board |
| `app/src/app/api/kanban/tasks/route.ts` | Uitbreiden: nummering, subtasks, activity |
| `app/src/lib/ws/events.ts` | Agent progress + notification events |
| `app/src/components/layout/app-header.tsx` | Notification bell integratie |
| `app/src/lib/stores/kanban-store.ts` | Uitbreiden met activeBoard |

---

## 14. Backward Compatibiliteit

- `/kanban` redirect naar `/projects`
- `KanbanBoard.projectId` is nullable — bestaand board blijft werken
- Alle bestaande API routes blijven functioneel (nieuwe velden zijn optioneel)
- Geen breaking changes voor bestaande data

---

## 15. Performance Overwegingen

- Sidebar project tree: `staleTime: 5 * 60 * 1000` (5 min cache)
- Timeline view: server-side date range filtering
- Calendar view: fetch per maand
- Task detail: prefetch on hover via TanStack Query
- Activity feed: cursor-based pagination
- Task nummering: Prisma atomic `increment` (race-condition safe)
