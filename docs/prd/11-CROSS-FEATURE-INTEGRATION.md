# PRD 11 — Cross-Feature Integration: Knowledge ↔ Agents ↔ Chat ↔ Kanban

## Status: Not Started

## Doel

Alle COCREATORS modules verbinden tot één integraal systeem. Momenteel zijn Chat, Agents, Knowledge Base, Kanban en Analytics losstaande eilanden. Dit PRD beschrijft hoe ze verbonden worden, welke code uit welke referentie-repo komt, en in welke volgorde het gebouwd moet worden.

---

## Broncode Referenties

| Repo | Pad | Wat we gebruiken |
|------|-----|-----------------|
| Open-WebUI | `open-webui-reference/backend/open_webui/` | Knowledge→Agent koppeling, RAG, access control, tool systeem |
| OpenClaw | `openclaw-reference/src/` | Agent dispatch vanuit chat, subagent spawning, task queue |
| OpenViking | `openviking-reference/openviking/` | Agent context DB, memory extractie, task tracking, 3-level context |
| Context-Hub | `context-hub-reference/cli/src/` | BM25 search, context annotatie, progressive disclosure |

---

## Architectuur Overzicht

```
┌─────────────────────────────────────────────────────────────┐
│                        COCREATORS                               │
│                                                              │
│  ┌──────────┐    ┌──────────────┐    ┌───────────────────┐  │
│  │   CHAT   │───▶│  ORCHESTRATOR │───▶│  SPECIALIST AGENTS │  │
│  │ (stream) │◀───│  (dispatch)   │◀───│  (knowledge-aware) │  │
│  └────┬─────┘    └──────┬───────┘    └────────┬──────────┘  │
│       │                 │                      │             │
│       │     ┌───────────▼──────────┐          │             │
│       └────▶│   KNOWLEDGE BASE     │◀─────────┘             │
│             │  (docs + vectors)    │                         │
│             └───────────┬──────────┘                         │
│                         │                                    │
│  ┌──────────┐    ┌──────▼──────┐    ┌──────────────────┐   │
│  │ DASHBOARD │◀───│  ANALYTICS  │◀───│  KANBAN/PROJECTS  │   │
│  │  (live)   │    │  (all data) │    │  (agent tasks)    │   │
│  └──────────┘    └─────────────┘    └──────────────────┘   │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              ACCESS CONTROL (per resource)             │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

---

## Bouwvolgorde (7 lagen)

De lagen bouwen op elkaar. Elke laag is onafhankelijk testbaar voordat de volgende begint.

---

## LAAG 1: Access Control Model

**Waarom eerst:** Elke feature hierna heeft permissions nodig. Bouw het fundament eerst.

**Bron:** Open-WebUI `backend/open_webui/models/access_grants.py` (regels 21-616)

### 1.1 Prisma Model: AccessGrant

```prisma
model AccessGrant {
  id            String   @id @default(cuid())
  resourceType  String   // "knowledge" | "agent" | "project" | "board"
  resourceId    String   // ID van de resource
  principalType String   // "user" | "role"
  principalId   String   // userId, of "ADMIN"/"USER" voor role-based
  permission    String   // "read" | "write" | "execute"
  createdAt     DateTime @default(now())

  @@unique([resourceType, resourceId, principalType, principalId, permission])
  @@index([resourceType, resourceId])
  @@index([principalType, principalId])
}
```

**Open-WebUI referentie:**
- Schema: `access_grants.py` regels 21-41
- `has_access()`: regels 502-560 — check of user toegang heeft tot resource
- `get_accessible_resource_ids()`: regels 561-616 — bulk query voor toegankelijke resources

### 1.2 Access Control Library

**Maak:** `src/lib/access-control.ts`

```typescript
// Gebaseerd op Open-WebUI access_grants.py regels 502-616
export async function hasAccess(
  userId: string,
  userRole: string,
  resourceType: string,
  resourceId: string,
  permission: 'read' | 'write' | 'execute'
): Promise<boolean>

export async function getAccessibleResourceIds(
  userId: string,
  userRole: string,
  resourceType: string,
  permission: 'read' | 'write' | 'execute'
): Promise<string[]>

