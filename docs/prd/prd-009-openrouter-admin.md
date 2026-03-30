# PRD-009: OpenRouter Full Admin Integration

## Overview
Complete OpenRouter integration into the SOLARIF admin panel, giving administrators full control over AI provider configuration, model management, routing strategies, usage monitoring, cost guardrails, and per-user authorization.

## Problem Statement
Currently SOLARIF has basic OpenRouter integration (single API key, 6 hardcoded models, estimated costs). The admin has no visibility or control over:
- Which models are available to users
- How requests are routed across providers
- Real-time usage and cost tracking
- Per-user spending limits and model access
- Provider fallbacks and performance optimization
- Cost alerts and budget guardrails

## Goals
1. Admin has **complete control** over all OpenRouter capabilities from the dashboard
2. Admin can **delegate, assign, and authorize** model access per user/role
3. Admin can **monitor** all AI usage, costs, and performance in real-time
4. Admin can configure **routing, fallbacks, and provider preferences**
5. Admin can set **guardrails** (budget limits, model allowlists, rate limits)
6. All configuration is **persisted** and applied dynamically (no restart needed)

---

## Feature Breakdown

### F1: API Key & Connection Management
**Frontend:**
- API key input with encrypted storage
- "Test Connection" button → verifies key against OpenRouter `/api/v1/auth/key`
- Connection status indicator (green/red)
- Key rotation: enter new key, old key archived
- Display: current credits balance, rate limits

**Backend:**
- `GET /api/admin/openrouter/status` — test connection, return key info + credits
- `POST /api/admin/openrouter/key` — update API key (encrypted storage)
- Proxy to OpenRouter: `GET https://openrouter.ai/api/v1/auth/key`

**User Flow:**
1. Admin navigates to Admin → AI Provider → Connection
2. Enters/updates OpenRouter API key
3. Clicks "Test Connection"
4. Sees green checkmark + credits balance + rate limit info
5. Key is encrypted and stored in AppSettings

---

### F2: Model Management
**Frontend:**
- Table listing all available models from OpenRouter
- Columns: Model Name, Provider, Context Length, Pricing (input/output per 1M tokens), Status (Enabled/Disabled)
- Toggle switch per model to enable/disable for platform users
- "Set as Default" button per model
- Search/filter by provider, name, capability
- Model detail panel: full specs, supported parameters, pricing breakdown

**Backend:**
- `GET /api/admin/openrouter/models` — proxy to OpenRouter `/api/v1/models`, merge with local config
- `POST /api/admin/openrouter/models/config` — save model enable/disable, defaults
- Store in `ModelConfig` table: modelId, enabled, isDefault, maxTokensOverride, temperatureDefault

**User Flow:**
1. Admin navigates to Admin → AI Provider → Models
2. Sees full catalog of 300+ models from OpenRouter
3. Enables/disables models for the platform
4. Sets default model for new chats
5. Configuration persisted, immediately applied to chat/agent UI

---

### F3: Provider Routing & Fallbacks
**Frontend:**
- Provider preference ordering (drag & drop)
- Routing strategy selector: Price, Throughput, Latency
- Fallback model chain configuration
- Provider allow/ignore list
- Data collection policy toggle (allow/deny)
- Max price per token setting

**Backend:**
- `GET /api/admin/openrouter/routing` — get current routing config
- `POST /api/admin/openrouter/routing` — save routing preferences
- Store in AppSettings as JSON: `openrouter_routing_config`
- Applied to every OpenRouter API call via `provider` parameter

**Data Model (stored as JSON in AppSettings):**
```json
{
  "sort": "price",
  "providerOrder": ["anthropic", "openai", "google"],
  "providerAllow": [],
  "providerIgnore": [],
  "fallbackModels": ["openai/gpt-4o", "anthropic/claude-sonnet-4"],
  "dataCollection": "deny",
  "maxPrice": 0.01
}
```

**User Flow:**
1. Admin navigates to Admin → AI Provider → Routing
2. Sets preferred routing strategy (cheapest, fastest, best throughput)
3. Configures fallback chain
4. Saves — all future API calls use this config

---

### F4: Usage Analytics & Cost Dashboard
**Frontend:**
- Real-time metrics cards: Total Spend, Total Tokens, Active Users, Requests Today
- Token consumption chart by date (line chart)
- Cost breakdown by model (pie chart)
- Cost breakdown by user (bar chart)
- Request volume over time (area chart)
- Top users table: user, requests, tokens, cost, last active
- Top models table: model, requests, tokens, cost, avg latency
- Date range filter
- Export as CSV

**Backend:**
- `GET /api/admin/openrouter/usage` — aggregated usage data from UsageLog
- Enhanced UsageLog with: promptTokens, completionTokens, latencyMs, providerId
- `GET /api/admin/openrouter/usage/export` — CSV export

