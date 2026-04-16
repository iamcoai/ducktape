# Master Organogram — Complete AI Stack

Dit is het bird's‑eye overzicht van de hele COCREATORS AI stack zoals hij nu daadwerkelijk staat (9 april 2026). Elke laag wordt apart beschreven in de andere docs; dit is de kaart om te zien waar elk stuk past.

## Het hele plaatje

```
╔══════════════════════════════════════════════════════════════════════════════╗
║                              END USER                                         ║
║                                                                                ║
║       ┌─────────────────┐                      ┌─────────────────┐            ║
║       │  Terminal       │                      │  Browser        │            ║
║       │                 │                      │                 │            ║
║       │  $ cocreatie    │                      │  localhost:3000 │            ║
║       │    /installeer  │                      │                 │            ║
║       │    /status      │                      │  /login         │            ║
║       │    /update      │                      │  /setup         │            ║
║       │    /backup      │                      │  /dashboard     │            ║
║       │                 │                      │  /chat          │            ║
║       └─────────┬───────┘                      │  /admin         │            ║
║                 │                              │  /knowledge     │            ║
║                 │ bash                         │  /projects      │            ║
║                 │ delegates                    │  /crm           │            ║
║                 │ to claude/                   │  /agents        │            ║
║                 │ claude-private               │                 │            ║
║                 │                              └────┬────────────┘            ║
║                 │                                   │                         ║
║                 ▼                                   │                         ║
║  ┌──────────────────────────────┐                  │                         ║
║  │  cocreatie-cli/bin/cocreatie │                  │                         ║
║  │  (bash wrapper, 241 regels)  │                  │                         ║
║  │                              │                  │                         ║
║  │  slash commands:             │                  │                         ║
║  │   /installeer → installer.sh │                  │                         ║
║  │   /status → pm2 + curl       │                  │                         ║
║  │   /update → git + build      │                  │                         ║
║  │   /logs → pm2 logs           │                  │                         ║
║  │   /scrape → curl API         │                  │                         ║
║  │   /backup → cp dev.db        │                  │                         ║
║  │                              │                  │                         ║
║  │  (no args) → system claude   │                  │                         ║
║  │  "prompt" → claude -p ...    │                  │                         ║
║  └─────────────┬────────────────┘                  │                         ║
║                │                                   │                         ║
║                │                                   │                         ║
║  ┌─────────────▼────────────────┐                  │                         ║
║  │  installer.sh (8 stappen)    │                  │                         ║
║  │  [1] node/npm/pm2 check      │                  │                         ║
║  │  [2] npm install             │                  │                         ║
║  │  [3] playwright chromium     │                  │                         ║
║  │  [4] .env generation         │                  │                         ║
║  │  [5] prisma db push          │                  │                         ║
║  │  [6] next build              │                  │                         ║
║  │  [7] pm2 start ecosystem     │─────┐            │                         ║
║  │  [8] open browser /setup     │─────┼────────────┘                         ║
║  └──────────────────────────────┘     │                                      ║
║                                       │                                      ║
╚═══════════════════════════════════════╪══════════════════════════════════════╝
                                        │
                                        ▼ PM2 starts both
 ╔═══════════════════════════════════════════════════════════════════════════╗
 ║                       PM2 Process Manager                                  ║
 ║                                                                             ║
 ║  ┌──────────────────────────────┐   ┌──────────────────────────────┐      ║
 ║  │   cocreators-web  (PM2)          │   │  cocreatie-daemon  (PM2)     │      ║
 ║  │   Next.js 15 @ :3000          │   │  server.js @ :18800           │      ║
 ║  │                               │   │                               │      ║
 ║  │  ┌──────────────────────┐    │   │  Express + Socket.IO          │      ║
 ║  │  │ FRONTEND             │    │   │                               │      ║
 ║  │  │ 79 pages             │    │   │  Leest credentials via        │      ║
 ║  │  │ 97 components        │    │   │   execSync('sqlite3 -json')   │      ║
 ║  │  │                      │    │   │   BYPAST Prisma!               │      ║
 ║  │  │ /setup (745 regels)  │    │   │                               │      ║
 ║  │  │ /admin/ai-provider   │    │   │  3 hardcoded providers:       │      ║
 ║  │  │  tab (1891 regels)   │    │   │   openai → gpt-5.4            │      ║
 ║  │  │ /chat (admin+AI)     │◄───┼───┤   anthropic → claude-sonnet-4 │      ║
 ║  │  └──────────────────────┘    │   │   google → gemini-2.5-flash   │      ║
 ║  │                               │   │                               │      ║
 ║  │  ┌──────────────────────┐    │   │  pi-ai streamSimple()         │      ║
 ║  │  │ BACKEND              │    │   │   (NIET Vercel AI SDK)        │      ║
 ║  │  │ 255 API routes       │    │   │                               │      ║
 ║  │  │                      │    │   │  8 tools:                     │      ║
 ║  │  │ /api/chat/[id]/stream│    │   │   read_file write_file        │      ║
 ║  │  │  → getModelForUser() │    │   │   edit_file bash              │      ║
 ║  │  │  → 19 providers      │    │   │   glob_search grep_search     │      ║
 ║  │  │  → auth-profiles     │    │   │   listFiles dbQuery           │      ║
 ║  │  │  → streaming retry   │    │   │                               │      ║
 ║  │  │  → Vercel AI SDK /   │    │   │  27 slash commands            │      ║
 ║  │  │    pi-ai adapter     │    │   │   (/status /cost /agents ...) │      ║
 ║  │  │                      │    │   │                               │      ║
 ║  │  │ /api/admin/openrouter│    │   │  Tool loop max 10 iteraties   │      ║
 ║  │  │  /models (TTL cache) │    │   │  Auto-compact @ 8000 tokens   │      ║
 ║  │  │                      │    │   │                               │      ║
 ║  │  │ /api/admin/providers │    │   │  Live platform context:       │      ║
 ║  │  │  /connections        │    │   │   SELECT * FROM Project       │      ║
 ║  │  │                      │    │   │   SELECT * FROM Agent         │      ║
 ║  │  │ /api/auth/provider/  │    │   │   SELECT * FROM AgentTask     │      ║
 ║  │  │  [provider]/*        │    │   │   SELECT * FROM KnowledgeFile │      ║
 ║  │  └──────────────────────┘    │   │                               │      ║
 ║  │                               │   │  Health: /api/cocreatie/      │      ║
 ║  │  ┌──────────────────────┐    │   │          health                │      ║
 ║  │  │ LIB                  │    │   └──────────────┬───────────────┘      ║
 ║  │  │ 111 modules          │    │                  │                       ║
 ║  │  │                      │    │                  │                       ║
 ║  │  │ lib/providers/       │    │                  │                       ║
 ║  │  │  registry.ts (579)   │    │                  │                       ║
 ║  │  │  auth-profiles (223) │    │                  │                       ║
 ║  │  │  streaming.ts (193)  │    │                  │                       ║
 ║  │  │  pi-ai-adapter (208) │    │                  │                       ║
 ║  │  │ lib/provider-routing │    │                  │                       ║
 ║  │  │   .ts (109)          │    │                  │                       ║
 ║  │  │                      │    │                  │                       ║
 ║  │  │ lib/wiki/maintainer  │    │                  │                       ║
 ║  │  │ lib/knowledge-query  │    │                  │                       ║
 ║  │  └──────────────────────┘    │                  │                       ║
 ║  └──────────────┬───────────────┘                  │                       ║
 ║                 │                                   │                       ║
 ║                 │ Prisma ORM                        │ sqlite3 CLI           ║
 ║                 │ (encrypted credentials            │ (BYPAST Prisma!)      ║
 ║                 │  AES-256-GCM)                     │ + decrypt handmatig   ║
 ║                 ▼                                   ▼                       ║
 ║     ┌───────────────────────────────────────────────────────────┐          ║
 ║     │              SQLite — app/prisma/dev.db                    │          ║
 ║     │                                                            │          ║
 ║     │   116 Prisma models totaal                                 │          ║
 ║     │                                                            │          ║
 ║     │   AI-stack relevante tabellen:                             │          ║
 ║     │    User            (autheel + aiModelAllowlist)            │          ║
 ║     │    ProviderConnection   (encrypted credentials + cooldowns)│          ║
 ║     │    ModelConfig          (enabled/disabled per model ID)    │          ║
 ║     │    AppSettings          (openrouter_api_key, guardrails)   │          ║
 ║     │    Agent           (AI agent configs)                      │          ║
 ║     │    AgentTask       (agent execution history)               │          ║
 ║     │    UsageLog        (token usage + cost per call)           │          ║
 ║     │    ChatSession          (chat history)                     │          ║
 ║     │    Message              (individual messages)              │          ║
 ║     │                                                            │          ║
 ║     │   AES-256-GCM encryption: NEXTAUTH_SECRET gedeeld door     │          ║
 ║     │    web app en daemon (zelfde decrypt key)                  │          ║
 ║     └────────────────────────────────────────────────────────────┘          ║
 ║                                                                              ║
 ╚══════════════════════════════════════════════════════════════════════════════╝
                                        │
                                        │ HTTPS uitgaand
                                        ▼
  ┌────────────────────────────────────────────────────────────────────────┐
  │                   EXTERNE AI PROVIDERS                                  │
  │                                                                          │
  │  cocreators-web (Next.js) →                                                │
  │    chatgpt.com/backend-api          via pi-ai-adapter OAuth Codex       │
  │    api.openai.com/v1                via @ai-sdk/openai API key          │
  │    api.anthropic.com/v1             via @ai-sdk/anthropic               │
  │    generativelanguage.googleapis.com via @ai-sdk/google                 │
  │    openrouter.ai/api/v1             via @openrouter/ai-sdk-provider     │
  │    + 14 andere (DeepSeek, Mistral, xAI, Together, Moonshot, ...)        │
  │       allemaal via createOpenAI({ baseURL }) (OpenAI-compatible API)    │
  │                                                                          │
  │  cocreatie-daemon (server.js) →                                          │
  │    chatgpt.com/backend-api          via pi-ai streamSimple (Codex)      │
  │    api.anthropic.com                via pi-ai streamSimple              │
  │    generativelanguage.googleapis.com via pi-ai streamSimple              │
  │    (GEEN andere providers, geen OpenRouter fallback)                     │
  └────────────────────────────────────────────────────────────────────────┘
```

