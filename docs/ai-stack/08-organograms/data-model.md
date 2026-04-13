# Data Model — AI Stack Tabellen

De Prisma tabellen die relevant zijn voor de AI stack, met relaties en key fields.

## Overzicht

```
┌─────────────────┐          ┌─────────────────┐          ┌─────────────────┐
│  User            │          │  Agent            │          │  KnowledgeFile  │
│                  │          │                    │          │                  │
│  id              │          │  id               │          │  id             │
│  email           │          │  name             │          │  path           │
│  role            │◄─────────┤  userId           │          │  content        │
│  aiEnabled       │          │  model            │          │  mimeType       │
│  aiModelAllowlist│          │  systemPrompt     │          │  category       │
│  aiBudgetOverride│          │  tools (JSON)     │          │  keywords       │
└────┬─────────────┘          │  status           │          │  ...            │
     │                        └────┬──────────────┘          └─────────────────┘
     │                             │
     │ owns                        │ has
     │                             ▼
     │                        ┌─────────────────┐
     │                        │  AgentTask       │
     │                        │                   │
     │                        │  id              │
     │                        │  agentId         │
     │                        │  task            │
     │                        │  status          │
     │                        │  projectId       │
     │                        │  input           │
     │                        │  output          │
     │                        │  startedAt       │
     │                        │  completedAt     │
     │                        └─────────────────┘
     │
     │
     ├───────► ┌─────────────────────────┐
     │         │  ProviderConnection      │
     │         │                           │
     │         │  id                       │
     │         │  userId                   │
     │         │  provider                 │
     │         │  authType                 │
     │         │  accessToken (encrypted)  │
     │         │  refreshToken (encrypted) │
     │         │  expiresAt                │
     │         │  profileId                │
     │         │  priority                 │
     │         │  isActive                 │
     │         │  lastUsed                 │
     │         │  lastError                │
     │         │  cooldownUntil            │
     │         │  errorCount               │
     │         │  email                    │
     │         │  scopes                   │
     │         │  metadata (JSON)          │
     │         └─────────────────────────┘
     │
     │
     ├───────► ┌─────────────────────────┐
     │         │  ChatSession              │
     │         │                           │
     │         │  id                       │
     │         │  title                    │
     │         │  userId                   │
     │         │  model  = "openai/gpt-4o" │
     │         │  pinned                   │
     │         │  archived                 │
     │         └────────┬────────────────┘
     │                  │
     │                  │ has
     │                  ▼
     │         ┌─────────────────────────┐
     │         │  Message                  │
     │         │                           │
     │         │  id                       │
     │         │  sessionId                │
     │         │  role                     │
     │         │  content                  │
     │         │  tokens                   │
     │         │  model                    │
     │         │  metadata                 │
     │         └─────────────────────────┘
     │
     │
     └───────► ┌─────────────────────────┐
               │  UsageLog                 │
               │                           │
               │  id                       │
               │  userId                   │
               │  model                    │
               │  tokens                   │
               │  promptTokens             │
               │  completionTokens         │
               │  cost                     │
               │  endpoint                 │
               │  agentId?                 │
               │  latencyMs                │
               │  createdAt                │
               └─────────────────────────┘

Geen FK's:
  ┌─────────────────────────┐          ┌─────────────────────────┐
  │  ModelConfig              │          │  AppSettings              │
  │                           │          │                           │
  │  id                       │          │  id                       │
  │  modelId  (unique)        │          │  key (unique)             │
  │  enabled                  │          │  value                    │
  │  isDefault                │          │                           │
  │  displayName              │          │  Keys incl.:              │
  │  maxTokensLimit           │          │   openrouter_api_key      │
  │  temperatureDefault       │          │   openrouter_default_model│
  └─────────────────────────┘          │   openrouter_routing_config│
                                         │   openrouter_guardrails   │
                                         └─────────────────────────┘
```

## Tabellen in detail

### `User`

Uit `prisma/schema.prisma` (lijn onbekend, rond 40+):

```prisma
model User {
  id                 String   @id @default(cuid())
  email              String   @unique
  name               String?
  passwordHash       String?
  role               String   @default("USER")  // ADMIN | USER
  image              String?
  emailVerified      DateTime?
  
  // AI access control
  aiEnabled          Boolean  @default(true)
  aiModelAllowlist   String   @default("")     // Comma-separated
  aiBudgetOverride   Float?                    // Per-user monthly budget
  canAccessKnowledge Boolean  @default(true)
  
  // Relations
  accounts           Account[]
  sessions           Session[]
  chatSessions       ChatSession[]
  messages           Message[]
  agents             Agent[]
  agentTasks         AgentTask[]
  usageLogs          UsageLog[]
  providerConnections ProviderConnection[]
  // ... etc
  
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt
}
```