export async function setAccessGrants(
  resourceType: string,
  resourceId: string,
  grants: Array<{ principalType: string; principalId: string; permission: string }>
): Promise<void>
```

### 1.3 Taken

- [ ] Prisma model `AccessGrant` toevoegen aan schema
- [ ] `npx prisma db push && npx prisma generate`
- [ ] `src/lib/access-control.ts` aanmaken met `hasAccess()`, `getAccessibleResourceIds()`, `setAccessGrants()`
- [ ] Bestaande `canAccessKnowledge` boolean migreren naar AccessGrant records
- [ ] `/api/knowledge/files` route beveiligen met `hasAccess()`
- [ ] `/api/kanban/tasks` route beveiligen met `hasAccess()`
- [ ] `/api/agents/[id]/execute` route beveiligen met `hasAccess()`
- [ ] `/api/analytics` route beveiligen (admin-only)
- [ ] TypeScript build check
- [ ] Commit

---

## LAAG 2: Smart Document Tagging + Knowledge → Agent Koppeling

**Waarom nu:** Documenten moeten vóór opslag getagd en gecategoriseerd worden zodat agents ze via SQL kunnen ophalen — geen vector DB nodig.

**Bronnen:**
- Context-Hub `cli/src/lib/frontmatter.js` — YAML frontmatter parsing bovenaan documenten
- Context-Hub `cli/src/lib/bm25.js` — field-weighted token search (tags=2x, name=3x)
- OpenViking `openviking/core/context.py` — 3-level context (L0 abstract, L1 overview, L2 detail)
- OpenViking `openviking/session/memory_extractor.py` — automatische categorisatie in 8 categorieën
- Open-WebUI `tools/builtin.py:1989-2167` — `query_knowledge_files()` patroon

### 2.1 KnowledgeFile Model Uitbreiding

Voeg kolommen toe voor pre-computed metadata zodat SQL queries snel zijn.

```prisma
model KnowledgeFile {
  // ... bestaande velden ...

  // NIEUW: Pre-computed metadata voor snelle SQL retrieval
  abstract    String?   // L0: Eén-zin samenvatting (OpenViking patroon)
  keywords    String    @default("") // Comma-separated keywords, geëxtraheerd uit content
  category    String    @default("other") // about|services|blog|contact|faq|legal|pricing|portfolio|other
  language    String    @default("nl") // nl|en|de
  wordCount   Int       @default(0) // Voor relevantie scoring
}
```

**OpenViking referentie:** `context.py` — `abstract` veld (L0 level), `category` veld
**Context-Hub referentie:** `frontmatter.js` — tags array, BM25 search op tags/name/description

### 2.2 Document Pre-Processing Pipeline

**Maak:** `src/lib/knowledge-processor.ts`

Elk document wordt vóór opslag geanalyseerd. Geen LLM nodig — pure text analyse.

```typescript
// Geïnspireerd door:
// - Context-Hub frontmatter.js: parse YAML frontmatter
// - Context-Hub bm25.js: tokenize + field extraction
// - OpenViking memory_extractor.py: categorisatie
// - COCREATORS categorizer.ts (bestaand): URL-based categorisatie

export interface DocumentMetadata {
  abstract: string;     // Eerste zin of heading van het document
  keywords: string;     // Top-10 keywords, comma-separated
  category: string;     // Automatisch bepaald uit content + path
  language: string;     // Taaldetectie
  wordCount: number;
}

/**
 * Analyseer document content en genereer metadata vóór opslag.
 * Geen vector DB, geen LLM — pure text analyse + heuristiek.
 */
export function processDocument(
  name: string,
  content: string,
  path: string,
  existingTags?: string
): DocumentMetadata {
  return {
    abstract: extractAbstract(content),     // Eerste heading + eerste paragraaf
    keywords: extractKeywords(content),      // TF-based keyword extraction
    category: categorizeDocument(name, path, content), // Hergebruik bestaande categorizer.ts patronen
    language: detectLanguage(content),       // NL/EN op basis van stopwords
    wordCount: content.split(/\s+/).length,
  };
}

/** L0 Abstract: eerste heading + eerste paragraaf (OpenViking patroon) */
function extractAbstract(content: string): string {
  // Zoek eerste # heading
  // Pak de eerste paragraaf erna
  // Max 200 karakters
}

/** Keywords: top-10 woorden op basis van TF, exclusief stopwords */
function extractKeywords(content: string): string {
  // Tokenize (Context-Hub bm25.js tokenize() patroon)
  // Filter stopwords (NL + EN)
  // Tel frequency per token
  // Return top-10 als comma-separated string
}