## Hoe te lezen

De diagram heeft 4 horizontale lagen van boven naar beneden:

1. **End User** — mensen, twee ingangen (terminal + browser)
2. **CLI orchestration** — `bin/cocreatie` en `installer.sh`, alleen terminal‑zijde
3. **PM2 Process Manager** — de twee daadwerkelijke draaiende processen (`cocreators-web` + `cocreatie-daemon`)
4. **SQLite database** — gedeelde staat tussen web en daemon, maar met **verschillende toegangspaden**
5. **Externe AI providers** — uitgaand verkeer

En twee kolommen binnen het PM2 blok:
- **Links**: `cocreators-web` — Next.js, volledige provider routing, 19 providers, encryptie, Prisma
- **Rechts**: `cocreatie-daemon` — aparte Node process, hardcoded 3 providers, shell uit naar `sqlite3` CLI

## Kritieke observaties

1. **Twee gescheiden provider routing implementaties** — web app en daemon delen **geen enkele code**. De daemon is een gekloonde, sterk vereenvoudigde versie van de web‑side routing. Zie `09-audit/bottlenecks.md` voor de impact.

2. **Daemon bypast Prisma** — `server.js` leest credentials via `execSync('sqlite3 -json')` in plaats van de Prisma client te gebruiken. Dit werkt alleen met SQLite in local dev. In Docker (Postgres) valt het terug op env vars (zie `ecosystem.config.js:38-42`).