**AI stack relevante velden**:
- `role` — bepaalt welke `modelAllowlist` uit guardrails wordt gebruikt
- `aiEnabled` — master switch
- `aiModelAllowlist` — per-user allowlist, comma-separated
- `aiBudgetOverride` — per-user monthly budget, overschrijft de default uit guardrails
- `canAccessKnowledge` — gate voor Knowledge Base access

### `ProviderConnection`

```prisma
model ProviderConnection {
  id            String    @id @default(cuid())
  provider      String    // "openai", "anthropic", etc
  userId        String
  authType      String    @default("api_key")  // api_key | oauth | token
  
  accessToken   String?   // AES-256-GCM encrypted
  refreshToken  String?   // AES-256-GCM encrypted
  expiresAt     DateTime?
  
  profileId     String    @default("")
  displayName   String?
  priority      Int       @default(0)
  isActive      Boolean   @default(true)
  lastUsed      DateTime?
  lastError     String?
  cooldownUntil DateTime?
  errorCount    Int       @default(0)
  
  email         String?
  scopes        String    @default("")
  metadata      String?   // JSON: { baseUrl: "..." } voor custom
  
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  user          User      @relation(fields: [userId], references: [id])
  
  @@unique([userId, profileId])
}
```

### `ModelConfig`

```prisma
model ModelConfig {
  id                 String   @id @default(cuid())
  modelId            String   @unique
  enabled            Boolean  @default(true)
  isDefault          Boolean  @default(false)
  displayName        String?
  maxTokensLimit     Int?
  temperatureDefault Float?
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt
}
```

**Losse tabel** — geen FK naar Provider (providers zijn hardcoded in registry.ts). Één rij per model met admin preferences.

### `AppSettings`

```prisma
model AppSettings {
  id    String @id @default(cuid())
  key   String @unique
  value String
}
```

Generic key-value store. Relevante keys voor AI stack:

| Key | Type (na JSON parse) | Bron | Gebruiker |
|---|---|---|---|
| `openrouter_api_key` | encrypted string | Admin UI (TeamSection in /setup) | `getOpenRouterApiKey()` |
| `openrouter_default_model` | string | Smart sync + Admin UI | `getDefaultModel()` |
| `openrouter_routing_config` | JSON object | Admin UI RoutingSection | `getRoutingConfig()` |
| `openrouter_guardrails` | JSON object | Admin UI GuardrailsSection | `checkGuardrails()` |

### `Agent`

```prisma
model Agent {
  id                  String       @id @default(cuid())
  name                String
  description         String?
  systemPrompt        String
  model               String       @default("openai/gpt-4o")  // Hardcoded default
  tools               String?                                  // JSON metadata
  parentId            String?
  status              String       @default("IDLE")
  maxTokens           Int          @default(4096)
  temperature         Float        @default(0.7)
  userId              String
  companyId           String?
  
  // Paperclip orchestration fields
  role                String       @default("general")
  title               String?
  icon                String?
  capabilities        String?
  reportsTo           String?
  adapterType         String       @default("process")
  adapterConfig       String?      // JSON
  runtimeConfig       String?      // JSON
  budgetMonthlyCents  Int          @default(0)
  spentMonthlyCents   Int          @default(0)
  heartbeatIntervalSec Int         @default(3600)
  heartbeatEnabled    Boolean      @default(true)
  lastHeartbeatAt     DateTime?
  pauseReason         String?
  pausedAt            DateTime?
  permissions         String?      // JSON
  metadata            String?      // JSON
  
  agentTasks          AgentTask[]
  usageLogs           UsageLog[]
  // ... andere relaties
  
  createdAt           DateTime     @default(now())
  updatedAt           DateTime     @updatedAt
}
```

**Model veld default**: `"openai/gpt-4o"` hardcoded. Bottleneck #7.

**Tools veld**: JSON string met agent's tool policy (zie `../06-onboarding/smart-onboarding.md` voor de structure).

### `AgentTask`

```prisma
model AgentTask {
  id                  String        @id @default(cuid())
  task                String
  status              String        @default("QUEUED")
  agentId             String
  requesterId         String
  assigneeAgentId     String?
  assigneeUserId      String?
  chatSessionId       String?
  kanbanTaskId        String?
  input               String?
  output              String?
  error               String?
  progress            Int           @default(0)
  startedAt           DateTime?
  completedAt         DateTime?
  parentId            String?
  projectId           String?
  goalId              String?
  // ... etc
}
```

