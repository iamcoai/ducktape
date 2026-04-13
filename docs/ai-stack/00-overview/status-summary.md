# Status Summary — 1-pagina snapshot

Kort overzicht van de huidige staat van de AI stack. Voor diepgang: zie de andere folders.

## Feitelijke cijfers (9 april 2026)

### Provider layer
- **19** providers in `lib/providers/registry.ts`
- **58** hardcoded model IDs verdeeld over die providers
- **0** Ollama / LM Studio / generic local endpoint support (niet in registry)
- **3** apiType enum waardes: `openai-completions`, `anthropic-messages`, `google-generative-ai`
- **5** provider groups: `recommended`, `popular`, `gateway`, `more`, `china`, `custom`

### Chat paden
- **2** volledig gescheiden chat backends:
  - `/api/chat/[id]/stream` in Next.js — 19 providers via `getModelForUser()`
  - `cocreatie-daemon` op port 18800 — 3 hardcoded providers via `createPiAiModel()`

### cocreatie-cli
- **2** bash binaries (`cocreatie` + `cocreatiecli`) met overlap maar drift
- **1** installer.sh met **8** stappen
- **1** daemon (`server.js`) met **813** regels
- **1** bundled Claude Code fork (`claude-engine.js`) van **13 MB**
- **8** tools in de daemon: read/write/edit/bash/glob/grep/ls/dbQuery
- **27** slash commands in de daemon
- **0** gedeelde code met de web app's provider routing

### Admin UI
- `app/src/app/admin/ai-provider-tab.tsx` = **1891** regels
- **7** secties: DirectProviders, Connections, Models, Routing, Usage, Guardrails, UserAccess
- **17** API routes onder `/api/admin/`
- **1** runtime model discovery endpoint (`/api/admin/openrouter/models/route.ts` met 5‑minuten TTL cache) — alleen voor OpenRouter

### Onboarding
- `/setup/page.tsx` = **745** regels, **5** stappen: account → provider → team → scrape → complete
- **11** onboarding wizard componenten in `components/onboarding/`
- **25** branche templates in `lib/branch-templates.ts`

### Credentials
- **1** Prisma model voor credentials: `ProviderConnection` (regels 545-576 in schema.prisma)
- **1** encryption implementatie: AES-256-GCM in `lib/encryption.ts`
- **1** dubbele encryption implementatie in `cocreatie-cli/server.js:38-51`
- **1** multi-credential rotation systeem in `lib/providers/auth-profiles.ts` (223 regels)
- **Exponential backoff cooldown**: 1s → 2s → 4s → 8s → 16s → 32s → max 60s
- **OAuth refresh buffer**: 5 minuten voor expiry

### Dependencies
- `@ai-sdk/openai ^1.3.22`
- `@ai-sdk/anthropic ^3.0.64`
- `@ai-sdk/google ^3.0.53`
- `@openrouter/ai-sdk-provider ^0.4.3`
- `@mariozechner/pi-ai ^0.64.0`
- `ai ^6.0.142` (Vercel AI SDK)

## Wat werkt goed

✅ **Multi-credential rotation** met priority, cooldowns, exponential backoff — `auth-profiles.ts` is battle-ready
✅ **Encryption** — AES-256-GCM met shared `NEXTAUTH_SECRET`, veilig
✅ **OpenAI-compatible pattern** — DeepSeek, Mistral, xAI, Together, etc. werken allemaal via één `createOpenAI({ baseURL })` pad
✅ **OpenRouter fallback** — als alle directe credentials falen gaat het automatisch naar OpenRouter
✅ **Admin UI is rijk** — 7 secties met usage, guardrails, user access controls
✅ **Runtime OpenRouter model discovery** — 5-minuten TTL cache, auto-sync
✅ **Model selector grouped by provider** met dots, zoekbaar, DB-backed
✅ **Per-user model allowlist + budget + daily request limit** via guardrails

## Wat niet werkt / is onaf

❌ **Pricing tables 3× gedupliceerd** — `heartbeat-service.ts:128`, `agents/[id]/execute/route.ts:133`, `registry.ts` cost objects. Updates kunnen uit sync raken.
❌ **Daemon en web delen geen provider code** — daemon heeft eigen hardcoded 3 providers met eigen `createPiAiModel()` switch, bypast Prisma
❌ **Geen Ollama / LM Studio / self-hosted endpoints** — Mac Mini met Gemma 4 op LAN kan niet worden aangesloten
❌ **Runtime model discovery alleen voor OpenRouter** — 58 modellen in directe provider catalogs hardcoded
❌ **Geen cross-model fallback chain** — alleen intra-provider credential rotation, geen `primary → fallback → fallback2` pattern
❌ **OpenAI dual-auth special case** in `provider-routing.ts:62-64` — hardcoded `if (providerId === 'openai' ...)`
❌ **OAuth provider whitelist hardcoded** — `authorize/route.ts:11` heeft `VALID_PROVIDERS = ['openai', 'google']`
❌ **Schema defaults op OpenAI** — `ChatSession.model @default("openai/gpt-4o")`, `Agent.model @default("openai/gpt-4o")`
❌ **Twee cocreatie binaries die drift hebben** — `cocreatie` vs `cocreatiecli`, verschillende engines
❌ **CLI delegeert aan externe `claude` binary** — niet self-contained, breekt als user geen Claude CLI heeft
❌ **Daemon `/model` en `/onboarding` slash commands zijn stubs** — pass through naar AI, doen niets
❌ **Support chat hardcoded op Google Gemini** — `api/support/chat/route.ts:17` `SUPPORT_MODEL = 'google/gemini-2.0-flash-001'`
❌ **Geen billing vs rate-limit cooldown differentiatie** — alle errors zelfde korte backoff
❌ **Geen session stickiness** voor provider cache warming
❌ **Daemon sqlite3 shell-exec** in plaats van Prisma client — fragiel + SQL injection risico

## AI Agnostic Score: **6 / 10**

Zie `09-audit/ai-agnostic-score.md` voor details.

**Sterke punten**: multi-credential rotation, OpenAI-compatible pattern, OpenRouter fallback, rijke admin UI, encryption, runtime discovery (OpenRouter only), per-user guardrails.

**Zwakke punten**: hardcoded model catalogs voor direct providers, geen self-hosted support, gesplitste daemon/web codebases, pricing dup, OpenAI special cases, hardcoded schema defaults, CLI externe dependency.

## Datum van deze snapshot

9 april 2026. Reviseer wanneer provider layer, credentials, of chat paden wijzigen.

## Volgende stappen die bekend zijn

- **Bottleneck fixes**: zie `09-audit/bottlenecks.md` voor de 7 geïdentificeerde problemen met prioritering
- **Vision**: zie `11-vision/` voor de doelstaat en de gap
- **Geen implementatie loopt op dit moment** — deze docs zijn de feitelijke huidige staat op 9 april 2026