3. **cocreatie CLI delegateert** — `bin/cocreatie` met zonder args voert `claude-private` of `claude` uit (systeem binary, niet in de repo). Als die niet geïnstalleerd is, werkt de interactieve AI modus van de CLI niet. Er is een **tweede** binary `bin/cocreatiecli` die WEL de bundled `claude-engine.js` (13MB) gebruikt. Deze twee zijn inconsistent.

4. **Installer‑flow stopt bij browser** — `installer.sh` stap 8 opent de browser op `/setup`. De daadwerkelijke provider + model selectie gebeurt in de **browser**, niet in de CLI. De CLI doet geen provider/model setup.

5. **Geen Ollama / self‑hosted providers** — `registry.ts` heeft 19 providers maar geen Ollama, LM Studio, of generieke local endpoint. Een Mac Mini op het LAN met Gemma 4 via Ollama kan nu niet worden aangesloten zonder code change.

6. **Runtime model discovery alleen voor OpenRouter** — `/api/admin/openrouter/models/route.ts` haalt `/v1/models` van OpenRouter op met een TTL cache. Voor directe providers (OpenAI, Anthropic, Google) zijn de 58 modellen in `registry.ts` hardcoded — nieuwe modellen moeten handmatig worden toegevoegd.

7. **3 gedupliceerde pricing tables** — zie `09-audit/bottlenecks.md` bottleneck #1.

## Snelle referentie per laag

| Laag | Waar gedocumenteerd |
|---|---|
| cocreatie‑cli bash wrapper + installer | `05-cocreatie-cli/` |
| Admin Chat daemon (server.js) | `05-cocreatie-cli/server-daemon.md` |
| Next.js web app provider routing | `01-provider-layer/` |
| Credential rotation en cooldowns | `02-credentials/` |
| Model catalog en discovery | `03-models/` |
| Admin UI voor provider beheer | `07-admin-ui/` |
| /setup onboarding | `06-onboarding/` |
| Web AI chat pipeline | `04-chat-paths/ai-chat-web.md` |
| Admin daemon chat pipeline | `04-chat-paths/admin-chat-daemon.md` |
| Visuele diagrammen per flow | `08-organograms/` |