/** Categorie: hergebruik bestaande URL+keyword patronen uit categorizer.ts */
function categorizeDocument(name: string, path: string, content: string): string {
  // Bestaande logica uit src/lib/crawl/categorizer.ts
  // URL patterns: /diensten → services, /blog → blog, etc.
}
```

### 2.3 Integratie in Bestaande Knowledge Routes

**Wijzig:** `src/app/api/knowledge/files/route.ts` (POST) en `src/app/api/knowledge/documents/route.ts` (PUT)

Bij elke document create/update → `processDocument()` aanroepen → metadata kolommen vullen.

```typescript
// Bij POST /api/knowledge/files (nieuw document):
const meta = processDocument(name, content, path, tags);
await prisma.knowledgeFile.create({
  data: {
    name, content, path, type, tags,
    abstract: meta.abstract,
    keywords: meta.keywords,
    category: meta.category,
    language: meta.language,
    wordCount: meta.wordCount,
  },
});

// Bij PUT /api/knowledge/documents (update):
const meta = processDocument(name, newContent, file.path, tags);
await prisma.knowledgeFile.update({
  where: { id },
  data: {
    content: newContent,
    abstract: meta.abstract,
    keywords: meta.keywords,
    category: meta.category,
    wordCount: meta.wordCount,
  },
});
```

**Onboarding crawler:** `src/app/api/admin/crawl/create-knowledge/route.ts` moet ook `processDocument()` aanroepen bij het aanmaken van gescrapete documenten.

### 2.4 Knowledge Query voor Agents (SQLite-first)

**Maak:** `src/lib/knowledge-query.ts`

```typescript
/**
 * Zoek relevante documenten voor een agent query.
 * Pure SQL — geen vector DB nodig.
 *
 * Zoekstrategie (geïnspireerd door Context-Hub BM25 field weights):
 * 1. Exact match op keywords (gewicht 4x)
 * 2. Match op tags (gewicht 3x)
 * 3. Match op name (gewicht 2x)
 * 4. Match op abstract (gewicht 1x)
 * 5. Fallback: LIKE op content
 */
export async function queryKnowledgeForAgent(
  agentId: string,
  query: string,
  options?: { limit?: number; userId?: string }
): Promise<Array<{
  content: string;
  source: string;
  fileId: string;
  abstract: string;
  category: string;
  relevance: number;
}>> {
  const agent = await prisma.agent.findUnique({ where: { id: agentId } });
  const meta = agent?.metadata ? JSON.parse(agent.metadata) : {};
  const knowledgeIds: string[] = meta.knowledgeIds || [];

  // Tokenize de query (Context-Hub patroon)
  const queryTokens = query.toLowerCase()
    .split(/[\s,.\-\/]+/)
    .filter(t => t.length > 2);

  // Query met scoring op meerdere velden
  const files = await prisma.knowledgeFile.findMany({
    where: {
      type: 'FILE',
      ...(knowledgeIds.length > 0 ? { id: { in: knowledgeIds } } : {}),
    },
    select: {
      id: true, name: true, content: true, tags: true,
      abstract: true, keywords: true, category: true, wordCount: true,
    },
  });

  // Score elk document (Context-Hub field weights)
  const scored = files.map(file => {
    let score = 0;
    const lowerQuery = query.toLowerCase();

    // Keywords match (4x) — meest specifiek
    if (file.keywords) {
      const kw = file.keywords.toLowerCase();
      for (const token of queryTokens) {
        if (kw.includes(token)) score += 4;
      }
    }
    // Tags match (3x)
    if (file.tags) {
      const tags = file.tags.toLowerCase();
      for (const token of queryTokens) {
        if (tags.includes(token)) score += 3;
      }
    }
    // Name match (2x)
    if (file.name.toLowerCase().includes(lowerQuery)) score += 2;
    // Abstract match (1x)
    if (file.abstract?.toLowerCase().includes(lowerQuery)) score += 1;
    // Content fallback (0.5x)
    if (score === 0 && file.content?.toLowerCase().includes(lowerQuery)) score += 0.5;

    return { ...file, score };
  });

  return scored
    .filter(f => f.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, options?.limit || 5)
    .map(f => ({
      content: f.content || '',
      source: f.name,
      fileId: f.id,
      abstract: f.abstract || '',
      category: f.category || 'other',
      relevance: f.score,
    }));
}
```

### 2.5 Agent Model: Knowledge Koppeling

Gebruik bestaand `Agent.metadata` JSON veld (geen schema wijziging nodig):

```typescript
// Agent.metadata JSON format:
{
  "knowledgeIds": ["file-id-1", "file-id-2"],  // Specifieke docs
  "knowledgeCategories": ["services", "faq"],   // Of hele categorieën
  "knowledgeMode": "auto" | "manual"            // auto = alle docs, manual = alleen geselecteerde
}
```

**Open-WebUI referentie:** `ModelEditor.svelte` regel 92 — `meta.knowledge` array

### 2.6 Knowledge Injectie in Agent Execution

**Wijzig:** `src/app/api/agents/[id]/execute/route.ts`

```typescript
// VOOR de streamText() call:
const agentMeta = agent.metadata ? JSON.parse(agent.metadata) : {};
const knowledgeIds: string[] = agentMeta.knowledgeIds || [];

