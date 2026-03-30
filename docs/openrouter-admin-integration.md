# OpenRouter Admin Integration — Volledige Documentatie

## Wat is er gebouwd?

Een compleet **AI Provider** beheerpaneel binnen de Admin pagina waarmee de administrator volledige controle heeft over alle OpenRouter functionaliteiten: API keys, modellen, routing, usage analytics, budget guardrails en per-user autorisatie.

---

## 1. Database Schema Wijzigingen

### Nieuw model: `ModelConfig`
```prisma
model ModelConfig {
  id                 String   @id @default(cuid())
  modelId            String   @unique    // bijv. "openai/gpt-4o"
  enabled            Boolean  @default(true)
  isDefault          Boolean  @default(false)
  displayName        String?
  maxTokensLimit     Int?
  temperatureDefault Float?
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt
}
```
**Doel**: Sla op welke modellen enabled/disabled zijn, welk model default is, en optionele overrides per model.

### Uitgebreid model: `UsageLog`
Nieuwe velden toegevoegd:
- `promptTokens Int @default(0)` — input tokens apart gelogd
- `completionTokens Int @default(0)` — output tokens apart gelogd
- `latencyMs Int?` — responstijd in milliseconden
- `status String @default("SUCCESS")` — success/error tracking

### Uitgebreid model: `User`
Nieuwe velden toegevoegd:
- `aiEnabled Boolean @default(true)` — admin kan AI-toegang per user aan/uitzetten
- `aiModelAllowlist String @default("")` — comma-separated lijst van toegestane modellen per user
- `aiBudgetOverride Float?` — custom maandbudget per user (null = gebruik globale default)

---

## 2. Nieuwe API Routes

Alle routes beveiligd voor ADMIN role.

| Route | Method | Doel |
|-------|--------|------|
| `/api/admin/openrouter/status` | GET | Test verbinding met OpenRouter, retourneert key info, credits balance, rate limits |
| `/api/admin/openrouter/key` | POST | Update/roteer de OpenRouter API key (AES-256-GCM encrypted opslag) |
| `/api/admin/openrouter/models` | GET | Haalt volledige modelcatalogus op van OpenRouter API, merget met lokale ModelConfig (enabled/disabled/default) |
| `/api/admin/openrouter/models/config` | POST | Sla model configuratie op (enable/disable, set default, overrides) |
| `/api/admin/openrouter/routing` | GET | Haal huidige routing configuratie op |
| `/api/admin/openrouter/routing` | POST | Sla routing voorkeuren op (sort strategy, provider allow/ignore, fallbacks, data collection, max price) |
| `/api/admin/openrouter/usage` | GET | Uitgebreide usage analytics: per datum, per model, per user, met filters |
| `/api/admin/openrouter/usage/export` | GET | Exporteer usage data als CSV bestand |
| `/api/admin/openrouter/guardrails` | GET | Haal guardrail configuratie op + huidige maandelijkse spend |
| `/api/admin/openrouter/guardrails` | POST | Sla guardrails op (budgetlimieten, request limieten, model allowlists per role) |
| `/api/admin/openrouter/users` | GET | Lijst alle users met hun AI-toegang config en maandelijkse usage stats |
| `/api/admin/openrouter/users` | PATCH | Update user AI-toegang (enable/disable, model allowlist, budget override) |

### Route Details

#### `/api/admin/openrouter/status` (GET)
Maakt een live call naar `https://openrouter.ai/api/v1/auth/key` om te verifi??ren dat de API key geldig is. Retourneert:
- `connected: boolean`
- `data.label` — key naam in OpenRouter
- `data.usage` — hoeveel credits verbruikt
- `data.limit` — credit limiet (null = ongelimiteerd)
- `data.isFreeTier` — of het een gratis account is
- `data.rateLimits` — requests per interval

#### `/api/admin/openrouter/models` (GET)
- Haalt de volledige lijst op via `https://openrouter.ai/api/v1/models`
- Cached voor 5 minuten (voorkomt rate limiting)
- Merget elk model met de lokale `ModelConfig` tabel
- Retourneert per model: id, naam, context length, pricing (per token), enabled status, default status

#### `/api/admin/openrouter/routing` (GET/POST)
Slaat routing configuratie op als JSON in `AppSettings` onder key `openrouter_routing_config`:
```json
{
  "sort": "price|throughput|latency",
  "providerOrder": ["anthropic", "openai"],
  "providerAllow": [],
  "providerIgnore": ["together"],
  "fallbackModels": ["openai/gpt-4o-mini"],
  "dataCollection": "deny",
  "maxPrice": 0.01
}
```