**User Flow:**
1. Admin navigates to Admin → AI Provider → Usage
2. Sees real-time dashboard of all AI spending
3. Can filter by date range, user, model
4. Can export data as CSV for reporting

---

### F5: Guardrails & Budget Limits
**Frontend:**
- Global monthly budget limit (USD)
- Per-user monthly budget limit
- Per-user daily request limit
- Model allowlist per role (ADMIN/USER)
- Cost alert thresholds (50%, 75%, 90%, 100%)
- Alert notification settings

**Backend:**
- `GET /api/admin/openrouter/guardrails` — get guardrail config
- `POST /api/admin/openrouter/guardrails` — save guardrail config
- Store in AppSettings as JSON: `openrouter_guardrails`
- Middleware check before every AI call: budget exceeded? rate exceeded?

**Data Model (stored as JSON in AppSettings):**
```json
{
  "globalMonthlyBudget": 500,
  "perUserMonthlyBudget": 50,
  "perUserDailyRequests": 100,
  "alertThresholds": [50, 75, 90, 100],
  "modelAllowlistUser": ["openai/gpt-4o-mini", "google/gemini-2.0-flash-001"],
  "modelAllowlistAdmin": ["*"]
}
```

**User Flow:**
1. Admin navigates to Admin → AI Provider → Guardrails
2. Sets global budget of $500/month
3. Sets per-user limit of $50/month, 100 requests/day
4. Restricts USER role to cheaper models only
5. Sets alert at 75% budget → shown in admin dashboard

---

### F6: User Access & Authorization
**Frontend:**
- User table with AI access columns
- Per-user: enabled/disabled AI access, model whitelist, budget override
- Role-based defaults: what models each role can access
- Per-user usage summary (tokens, cost, last request)

**Backend:**
- `GET /api/admin/openrouter/users` — list users with their AI access config
- `PATCH /api/admin/openrouter/users/[id]` — update user AI access
- Store per-user overrides in User model or AppSettings
- Chat/agent routes check user permissions before model selection

**User Flow:**
1. Admin navigates to Admin → AI Provider → Users
2. Sees all users with their AI usage stats
3. Can toggle AI access per user
4. Can override model allowlist per user
5. Can set custom budget limits per user

---

## Database Changes

### New Models
```prisma
model ModelConfig {
  id               String   @id @default(cuid())
  modelId          String   @unique  // e.g. "openai/gpt-4o"
  enabled          Boolean  @default(true)
  isDefault        Boolean  @default(false)
  displayName      String?
  maxTokensLimit   Int?
  temperatureDefault Float?
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt
}
```

### Enhanced UsageLog
Add fields: `promptTokens`, `completionTokens`, `latencyMs`, `status`

### AppSettings Keys
- `openrouter_api_key` (existing, encrypted)
- `openrouter_routing_config` (JSON)
- `openrouter_guardrails` (JSON)
- `openrouter_default_model` (string)

### User Model Additions
- `aiEnabled` Boolean (default true)
- `aiModelAllowlist` String (comma-separated, empty = use role default)
- `aiBudgetOverride` Float? (null = use global default)

---

## Admin UI Structure

### New Tab: "AI Provider" in Admin Panel
```
Admin Panel
├── Client Setup
├── Branding
├── Users
└── AI Provider ← NEW
    ├── Connection    (F1)
    ├── Models        (F2)
    ├── Routing       (F3)
    ├── Usage         (F4)
    ├── Guardrails    (F5)
    └── User Access   (F6)
```

---

## API Routes Summary

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/admin/openrouter/status` | GET | Test connection, get credits/limits |
| `/api/admin/openrouter/key` | POST | Update API key |
| `/api/admin/openrouter/models` | GET | List all models with config |
| `/api/admin/openrouter/models/config` | POST | Save model config |
| `/api/admin/openrouter/routing` | GET, POST | Routing preferences |
| `/api/admin/openrouter/usage` | GET | Usage analytics data |
| `/api/admin/openrouter/usage/export` | GET | CSV export |
| `/api/admin/openrouter/guardrails` | GET, POST | Guardrail config |
| `/api/admin/openrouter/users` | GET | Users with AI access info |
| `/api/admin/openrouter/users/[id]` | PATCH | Update user AI access |

---

## Technical Considerations
- All admin routes protected by ADMIN role middleware
- API key encrypted with AES-256-GCM (existing encryption.ts)
- Model list cached for 5 minutes (avoid hammering OpenRouter API)
- Guardrail checks happen in middleware before AI calls
- Usage data comes from existing UsageLog table (enhanced)
- No breaking changes to existing chat/agent functionality
- Graceful degradation: if OpenRouter unreachable, show last cached data

## Success Criteria
- Admin can manage all OpenRouter features from single dashboard tab
- Zero hardcoded models in frontend (all from admin config)
- Per-user budget enforcement works
- Usage analytics show real data from UsageLog
- Build passes with 0 TypeScript errors