let knowledgeContext = '';
if (knowledgeIds.length > 0 || agentMeta.knowledgeMode === 'auto') {
  const results = await queryKnowledgeForAgent(agent.id, prompt, {
    limit: 5,
    userId: session.user.id,
  });
  if (results.length > 0) {
    // Injecteer abstract + content (OpenViking L0+L2 patroon)
    knowledgeContext = results
      .map(r => `--- ${r.source} [${r.category}] ---\n${r.abstract}\n\n${r.content}\n--- End ---`)
      .join('\n\n');
  }
}

const systemPrompt = knowledgeContext
  ? `${agent.systemPrompt}\n\n## Bedrijfskennis\n${knowledgeContext}`
  : agent.systemPrompt;
```

### 2.7 Agent Knowledge Config UI

**Wijzig:** `src/app/agents/page.tsx` — agent create/edit dialog

Voeg een knowledge selector toe: multi-select van KnowledgeFile records + optie om hele categorieën te selecteren.

**Open-WebUI referentie:** `src/lib/components/workspace/Models/Knowledge.svelte` regels 1-232

### 2.8 Taken

- [ ] KnowledgeFile model uitbreiden: `abstract`, `keywords`, `category`, `language`, `wordCount` kolommen
- [ ] `npx prisma db push && npx prisma generate`
- [ ] `src/lib/knowledge-processor.ts` aanmaken: `processDocument()` met extractAbstract, extractKeywords, categorizeDocument
- [ ] Knowledge files POST route: `processDocument()` aanroepen bij create
- [ ] Knowledge documents PUT route: `processDocument()` aanroepen bij update
- [ ] Onboarding crawl route: `processDocument()` aanroepen bij gescrapete docs
- [ ] Backfill: script om bestaande documenten te re-processen (abstract + keywords genereren)
- [ ] `src/lib/knowledge-query.ts` aanmaken: `queryKnowledgeForAgent()` met field-weighted scoring
- [ ] Agent execute route updaten: knowledge injectie in system prompt
- [ ] Agent page updaten: knowledge selector in create/edit dialog (files + categorieën)
- [ ] Access control: check `hasAccess()` bij knowledge query
- [ ] Test: maak agent met knowledge → execute → verificeer dat bedrijfskennis in antwoord zit
- [ ] TypeScript build check
- [ ] Commit
- [ ] `queryKnowledgeForAgent()` implementeren met full-text search
- [ ] Agent execute route updaten: knowledge injectie in system prompt
- [ ] Agent page updaten: knowledge selector in create/edit dialog
- [ ] API route `PATCH /api/agents/[id]` updaten: `knowledgeIds` in metadata opslaan
- [ ] Access control: check `hasAccess()` bij knowledge query
- [ ] Test: maak agent met knowledge → execute → verificeer dat bedrijfskennis in antwoord zit
- [ ] Commit

---

## LAAG 3: Agent Dispatch vanuit Chat

**Waarom nu:** De orchestrator moet vanuit de chat conversation taken kunnen delegeren.

**Bron:** OpenClaw `src/routing/resolve-route.ts` + `src/agents/agent-command.ts` + `src/agents/subagent-spawn.ts`

### 3.1 Chat → Agent Routing

Wanneer een user in de chat typt, moet het systeem herkennen of de vraag naar een specialist agent moet.

**OpenClaw patroon:** `resolve-route.ts` regels 1-101 — matcht inbound messages tegen agent bindings.

**COCREATORS implementatie:** Eenvoudiger dan OpenClaw (geen multi-channel routing nodig).

**Maak:** `src/lib/agent-dispatch.ts`

```typescript
// Gebaseerd op OpenClaw resolve-route.ts + agent-command.ts
export interface AgentDispatchResult {
  shouldDispatch: boolean;
  agentId?: string;
  agentName?: string;
  reason?: string;
}

