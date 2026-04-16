# Full Stack Organogram

Het complete visuele overzicht van hoe alle componenten samenhangen. Dit dupliceert `00-overview/master-organogram.md` maar focust op de precieze file:line references voor elke box.

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│  USERS                                                                             │
│                                                                                     │
│    ╔══════════════════╗                              ╔══════════════════╗         │
│    ║   MKB admin      ║                              ║   End user       ║         │
│    ║   (founder)       ║                              ║   (team member)  ║         │
│    ╚═════╦════════════╝                              ╚════════╦═════════╝         │
│          │                                                    │                    │
│          │ terminal                         browser            │ browser            │
│          │                                  (port 3000)        │                    │
│          ▼                                                    │                    │
│  ┌───────────────────────────┐                                 │                    │
│  │  cocreatie bash wrapper    │                                 │                    │
│  │  cocreatie-cli/bin/        │                                 │                    │
│  │    cocreatie (241 regels)  │                                 │                    │
│  │                            │                                 │                    │
│  │  /installeer → installer.sh│                                 │                    │
│  │  /status → pm2+curl        │                                 │                    │
│  │  /update → git+build+pm2   │                                 │                    │
│  │  /logs → pm2 logs          │                                 │                    │
│  │  /restart → pm2            │                                 │                    │
│  │  /scrape → curl + SSE      │                                 │                    │
│  │  /backup → cp dev.db       │                                 │                    │
│  │  /db-studio → prisma studio│                                 │                    │
│  │                            │                                 │                    │
│  │  (no args) → exec external │                                 │                    │
│  │     `claude` of            │                                 │                    │
│  │     `claude-private` CLI   │                                 │                    │
│  │     (NIET in de repo)      │                                 │                    │
│  └──────────────┬─────────────┘                                 │                    │
│                 │                                               │                    │
│                 │ bash installer.sh                             │                    │
│                 ▼                                               │                    │
│  ┌───────────────────────────┐                                 │                    │
│  │  installer.sh (8 stappen)  │                                 │                    │
│  │  cocreatie-cli/installer.sh│                                 │                    │
│  │  290 regels                │                                 │                    │
│  │                            │                                 │                    │
│  │  [1] node/npm/pm2 check    │                                 │                    │
│  │  [2] npm install           │                                 │                    │
│  │  [3] playwright chromium   │                                 │                    │
│  │  [4] .env + NEXTAUTH_SECRET│                                 │                    │
│  │  [5] prisma db push        │                                 │                    │
│  │  [6] next build            │                                 │                    │
│  │  [7] pm2 start eco.config  │────────────┐                    │                    │
│  │  [8] open browser /setup   │────────────┼────────────────────┤                    │
│  └────────────────────────────┘            │                    │                    │
│                                             │                    │                    │
└─────────────────────────────────────────────┼────────────────────┼────────────────────┘
                                              │                    │
                                              ▼                    ▼
 ┌──────────────────────────────────────────────────────────────────────────────────┐
 │                              PM2 PROCESS MANAGER                                   │
 │                                                                                      │
 │   ┌──────────────────────────────┐        ┌──────────────────────────────┐         │
 │   │   cocreators-web                │        │   cocreatie-daemon           │         │
 │   │   PM2 name                   │        │   PM2 name                   │         │
 │   │   Next.js 15 @ :3000         │        │   server.js @ :18800         │         │
 │   │                              │        │                              │         │
 │   │   Start: ecosystem.config.js │        │   Start: ecosystem.config.js │         │
 │   │          :12-27              │        │          :29-51              │         │
 │   │                              │        │                              │         │
 │   │  ┌────────────────────────┐  │        │  Express + Socket.IO         │         │
 │   │  │ app/src/               │  │        │                              │         │
 │   │  │                        │  │        │  decrypt() dup             │         │
 │   │  │ ┌────────────────────┐ │  │        │   server.js:38-51           │         │
 │   │  │ │ FRONTEND (React)   │ │  │        │                              │         │
 │   │  │ │ 79 pages           │ │  │        │  getProviderConnection()    │         │
 │   │  │ │ 97 components      │ │  │        │   server.js:57-87           │         │
 │   │  │ │                    │ │  │        │   shell out sqlite3 CLI     │         │
 │   │  │ │ /setup (745 ln)    │ │  │        │   LIMIT 1 (eerste only)    │         │
 │   │  │ │ /admin/            │ │  │        │                              │         │
 │   │  │ │  ai-provider-tab   │ │  │        │  createPiAiModel()          │         │
 │   │  │ │  (1891 regels)     │ │  │        │   server.js:93-163          │         │
 │   │  │ │ /chat              │ │  │        │   switch: openai/anthropic/ │         │
 │   │  │ │  (AI + Admin)      │ │  │        │           google HARDCODED  │         │
 │   │  │ │ /knowledge         │◄─┤  │        │   gpt-5.4/claude-sonnet-4/  │         │
 │   │  │ │ /projects /crm     │  │  │        │    gemini-2.5-flash         │         │
 │   │  │ │ /agents            │  │  │        │                              │         │
 │   │  │ │                    │  │  │        │  pi-ai streamSimple()       │         │
 │   │  │ │ useChat hook       │  │  │        │   (niet Vercel AI SDK)      │         │
 │   │  │ │ cocreatie-chat.tsx │──┼──┼────WS──┤   Socket.IO events          │         │
 │   │  │ └────────────────────┘ │  │        │                              │         │
 │   │  │                        │  │        │  8 tools:                   │         │
 │   │  │ ┌────────────────────┐ │  │        │   read_file write_file      │         │
 │   │  │ │ BACKEND (API)      │ │  │        │   edit_file bash            │         │
 │   │  │ │ 255 API routes     │ │  │        │   glob_search grep_search   │         │
 │   │  │ │                    │ │  │        │   listFiles dbQuery         │         │
 │   │  │ │ /api/chat/[id]/    │ │  │        │   (server.js:190-238)       │         │
 │   │  │ │  stream            │ │  │        │                              │         │
 │   │  │ │  → getModelForUser │ │  │        │  27 slash commands          │         │
 │   │  │ │  → streamText()    │ │  │        │   /status /cost /agents     │         │
 │   │  │ │  of streamCodex..  │ │  │        │   (veelal stubs)            │         │
 │   │  │ │                    │ │  │        │   (server.js:406-574)       │         │
 │   │  │ │ /api/admin/        │ │  │        │                              │         │
 │   │  │ │  openrouter/models │ │  │        │  Tool loop max 10 iter     │         │
 │   │  │ │  (278 regels)      │ │  │        │  Auto-compact @ 8000 tokens │         │
 │   │  │ │  runtime discovery │ │  │        │                              │         │
 │   │  │ │  5-min TTL cache   │ │  │        │  Live platform context:     │         │
 │   │  │ │                    │ │  │        │   SELECT * FROM Project     │         │
 │   │  │ │ /api/admin/        │ │  │        │   SELECT * FROM Agent       │         │
 │   │  │ │  providers/*       │ │  │        │   SELECT * FROM AgentTask   │         │
 │   │  │ │                    │ │  │        │   (per message injection)   │         │
 │   │  │ │ /api/auth/provider/│ │  │        │                              │         │
 │   │  │ │  [provider]/       │ │  │        │  HTTP:                       │         │
 │   │  │ │   authorize        │ │  │        │   /api/cocreatie/health     │         │
 │   │  │ │   callback         │ │  │        │   /api/cocreatie/commands   │         │
 │   │  │ │   oauth-start      │ │  │        │                              │         │
 │   │  │ └────────────────────┘ │  │        └───────────────┬──────────────┘         │
 │   │  │                        │  │                        │                         │
 │   │  │ ┌────────────────────┐ │  │                        │                         │
 │   │  │ │ LIB (111 modules)  │ │  │                        │                         │
 │   │  │ │                    │ │  │                        │                         │
 │   │  │ │ lib/provider-      │ │  │                        │                         │
 │   │  │ │   routing.ts (109) │ │  │                        │                         │
 │   │  │ │   getModelForUser  │ │  │                        │                         │
 │   │  │ │                    │ │  │                        │                         │
 │   │  │ │ lib/providers/     │ │  │                        │                         │
 │   │  │ │   registry.ts (579)│ │  │                        │                         │
 │   │  │ │     14 providers   │ │  │                        │                         │
 │   │  │ │     58 models      │ │  │                        │                         │
 │   │  │ │   auth-profiles.ts │ │  │                        │                         │
 │   │  │ │     (223)          │ │  │                        │                         │
 │   │  │ │   streaming.ts     │ │  │                        │                         │
 │   │  │ │     (193)          │ │  │                        │                         │
 │   │  │ │   pi-ai-adapter.ts │ │  │                        │                         │
 │   │  │ │     (208)          │ │  │                        │                         │
 │   │  │ │                    │ │  │                        │                         │
 │   │  │ │ lib/encryption.ts  │ │  │                        │                         │
 │   │  │ │   (51)             │ │  │                        │                         │
 │   │  │ │   AES-256-GCM      │ │  │                        │                         │
 │   │  │ │                    │ │  │                        │                         │
 │   │  │ │ lib/openrouter-    │ │  │                        │                         │
 │   │  │ │  config.ts (177)   │ │  │                        │                         │
 │   │  │ │   checkGuardrails  │ │  │                        │                         │
 │   │  │ └────────────────────┘ │  │                        │                         │
 │   │  └────────────────────────┘  │                        │                         │
 │   │                              │                        │                         │
 │   │  Prisma Client               │                        │                         │
 │   │  via @/lib/prisma            │                        │                         │
 │   └───────────────┬──────────────┘                        │                         │
 │                   │                                       │                         │
 │                   │ Prisma ORM                           │                         │
 │                   │                                       │ shell sqlite3           │
 │                   │                                       │ (bypast Prisma!)        │
 │                   ▼                                       ▼                         │
 │       ┌─────────────────────────────────────────────────────────────┐              │
 │       │         SQLite — app/prisma/dev.db                           │              │
 │       │                                                               │              │
 │       │  116 Prisma models                                            │              │
 │       │                                                               │              │
 │       │  AI stack relevant:                                           │              │
 │       │    User (aiEnabled, aiModelAllowlist, aiBudgetOverride)      │              │
 │       │    ProviderConnection                                         │              │
 │       │      encrypted credentials                                    │              │
 │       │      cooldowns + errorCount                                   │              │
 │       │    ModelConfig                                                │              │
 │       │      enabled, isDefault, displayName                          │              │
 │       │    AppSettings                                                │              │
 │       │      openrouter_api_key                                       │              │
 │       │      openrouter_default_model                                 │              │
 │       │      openrouter_routing_config                                │              │
 │       │      openrouter_guardrails                                    │              │
 │       │    UsageLog                                                   │              │
 │       │      tokens, cost, endpoint                                   │              │
 │       │    Agent                                                      │              │
 │       │      model, systemPrompt, tools                               │              │
 │       │    AgentTask                                                  │              │
 │       │    ChatSession + Message                                      │              │
 │       │                                                                │              │
 │       │  AES-256-GCM: zelfde NEXTAUTH_SECRET door web en daemon       │              │
 │       └───────────────────────────────────────────────────────────┘                │
 │                                                                                      │
 └──────────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      │ HTTPS uitgaand
                                      ▼
 ┌──────────────────────────────────────────────────────────────────────────────────┐
 │                          EXTERNE AI PROVIDERS                                      │
 │                                                                                      │
 │  cocreators-web →                                                                      │
 │    chatgpt.com/backend-api          (pi-ai-adapter OAuth Codex)                    │
 │    api.openai.com/v1                (@ai-sdk/openai API key)                       │
 │    api.anthropic.com/v1             (@ai-sdk/anthropic)                            │
 │    generativelanguage.googleapis.com (@ai-sdk/google)                              │
 │    openrouter.ai/api/v1             (@openrouter/ai-sdk-provider — fallback)      │
 │    api.deepseek.com                 (via createOpenAI baseURL)                     │
 │    api.mistral.ai/v1                (via createOpenAI baseURL)                     │
 │    api.x.ai/v1                      (via createOpenAI baseURL)                     │
 │    api.together.xyz/v1              (via createOpenAI baseURL)                     │
 │    api.moonshot.ai/v1               (via createOpenAI baseURL)                     │
 │    api-inference.huggingface.co/v1  (via createOpenAI baseURL)                     │
 │    api.venice.ai/api/v1             (via createOpenAI baseURL)                     │
 │    <custom baseURL>                 (via custom-openai provider metadata)          │
 │                                                                                      │
 │  cocreatie-daemon →                                                                  │
 │    chatgpt.com/backend-api          (pi-ai streamSimple, Codex)                    │
 │    api.anthropic.com                (pi-ai streamSimple)                           │
 │    generativelanguage.googleapis.com (pi-ai streamSimple)                          │
 │    (geen andere providers, geen OpenRouter fallback)                                │
 └──────────────────────────────────────────────────────────────────────────────────┘
```

## Kernobservaties

1. **Twee gescheiden pad naar de database** — `cocreators-web` via Prisma, `cocreatie-daemon` via sqlite3 CLI shell
2. **Twee gescheiden provider routing implementaties** — geen gedeelde code
3. **De daemon delegeert niet terug naar de web** — volledig standalone, kan ook functioneren zonder web
4. **Claude Code / claude-private buiten de repo** — `bin/cocreatie` heeft een externe CLI dependency voor interactieve modus
5. **De 13MB `claude-engine.js` bundle** is alleen bereikbaar via `bin/cocreatiecli`, niet de primary binary
6. **Browser praat direct met 2 poorten** — 3000 voor normale chat + admin UI, 18800 voor admin chat Socket.IO