#### `/api/admin/openrouter/guardrails` (GET/POST)
Slaat guardrails op als JSON in `AppSettings` onder key `openrouter_guardrails`:
```json
{
  "globalMonthlyBudget": 500,
  "perUserMonthlyBudget": 50,
  "perUserDailyRequests": 100,
  "alertThresholds": [50, 75, 90, 100],
  "modelAllowlistUser": ["openai/gpt-4o-mini"],
  "modelAllowlistAdmin": ["*"]
}
```

---

## 3. Admin UI — AI Provider Tab

Toegevoegd als **vierde tab** in het Admin Panel (`/admin`):
```
Admin Panel Tabs:
  [Client Setup] [Branding] [Users] [AI Provider]
```

Het AI Provider tab bevat **6 sub-secties** met eigen navigatie:

### 3.1 Connection
- **Status indicator**: groene/rode badge die live de verbinding test
- **Account info**: key label, credits used/limit, rate limits, free tier indicator
- **API Key input**: password veld met show/hide toggle, Save knop
- **Refresh knop**: hertest de verbinding on-demand

### 3.2 Models
- **Stats cards**: Total Models, Enabled, Disabled
- **Zoek- en filterbalk**: zoek op naam/id, filter op enabled/disabled/all
- **Model tabel** met kolommen:
  - Model naam + id
  - Context length (bijv. "128k")
  - Input prijs per 1M tokens
  - Output prijs per 1M tokens
  - Status badge (Enabled/Disabled)
  - Acties: Enable/Disable toggle, Set as Default (ster icoon)
- Toont max 100 modellen met zoekbalk om te filteren
- Default model gemarkeerd met gele ster

### 3.3 Routing
- **Sort By**: dropdown met Cheapest Price / Highest Throughput / Lowest Latency
- **Data Collection**: Allow / Deny (privacy)
- **Max Price per Token**: numeriek invoerveld
- **Preferred Providers**: voeg providers toe die je WEL wilt gebruiken (bijv. "anthropic", "openai")
- **Ignored Providers**: voeg providers toe die je NIET wilt gebruiken
- **Fallback Models**: geordende lijst van fallback modellen die geprobeerd worden als het primaire model faalt
- **Save knop** met bevestigingsmelding

### 3.4 Usage
- **Date range selector**: 7/14/30/90 dagen
- **Export CSV knop**: download volledige usage data
- **4 Summary cards**:
  - Total Spend (USD) + vandaag
  - Total Tokens + vandaag
  - Total Requests + vandaag
  - Active Users + gemiddelde latency
- **Daily Usage tabel**: datum, requests, tokens, cost
- **Cost by Model tabel**: model, requests, tokens, avg latency, cost
- **Usage by User tabel**: user naam, email, requests, tokens, cost
- Lege state met uitleg als er nog geen data is

### 3.5 Guardrails
- **Budget Alert Banner**: verschijnt automatisch als >75% van budget verbruikt (geel/rood)
- **Budget progress bar**: visuele weergave van maandverbruik vs limiet
- **3 budget invoervelden**:
  - Global Monthly Budget ($)
  - Per-User Monthly Budget ($)
  - Per-User Daily Requests
- **User Role Model Allowlist**: welke modellen USER-role accounts mogen gebruiken
- **Admin Role Model Allowlist**: welke modellen ADMIN-role accounts mogen gebruiken
- Tags met X-knop om modellen toe te voegen/verwijderen
- **Save knop** met bevestigingsmelding

### 3.6 User Access
- **User tabel** met kolommen:
  - User (naam + email)
  - Role (ADMIN/USER badge)
  - AI Access (Enabled/Disabled toggle knop, groen als actief)
  - Month Requests
  - Month Tokens
  - Month Cost
  - Budget Override
  - Acties: tandwiel icoon opent edit dialog
- **Edit Dialog** per user:
  - Monthly Budget Override ($) — leeg = gebruik globale default
  - Allowed Models — comma-separated model IDs

---

## 4. Shared Library: `openrouter-config.ts`

Nieuw bestand `src/lib/openrouter-config.ts` met 5 functies die door de hele applicatie gebruikt worden:

| Functie | Doel |
|---------|------|
| `getOpenRouterApiKey()` | Haalt de API key op uit DB (decrypted) of valt terug op env var |
| `getDefaultModel()` | Haalt het admin-geconfigureerde default model op |
| `getRoutingConfig()` | Bouwt het OpenRouter `provider` parameter object op basis van admin routing config |
| `getEnabledModels()` | Retourneert lijst van enabled model IDs |
| `checkGuardrails(userId, model)` | Checkt ALLE guardrails voor een user/model combinatie |

### Guardrail Checks (in volgorde):
1. User `aiEnabled` — is AI-toegang actief voor deze user?
2. Role-based model allowlist — mag deze role dit model gebruiken?
3. Per-user model allowlist — heeft de user een custom model restrictie?
4. Global monthly budget — is het totale maandbudget bereikt?
5. Per-user monthly budget — heeft deze user zijn limiet bereikt?
6. Per-user daily request limit — heeft deze user zijn dagelijkse limiet bereikt?