// Stap 1: Check of de orchestrator agent een specialist moet inschakelen
// Dit wordt aangeroepen NA de orchestrator's response
export async function checkForAgentDispatch(
  orchestratorResponse: string,
  userId: string
): Promise<AgentDispatchResult>

// Stap 2: Execute de specialist agent met context uit de chat
export async function executeAgentFromChat(
  agentId: string,
  chatSessionId: string,
  userMessage: string,
  userId: string
): Promise<ReadableStream>
```

### 3.2 Orchestrator System Prompt Update

De orchestrator moet weten welke specialist agents beschikbaar zijn.

```typescript
// Bij chat stream: als model een orchestrator agent is,
// voeg beschikbare agents toe aan system prompt
const availableAgents = await prisma.agent.findMany({
  where: { userId, parentId: orchestratorId },
  select: { id: true, name: true, description: true, model: true },
});

const agentList = availableAgents
  .map(a => `- **${a.name}**: ${a.description}`)
  .join('\n');

const orchestratorContext = `
## Beschikbare Specialist Agents
Je kunt taken delegeren door in je antwoord aan te geven welke agent het moet uitvoeren.
Gebruik het format: [DELEGATE:agent-id] gevolgd door de instructie.

${agentList}
`;
```

### 3.3 Chat Stream: Agent Delegatie Detectie

**Wijzig:** `src/app/api/chat/[id]/stream/route.ts`

Na het ontvangen van de orchestrator response, check voor `[DELEGATE:agent-id]` patterns.

**OpenClaw referentie:** `src/agents/agent-command.ts` regels 155-327 — prepareAgentCommandExecution → agentCommandInternal → deliverAgentCommandResult

### 3.4 Taken

- [ ] `src/lib/agent-dispatch.ts` aanmaken
- [ ] Orchestrator system prompt updaten met beschikbare agents lijst
- [ ] Chat stream route updaten: detecteer `[DELEGATE:agent-id]` in orchestrator response
- [ ] Bij delegatie: start specialist agent met chat context + knowledge
- [ ] Specialist agent resultaat terug als assistant message in chat
- [ ] Agent status updates via bestaand Agent.status veld
- [ ] Test: typ vraag in chat → orchestrator delegeert → specialist antwoordt → resultaat in chat
- [ ] Commit

---

## LAAG 4: Task Queue & Status Tracking

**Waarom nu:** Agents die taken uitvoeren moeten trackbaar zijn. Dit is de basis voor Kanban-agent integratie.

**Bron:** OpenClaw `src/tasks/task-registry.types.ts` + OpenViking `openviking/service/task_tracker.py`

### 4.1 Prisma Model: AgentTask

```prisma
model AgentTask {
  id              String    @id @default(cuid())
  task            String    // Beschrijving van de taak
  label           String?   // Korte label
  status          String    @default("QUEUED") // QUEUED | RUNNING | SUCCEEDED | FAILED | CANCELLED
  agentId         String
  agent           Agent     @relation(fields: [agentId], references: [id])
  requesterId     String    // User die de taak triggerde
  requester       User      @relation("TaskRequester", fields: [requesterId], references: [id])
  chatSessionId   String?   // Optioneel: vanuit welke chat
  kanbanTaskId    String?   // Optioneel: gekoppeld aan kanban taak
  input           String?   // Prompt naar agent (JSON)
  output          String?   // Agent resultaat
  error           String?   // Foutmelding
  progress        Int       @default(0) // 0-100
  startedAt       DateTime?
  completedAt     DateTime?
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
}
```

**OpenClaw referentie:** `task-registry.types.ts` regels 52-75 — `TaskRecord` type
**OpenViking referentie:** `task_tracker.py` — `TaskRecord` dataclass met create/start/complete/fail

### 4.2 Task Tracker Library

**Maak:** `src/lib/task-tracker.ts`

```typescript
// Gecombineerd uit OpenClaw task-registry.ts + OpenViking task_tracker.py
export async function createTask(params: {
  task: string;
  agentId: string;
  requesterId: string;
  chatSessionId?: string;
  kanbanTaskId?: string;
  label?: string;
}): Promise<string> // returns taskId

