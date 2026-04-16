# BACK-END PRD — COCREATORS AI Native Workspace

## 1. Overview
The COCREATORS backend is built on Next.js API Routes (App Router) with a Socket.IO server for real-time communication. It serves as the orchestration layer between the frontend, AI providers (via OpenRouter), and persistent storage.

## 2. Tech Stack
| Layer | Technology |
|-------|-----------|
| Runtime | Node.js 20 LTS |
| Framework | Next.js 15 API Routes (App Router) |
| ORM | Prisma |
| Database | PostgreSQL 16 |
| Cache | Redis 7 |
| WebSockets | Socket.IO |
| AI Gateway | OpenRouter API |
| AI SDK | Vercel AI SDK (server) |
| Auth | NextAuth.js v5 |
| Validation | Zod |
| Queue | BullMQ (Redis-backed) |
| Scraping | Cheerio + Puppeteer |
| File Storage | Local volume (Docker) / S3-compatible |
| Search | PostgreSQL full-text + pg_trgm |

## 3. API Architecture

### 3.1 Route Structure
```
/api
├── /auth          — NextAuth endpoints
├── /chat
│   ├── /route.ts          — Create chat session
│   ├── /[id]/route.ts     — Get/update/delete session
│   └── /[id]/stream/route.ts — SSE streaming endpoint
├── /agents
│   ├── /route.ts          — CRUD agents
│   ├── /[id]/route.ts     — Single agent ops
│   ├── /[id]/execute/route.ts — Trigger agent
│   └── /orchestrator/route.ts — Orchestrator commands
├── /kanban
│   ├── /boards/route.ts   — Board CRUD
│   ├── /columns/route.ts  — Column CRUD
│   └── /tasks/route.ts    — Task CRUD + reorder
├── /knowledge
│   ├── /files/route.ts    — File tree operations
│   ├── /documents/route.ts — Document CRUD
│   └── /search/route.ts   — Full-text search
├── /analytics
│   └── /route.ts          — Usage metrics
├── /admin
│   ├── /scrape/route.ts   — Website scraping
│   ├── /branding/route.ts — Brand config
│   └── /deploy/route.ts   — Deployment ops
├── /settings
│   └── /route.ts          — App settings
└── /ws
    └── /route.ts          — WebSocket upgrade
```

### 3.2 API Conventions
- RESTful endpoints with JSON request/response
- Zod validation on all inputs
- Consistent error format: `{ error: string, code: string, details?: any }`
- Rate limiting via Redis (100 req/min default)
- API versioning via headers (future-proof)

## 4. Database Schema (Prisma)

### 4.1 Core Models
```prisma
model User {
  id        String   @id @default(cuid())
  email     String   @unique
  name      String?
  avatar    String?
  role      Role     @default(USER)
  sessions  ChatSession[]
  tasks     KanbanTask[]
  agents    Agent[]
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model ChatSession {
  id        String    @id @default(cuid())
  title     String
  userId    String
  user      User      @relation(fields: [userId], references: [id])
  messages  Message[]
  model     String    @default("openai/gpt-4o")
  metadata  Json?
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
}

model Message {
  id        String      @id @default(cuid())
  sessionId String
  session   ChatSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  role      MessageRole
  content   String
  tokens    Int?
  model     String?
  metadata  Json?
  createdAt DateTime    @default(now())
}

model Agent {
  id          String      @id @default(cuid())
  name        String
  description String?
  systemPrompt String
  model       String      @default("openai/gpt-4o")
  tools       Json?
  parentId    String?
  parent      Agent?      @relation("AgentHierarchy", fields: [parentId], references: [id])
  children    Agent[]     @relation("AgentHierarchy")
  status      AgentStatus @default(IDLE)
  userId      String
  user        User        @relation(fields: [userId], references: [id])
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt
}

model KanbanBoard {
  id        String         @id @default(cuid())
  name      String
  columns   KanbanColumn[]
  createdAt DateTime       @default(now())
  updatedAt DateTime       @updatedAt
}

model KanbanColumn {
  id        String       @id @default(cuid())
  name      String
  order     Int
  boardId   String
  board     KanbanBoard  @relation(fields: [boardId], references: [id], onDelete: Cascade)
  tasks     KanbanTask[]
}

model KanbanTask {
  id          String       @id @default(cuid())
  title       String
  description String?
  order       Int
  priority    Priority     @default(MEDIUM)
  labels      String[]
  columnId    String
  column      KanbanColumn @relation(fields: [columnId], references: [id], onDelete: Cascade)
  assigneeId  String?
  assignee    User?        @relation(fields: [assigneeId], references: [id])
  agentId     String?
  dueDate     DateTime?
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
}

model KnowledgeFile {
  id        String          @id @default(cuid())
  name      String
  path      String
  type      FileType
  parentId  String?
  parent    KnowledgeFile?  @relation("FileTree", fields: [parentId], references: [id])
  children  KnowledgeFile[] @relation("FileTree")
  content   String?
  metadata  Json?
  createdAt DateTime        @default(now())
  updatedAt DateTime        @updatedAt
}

model BrandConfig {
  id            String   @id @default(cuid())
  companyName   String
  logo          String?
  primaryColor  String   @default("#0066FF")
  secondaryColor String  @default("#1A1A2E")
  favicon       String?
  toneOfVoice   String?
  scrapedData   Json?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
}

model UsageLog {
  id        String   @id @default(cuid())
  userId    String
  model     String
  tokens    Int
  cost      Float
  endpoint  String
  agentId   String?
  createdAt DateTime @default(now())
}

enum Role { USER ADMIN }
enum MessageRole { USER ASSISTANT SYSTEM TOOL }
enum AgentStatus { IDLE RUNNING ERROR }
enum Priority { LOW MEDIUM HIGH URGENT }
enum FileType { FOLDER FILE }
```

## 5. AI Integration

### 5.1 OpenRouter Gateway
- All LLM calls routed through OpenRouter API
- Model selection per chat session and per agent
- Token counting and cost tracking per request
- Automatic retry with exponential backoff

### 5.2 Streaming Architecture
```
Client → API Route → Vercel AI SDK → OpenRouter → Stream back
         (SSE)       (streamText)    (model API)   (token-by-token)
```

### 5.3 Agent Orchestration
- Orchestrator agent receives user intent
- Decomposes into subtasks for specialist agents
- Each agent has: system prompt, model, tools, context
- Results aggregated and returned to user
- All activity broadcast via WebSocket

## 6. Background Jobs (BullMQ)
| Queue | Purpose |
|-------|---------|
| `scraping` | Website scraping and content extraction |
| `embedding` | Document embedding for knowledge base |
| `analytics` | Usage aggregation and reporting |
| `agent-tasks` | Long-running agent operations |

## 7. WebSocket Events
| Event | Direction | Payload |
|-------|-----------|---------|
| `agent:status` | Server→Client | `{ agentId, status, message }` |
| `agent:output` | Server→Client | `{ agentId, chunk, type }` |
| `chat:stream` | Server→Client | `{ sessionId, chunk }` |
| `task:update` | Server→Client | `{ taskId, column, data }` |
| `task:move` | Client→Server | `{ taskId, fromCol, toCol, order }` |
| `session:join` | Client→Server | `{ sessionId }` |

## 8. Security
- Input sanitization on all endpoints (Zod)
- SQL injection prevention (Prisma parameterized queries)
- XSS prevention (React default escaping + CSP headers)
- CORS configuration per environment
- Rate limiting per user/IP
- Helmet.js security headers