### `ChatSession`

```prisma
model ChatSession {
  id        String    @id @default(cuid())
  title     String
  userId    String
  user      User      @relation(fields: [userId], references: [id])
  messages  Message[]
  model     String    @default("openai/gpt-4o")  // Hardcoded default
  metadata  String?
  pinned    Boolean   @default(false)
  archived  Boolean   @default(false)
  shared    Boolean   @default(false)
  shareId   String?   @unique
  tags      String    @default("")
  folderId  String?
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  archivedAt DateTime?
}
```

### `Message`

```prisma
model Message {
  id           String              @id @default(cuid())
  sessionId    String
  session      ChatSession         @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  role         String               // user | assistant | system | tool
  content      String
  tokens       Int?
  model        String?
  metadata     String?              // JSON
  documentTags MessageDocumentTag[]
  createdAt    DateTime            @default(now())
}
```

### `UsageLog`

```prisma
model UsageLog {
  id              String   @id @default(cuid())
  userId          String
  model           String
  tokens          Int      @default(0)
  promptTokens    Int?
  completionTokens Int?
  cost            Float    @default(0)
  endpoint        String
  agentId         String?
  latencyMs       Int?
  createdAt       DateTime @default(now())
  user            User     @relation(fields: [userId], references: [id])
  agent           Agent?   @relation(fields: [agentId], references: [id])
  
  @@index([userId, createdAt])
  @@index([createdAt])
  @@index([agentId])
}
```

**Gebruikt door**:
- Chat stream route (na succesvolle stream)
- Agent execute route
- Heartbeat service
- **Niet** door daemon

## Key relaties

### Chat → Message → UsageLog chain

```
User maakt ChatSession
  ↓ has many
Message (role='user', 'assistant', etc.)
  ↓ schrijft naar (separately)
UsageLog (tokens + cost per assistant message)
```

ChatSession bewaart de history, UsageLog bewaart per-call metrics.

### User → ProviderConnection → AI call chain

```
User bestaat
  ↓ has many
ProviderConnection (multi-credential per provider)
  ↓ gebruikt door
resolveProviderCredentialOrder() tijdens chat call
  ↓ leid tot
External AI call via Vercel AI SDK
```

### Agent → AgentTask

```
Agent heeft config
  ↓ creëert taken
AgentTask met input/output
  ↓ logs naar
UsageLog bij execution
```

## Hoe dit wordt geschreven

Tijdens een normale chat call (pseudocode van wat er in DB gebeurt):

```sql
-- [1] Session creation (1x aan het begin)
INSERT INTO ChatSession (userId, title, model) VALUES (?, 'New chat', 'openai/gpt-4o')

-- [2] User message
INSERT INTO Message (sessionId, role, content) VALUES (?, 'user', ?)

-- [3] Guardrails check queries
SELECT cost FROM UsageLog WHERE createdAt >= monthStart
SELECT cost FROM UsageLog WHERE userId = ? AND createdAt >= monthStart
SELECT COUNT(*) FROM UsageLog WHERE userId = ? AND createdAt >= todayStart

-- [4] Credential resolution
UPDATE ProviderConnection SET cooldownUntil = NULL WHERE userId = ? AND cooldownUntil < now()
SELECT * FROM ProviderConnection WHERE userId = ? AND provider = ? AND isActive = true ORDER BY priority

-- [5] OAuth refresh (als nodig)
UPDATE ProviderConnection SET 
  accessToken = ?, refreshToken = ?, expiresAt = ?,
  errorCount = 0, lastError = NULL, cooldownUntil = NULL
WHERE id = ?

-- [6] Na succesvolle call
UPDATE ProviderConnection SET 
  errorCount = 0, lastError = NULL, cooldownUntil = NULL, lastUsed = now()
WHERE id = ?

-- [7] Usage log
INSERT INTO UsageLog (userId, model, tokens, promptTokens, completionTokens, cost, endpoint, latencyMs) VALUES (?, ?, ?, ?, ?, ?, ?, ?)

-- [8] Assistant message
INSERT INTO Message (sessionId, role, content, model, tokens) VALUES (?, 'assistant', ?, ?, ?)
```

**8 SQL statements per chat message** (approximately). Voor een lange chat met 20 berichten: ~160 queries. Indexed query's dus performance is OK.

## Cross-references

- ProviderConnection details: `../02-credentials/provider-connection.md`
- ModelConfig details: `../03-models/model-config.md`
- UsageLog usage: `../07-admin-ui/usage.md`
- Complete schema: `prisma/schema.prisma` (116 models totaal)