export async function startTask(taskId: string): Promise<void>
export async function updateProgress(taskId: string, progress: number, summary?: string): Promise<void>
export async function completeTask(taskId: string, output: string): Promise<void>
export async function failTask(taskId: string, error: string): Promise<void>
export async function cancelTask(taskId: string): Promise<void>

export async function getTask(taskId: string): Promise<AgentTask | null>
export async function listTasks(filters: {
  agentId?: string;
  requesterId?: string;
  status?: string;
  kanbanTaskId?: string;
}): Promise<AgentTask[]>
```

### 4.3 API Routes

| Route | Method | Doel |
|-------|--------|------|
| `/api/tasks` | GET | Lijst taken (filters: agentId, status, kanbanTaskId) |
| `/api/tasks/[id]` | GET | Taak detail met output |
| `/api/tasks/[id]` | PATCH | Update status (cancel) |

### 4.4 Taken

- [ ] Prisma model `AgentTask` + relaties toevoegen
- [ ] `npx prisma db push && npx prisma generate`
- [ ] `src/lib/task-tracker.ts` aanmaken
- [ ] API routes `/api/tasks` aanmaken (GET, GET/[id], PATCH/[id])
- [ ] Agent execute route updaten: maak `AgentTask` record aan bij elke uitvoering
- [ ] Agent dispatch (Laag 3) koppelen aan task tracker
- [ ] Test: agent uitvoeren → task record aangemaakt → status tracked → output opgeslagen
- [ ] Commit

---

## LAAG 5: Dashboard Live Data

**Waarom nu:** Het dashboard toont mock data terwijl alle backend APIs al bestaan. Quick win.

### 5.1 Dashboard Data Aggregatie

**Wijzig:** `src/components/dashboard/dashboard-content.tsx`

Vervang hardcoded mock data door echte API calls.

```typescript
// Fetch real data:
const [analytics, agents, tasks, recentDocs] = await Promise.all([
  fetch('/api/analytics').then(r => r.json()),
  fetch('/api/agents').then(r => r.json()),
  fetch('/api/tasks?status=RUNNING').then(r => r.json()),
  fetch('/api/knowledge/files?limit=5&sort=updatedAt').then(r => r.json()),
]);
```

### 5.2 Dashboard Widgets

| Widget | Data bron | Wat het toont |
|--------|-----------|---------------|
| Token verbruik | `/api/analytics` | Maandelijks totaal, trend grafiek |
| Actieve agents | `/api/agents` | Status per agent (idle/running/error) |
| Running tasks | `/api/tasks?status=RUNNING` | Live agent taken met progress |
| Recente docs | `/api/knowledge/files` | Laatst gewijzigde documenten |
| Chat sessies | `/api/chat` | Aantal sessies vandaag |
| Kosten | `/api/analytics` | Cost breakdown per model |

### 5.3 Taken

- [ ] Dashboard component refactoren: mock data → echte API calls
- [ ] TanStack Query hooks voor elke widget
- [ ] Loading states + error boundaries per widget
- [ ] Auto-refresh: analytics elke 60s, agents elke 30s, tasks elke 10s
- [ ] Test: dashboard toont echte data
- [ ] Commit

---

## LAAG 6: Analytics Uitbreiding

**Waarom nu:** Analytics trackt alleen chat/agent tokens. Moet ook knowledge, tasks en kanban tracken.

### 6.1 Analytics Events Toevoegen

| Event | Trigger | Data |
|-------|---------|------|
| `KNOWLEDGE_VIEW` | Document geopend | fileId, userId, source |
| `KNOWLEDGE_SEARCH` | @mention of search | query, resultCount, userId |
| `TASK_CREATED` | Agent taak aangemaakt | taskId, agentId, userId |
| `TASK_COMPLETED` | Agent taak afgerond | taskId, agentId, duration, tokens |
| `KANBAN_TASK_MOVED` | Taak verplaatst | taskId, fromColumn, toColumn |

### 6.2 Analytics API Uitbreiden

**Wijzig:** `src/app/api/analytics/route.ts`

Voeg aggregaties toe voor:
- Knowledge usage (views per doc, searches per dag)
- Task completion rate (succeeded/failed/cancelled)
- Kanban velocity (tasks completed per week)

### 6.3 Taken

- [ ] Analytics event tracking toevoegen aan knowledge routes
- [ ] Analytics event tracking toevoegen aan task tracker
- [ ] Analytics API uitbreiden met knowledge + task + kanban metrics
- [ ] Dashboard widgets updaten met nieuwe metrics
- [ ] Commit

---

## LAAG 7: Notificatie Systeem

**Waarom nu:** Users moeten weten wanneer agent taken klaar zijn, deadlines naderen, etc.

**Bron:** OpenViking observer pattern + Open-WebUI notificatie systeem

### 7.1 Prisma Model: Notification

```prisma
model Notification {
  id        String   @id @default(cuid())
  type      String   // TASK_COMPLETED | TASK_FAILED | MENTION | DUE_SOON | AGENT_UPDATE
  title     String
  body      String?
  link      String?  // Relatieve URL, bijv. "/chat/session-id"
  read      Boolean  @default(false)
  userId    String   // Ontvanger
  user      User     @relation(fields: [userId], references: [id])
  actorId   String?  // Wie/wat triggerde
  metadata  String?  // JSON
  createdAt DateTime @default(now())
}
```

### 7.2 Notification Service

**Maak:** `src/lib/notifications.ts`

```typescript
export async function createNotification(params: {
  type: string;
  userId: string;
  title: string;
  body?: string;
  link?: string;
  actorId?: string;
  metadata?: Record<string, unknown>;
}): Promise<void>
```

### 7.3 Notification Triggers

| Event | Notification type | Ontvanger |
|-------|-------------------|-----------|
| Agent taak klaar | TASK_COMPLETED | Requester |
| Agent taak gefaald | TASK_FAILED | Requester |
| @mention in comment | MENTION | Genoemde user |
| Kanban taak toegewezen | TASK_ASSIGNED | Assignee |
| Deadline < 24u | DUE_SOON | Assignee |

### 7.4 API Routes

| Route | Method | Doel |
|-------|--------|------|
| `/api/notifications` | GET | Lijst notificaties (paginated) |
| `/api/notifications/unread-count` | GET | Aantal ongelezen |
| `/api/notifications/[id]` | PATCH | Markeer als gelezen |
| `/api/notifications/mark-all-read` | POST | Alles gelezen |

### 7.5 UI: Notification Bell

**Wijzig:** `src/components/layout/app-header.tsx`

Voeg notification bell toe met unread count badge + dropdown.

**Polling:** TanStack Query, `/api/notifications/unread-count` elke 30 seconden.

### 7.6 Taken

- [ ] Prisma model `Notification` + User relatie toevoegen
- [ ] `npx prisma db push && npx prisma generate`
- [ ] `src/lib/notifications.ts` aanmaken
- [ ] API routes voor notifications aanmaken
- [ ] Notification triggers toevoegen aan: task tracker, kanban task updates, chat mentions
- [ ] Notification bell component in header
- [ ] Notification dropdown met ongelezen items
- [ ] "Alles gelezen" functionaliteit
- [ ] Polling via TanStack Query (30s interval)
- [ ] Test: agent taak afronden → notificatie verschijnt → klik → link werkt
- [ ] Commit

---

## Samenvatting: Bouwvolgorde

| Laag | Wat | Dependencies | Geschatte omvang |
|------|-----|-------------|------------------|
| 1 | Access Control | Geen | 1 model, 1 library, routes beveiligen |
| 2 | Knowledge → Agents | Laag 1 | 1 library, agent execute wijziging, agent UI |
| 3 | Chat → Agent Dispatch | Laag 2 | 1 library, chat stream wijziging |
| 4 | Task Queue | Laag 3 | 1 model, 1 library, 3 routes |
| 5 | Dashboard Live | Laag 4 | Dashboard component rewrite |
| 6 | Analytics Uitbreiding | Laag 4 | Route wijzigingen, tracking events |
| 7 | Notificaties | Laag 4 | 1 model, 1 library, 4 routes, UI component |

**Na Laag 7:** De Kanban upgrade (PRD-010) kan beginnen. Alle fundamenten zijn dan gelegd.