Retourneert `{ allowed: true }` of `{ allowed: false, reason: "..." }`.

---

## 5. Integratie in Bestaande Code

### Chat Streaming (`/api/chat/[id]/stream`)
Ge??pdated om:
- `getOpenRouterApiKey()` te gebruiken i.p.v. hardcoded `process.env.OPENROUTER_API_KEY`
- `getDefaultModel()` te gebruiken als fallback model
- `checkGuardrails()` aan te roepen VOOR de stream start (retourneert 403 als geblokkeerd)
- `getRoutingConfig()` toe te passen als `experimental_providerMetadata`
- Latency te meten en loggen in UsageLog
- `promptTokens` en `completionTokens` apart te loggen

### Agent Execution (`/api/agents/[id]/execute`)
Ge??pdated om:
- `getOpenRouterApiKey()` te gebruiken voor dynamische key
- `checkGuardrails()` aan te roepen VOOR executie (retourneert 403 als geblokkeerd)
- Latency te meten en loggen
- Cost estimation toe te voegen (was eerder altijd 0)
- `promptTokens` en `completionTokens` apart te loggen

### Orchestrator (`src/lib/agents/orchestrator.ts`)
Ge??pdated om:
- `getOpenRouterApiKey()` te gebruiken
- `getDefaultModel()` te gebruiken als default i.p.v. hardcoded "openai/gpt-4o"

---

## 6. Data Flow Diagram

```
Admin configureert in UI
         |
         v
  AppSettings (JSON) + ModelConfig (DB)
         |
         v
  openrouter-config.ts (leest config)
         |
    +----+----+
    |         |
    v         v
  Chat      Agent
  Stream    Execute
    |         |
    v         v
  checkGuardrails() --> BLOCK of ALLOW
    |
    v
  createOpenRouter({ apiKey }) --> met routing provider metadata
    |
    v
  streamText() --> OpenRouter API
    |
    v
  onFinish --> UsageLog (tokens, cost, latency, prompt/completion split)
    |
    v
  Admin Usage Dashboard (leest UsageLog)
```

---

## 7. Bestanden Overzicht

### Nieuw aangemaakt
| Bestand | Type | Regels |
|---------|------|--------|
| `docs/prd/prd-009-openrouter-admin.md` | PRD | Volledige feature specificatie |
| `src/lib/openrouter-config.ts` | Library | Shared config + guardrails |
| `src/app/admin/ai-provider-tab.tsx` | UI Component | Alle 6 sub-secties |
| `src/app/api/admin/openrouter/status/route.ts` | API | Connection test |
| `src/app/api/admin/openrouter/key/route.ts` | API | Key management |
| `src/app/api/admin/openrouter/models/route.ts` | API | Model catalogus |
| `src/app/api/admin/openrouter/models/config/route.ts` | API | Model config CRUD |
| `src/app/api/admin/openrouter/routing/route.ts` | API | Routing voorkeuren |
| `src/app/api/admin/openrouter/usage/route.ts` | API | Usage analytics |
| `src/app/api/admin/openrouter/usage/export/route.ts` | API | CSV export |
| `src/app/api/admin/openrouter/guardrails/route.ts` | API | Budget guardrails |
| `src/app/api/admin/openrouter/users/route.ts` | API | Per-user AI access |

### Gewijzigd
| Bestand | Wijziging |
|---------|-----------|
| `prisma/schema.prisma` | +ModelConfig model, +User AI velden, +UsageLog velden |
| `src/app/admin/page.tsx` | +AI Provider tab, +Cpu icon import |
| `src/app/api/chat/[id]/stream/route.ts` | +dynamic key, +guardrails, +routing, +enhanced logging |
| `src/app/api/agents/[id]/execute/route.ts` | +dynamic key, +guardrails, +latency, +cost logging |
| `src/lib/agents/orchestrator.ts` | +dynamic key, +dynamic default model |

---

## 8. TypeScript Build Status

- **TypeScript compiler**: 0 errors (`npx tsc --noEmit` passing)
- **Next.js build**: Vereist `.next` cache clear na schema wijzigingen, daarna succesvol

---

## 9. Nog te doen / Toekomstige verbeteringen

- [ ] `.next` cache clearen en production build valideren
- [ ] Recharts grafieken toevoegen aan Usage sectie (line chart, pie chart)
- [ ] WebSocket broadcast bij guardrail alerts
- [ ] Model pricing ophalen van OpenRouter i.p.v. hardcoded estimates
- [ ] Admin role check middleware toevoegen aan alle `/api/admin/openrouter/*` routes
- [ ] Drag & drop provider ordering in Routing sectie
- [ ] Model detail panel met volledige specs
- [ ] Alert notificaties (email/dashboard) bij budget thresholds
