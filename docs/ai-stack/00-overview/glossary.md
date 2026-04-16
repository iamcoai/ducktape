# Glossary — AI Stack Termen

Uitleg van de terminologie die door de rest van deze docs heen gebruikt wordt. Sommige termen hebben COCREATORS‑specifieke betekenissen, andere zijn industriestandaarden.

## Core infrastructuur

**Gateway**
In dit document: het persistente proces dat AI calls beheert en provider/credential logica owned. In de huidige setup zijn er **twee** gateways: de Next.js web app en de aparte `cocreatie-daemon`. In Chris's visie wordt dit één gateway (zie `11-vision/`).

**Daemon**
Een achtergrondproces dat persistent draait. COCREATORS heeft er één: de `cocreatie-daemon` die op port 18800 draait via PM2. Het leeft in `cocreatie-cli/server.js`.

**PM2**
Node.js process manager. Zorgt dat `cocreators-web` en `cocreatie-daemon` blijven draaien, restart bij crash, zero‑downtime reload. Config in `ecosystem.config.js`.

**pi-ai**
Low-level LLM streaming library van Mario Zechner (`@mariozechner/pi-ai`). Biedt transport abstractie voor OpenAI/Anthropic/Google/Codex. COCREATORS gebruikt het op twee plekken:
- `app/src/lib/providers/pi-ai-adapter.ts` — voor OpenAI Codex OAuth path alleen
- `cocreatie-cli/server.js` — als primaire AI library voor de daemon

**pi-agent-core**
Een hoger‑niveau package (`@mariozechner/pi-agent-core`) dat agent loop + state management biedt bovenop `pi-ai`. OpenClaw gebruikt dit. **COCREATORS gebruikt dit niet** (alleen de onderliggende `pi-ai`).

## Provider concepten

**Provider**
Een AI modelaanbieder. Bijvoorbeeld: OpenAI, Anthropic, Google, Mistral, OpenRouter. In COCREATORS's code is een provider een `ProviderDefinition` object in `lib/providers/registry.ts`.

**ProviderDefinition**
Het type dat een provider declareert. Bevat `id`, `name`, `group`, `baseUrl`, `apiType`, `models[]`, `authMethods`, `oauthConfig?`. Zie `01-provider-layer/registry.md`.

**Provider group**
Providers zijn gegroepeerd in `recommended | popular | gateway | more | china | custom`. Wordt gebruikt in UI voor sortering (met name in `/setup` provider picker).

**apiType**
Een enum die bepaalt welke Vercel AI SDK factory wordt gebruikt voor een provider:
- `openai-completions` → `createOpenAI()`
- `openai-responses` → `createOpenAI()` (Responses API)
- `anthropic-messages` → `createAnthropic()`
- `google-generative-ai` → `createGoogleGenerativeAI()`

**OpenAI-compatible**
Een provider die de OpenAI REST API shape volgt en werkt met `createOpenAI({ baseURL })`. Bijvoorbeeld DeepSeek, Mistral, xAI, Together. COCREATORS ondersteunt deze allemaal via één enkel code pad.

**Provider registry**
De lijst van alle bekende providers in `app/src/lib/providers/registry.ts`. Huidige staat: 19 providers, 58 hardcoded modellen (9 april 2026).

## Credential concepten

**Credential**
Een API key of OAuth token die toegang geeft tot een provider. In COCREATORS opgeslagen in de `ProviderConnection` Prisma tabel, encrypted met AES‑256‑GCM.

**ProviderConnection**
De Prisma tabel die credentials opslaat. Eén rij per (user, provider, profileId) combo. Ondersteunt multi‑credential per provider via `priority` en `profileId`. Zie `02-credentials/provider-connection.md`.

**Auth profile / Credential profile**
Een specifieke credential rij. De term "profile" komt van OpenClaw's pattern waar profiles `provider:email` of `provider:default` naming gebruiken. COCREATORS's `ProviderConnection` implementeert dit concept.

**authType**
String veld op `ProviderConnection`: `"api_key" | "oauth" | "token"`. Bepaalt hoe de credential wordt behandeld bij refresh en cooldown logic.

**Cooldown**
Een credential in cooldown wordt tijdelijk overgeslagen door de routing. `cooldownUntil` staat in de DB. Exponential backoff: 1s → 2s → 4s → 8s → 16s → 32s → 60s max (`auth-profiles.ts:96`).

**Credential chain / Credential order**
De volgorde waarin credentials geprobeerd worden voor een specifieke provider. Sortering: eerst OAuth, dan token, dan api_key; binnen elke type oudste `lastUsed` eerst (round-robin). Zie `02-credentials/cooldown-system.md`.

**Multi-credential fallback**
Het pattern waarbij meerdere credentials voor dezelfde provider bestaan en op volgorde geprobeerd worden tot één slaagt. Geïmplementeerd in `resolveProviderCredentialOrder()` in `auth-profiles.ts:31-81`.

## Model concepten

**Model ID**
String in `provider/model-name` formaat, bijvoorbeeld `openai/gpt-4o`, `anthropic/claude-opus-4.6`, `google/gemini-2.5-pro`. De prefix bepaalt de provider. `parseModelId()` in `registry.ts:553` split dit.

**Model definition**
Een `ModelDefinition` object in `registry.ts` met `id`, `name`, `contextWindow`, `maxTokens`, `input` capabilities, `cost` per token type. Per provider is er een lijst.

**Runtime model discovery**
Het pattern waarbij de lijst van modellen **ophaalt wordt** van de provider (via `/v1/models` endpoint) in plaats van hardcoded in code. COCREATORS doet dit alleen voor OpenRouter (`/api/admin/openrouter/models/route.ts`), niet voor directe providers.

**ModelConfig**
De Prisma tabel die per model bijhoudt of het enabled is, of het default is, display name, token limits. Los van de registry. Beheerd via admin UI.

**Model allowlist**
Een lijst van toegestane model IDs per user of per rol. Opgeslagen in `User.aiModelAllowlist` (comma‑separated) of in `AppSettings` onder `openrouter_guardrails`. Gecheckt door `checkGuardrails()` in `openrouter-config.ts`.

**Model fallback chain**
Een lijst van vervangmodellen als het primaire model faalt. **Niet geïmplementeerd** in COCREATORS (enige fallback is intra‑provider credential rotation). OpenClaw heeft dit wel.

## Chat concepten

**AI Chat**
De gebruikers‑chat. Frontend: `useChat` hook uit Vercel AI SDK. Backend: `/api/chat/[id]/stream/route.ts`. Gebruikt `getModelForUser()` voor provider selectie. Wordt door elke ingelogde user gebruikt voor normale AI gesprekken.

**Admin Chat**
De admin‑specifieke chat met tool execution (bash, file edit, dbQuery). Frontend: `components/chat/cocreatie-chat.tsx`. Backend: **niet Next.js** — het is de separate `cocreatie-daemon` op port 18800 via Socket.IO. Alleen voor ADMIN role users.

**Slash command**
Een chat message die begint met `/`. In de Admin Chat worden slash commands afgevangen door `parseSlashCommand()` in `server.js:406` en uitgevoerd via `executeSlashCommand()` (27 commands, `server.js:416-573`).

**Tool**
Een functie die de AI kan aanroepen tijdens het genereren van een antwoord. Voorbeelden: `read_file`, `bash`, `dbQuery`. De Admin Chat daemon heeft 8 tools hardcoded in `server.js:243-252`. De web AI chat gebruikt **geen** tools (pure text generation).

**Tool loop**
De iteratieve cyclus van AI→tool call→tool result→AI. De daemon heeft een max van 10 iteraties (`server.js` in de `io.on('connection')` handler, regel ~669).

**Tool use event**
Socket.IO event dat de frontend toont: `tool_use` (start), `tool_result` (resultaat). Vertaald uit pi-ai's native events door de daemon.

## cocreatie-cli concepten

**cocreatie**
In dit document: zowel de codebase (`cocreatie-cli/`) als het commando (`bin/cocreatie`). Contextafhankelijk. Waar verwarring dreigt, gebruiken we "cocreatie‑cli" voor de codebase en "cocreatie" voor de bash binary.

**cocreatiecli**
De **tweede** bash binary in `cocreatie-cli/bin/cocreatiecli`. Heeft ASCII banner en gebruikt `claude-engine.js` direct in plaats van systeem `claude`. Functioneel bijna identiek aan `bin/cocreatie` maar met drift.

**claude-engine.js**
Het 13MB gebundelde JavaScript bestand in `cocreatie-cli/claude-engine.js`. Een fork van Claude Code v2.1.87 met custom tools. Wordt alleen gebruikt door `bin/cocreatiecli`, niet door `bin/cocreatie`.

**installer.sh**
Het bash script dat `cocreatie /installeer` aanroept. 8 stappen die COCREATORS lokaal installeren: prerequisites, deps, playwright, env, DB, build, PM2, open browser. Zie `05-cocreatie-cli/installer.md`.

**Admin Chat daemon**
Zie boven. Synoniemen: "cocreatie-daemon", "server.js daemon", "port 18800 daemon", "pi-ai daemon".

## Encryption / auth

**AES-256-GCM**
Het encryption algoritme dat wordt gebruikt voor `ProviderConnection.accessToken` en `ProviderConnection.refreshToken`. Implementatie in `app/src/lib/encryption.ts` (web) en een duplicaat in `cocreatie-cli/server.js:38-51` (daemon).

**NEXTAUTH_SECRET**
De master key voor AES‑256‑GCM, gedeeld tussen web app en daemon. Gegenereerd door `installer.sh` als 32 random bytes. Beide processen moeten deze zelfde secret hebben om elkaars credentials te kunnen decrypten.

**NextAuth.js**
De auth library voor de web app (v5). Verantwoordelijk voor sessies, login, OAuth callbacks. Credentials worden door NextAuth beheerd maar **niet** provider credentials — die leven in `ProviderConnection`.

**OAuth flow**
De multi‑step browser redirect die een access token + refresh token oplevert van een provider. COCREATORS ondersteunt OAuth voor OpenAI (Codex) en Google. Implementatie in `/api/auth/provider/[provider]/authorize` en `/callback` routes.

## Guardrails concepten

**Guardrails**
Het veiligheidssysteem dat AI calls blokkeert op basis van regels. Geïmplementeerd in `app/src/lib/openrouter-config.ts`'s `checkGuardrails()`. Regels: per‑role model allowlist, per‑user model allowlist, monthly budget, daily request limit, user.aiEnabled vlag.

**modelAllowlist**
Een lijst van toegestane model IDs. Admin variant (`modelAllowlistAdmin`) en user variant (`modelAllowlistUser`). Plus `User.aiModelAllowlist` per individuele user.

**Daily request limit**
Maximum aantal AI calls per user per dag. Gecontroleerd door `checkGuardrails()` via een count op `UsageLog`.

**Budget (monthly)**
Cost limit per user per maand in USD. Gechecked via `sum(usageLog.cost)` voor deze user deze maand. Per‑user override via `User.aiBudgetOverride`.

**UsageLog**
Prisma tabel die elke AI call bijhoudt: user, model, tokens, cost, latency, endpoint, agent. Wordt gebruikt voor budget tracking en usage analytics in het admin UI.

## Reference projects

**OpenClaw**
Externe Node.js CLI tool (`openclaw@2026.4.2`, installed via homebrew + npm global). Een multi‑channel AI gateway met WhatsApp/Telegram/Discord integraties. **Heeft de provider routing patterns die COCREATORS nodig heeft** (auth profiles, cooldowns, plugin SDK). Zie `10-references/openclaw.md`.

**Open-WebUI**
Externe Python (FastAPI) + Svelte webapp. Self-hosted AI chat UI. **Heeft model agnostic patterns** zonder CLI complexiteit. Zie `10-references/openwebui.md`.

**Ollama**
Lokale LLM runtime. Typisch draait op `localhost:11434` met OpenAI-compatible API op `/v1`. COCREATORS ondersteunt dit **nog niet** (bottleneck #8 in audit). OpenClaw en Open-WebUI hebben het beide first-class.

**LM Studio**
Lokale LLM runtime met OpenAI-compatible server op `localhost:1234/v1`. Alternatief voor Ollama. COCREATORS ondersteunt dit **nog niet**.

## Termen uit Chris's visie

**MKB ondernemer**
Nederlandse kleine/middelgrote ondernemer. Doelgroep voor COCREATORS. Kernidee: zij zijn bang voor terminal/CLI, dus alle dagelijks gebruik moet via browser.

**Reseller**
Een tussenpartij die COCREATORS installeert bij MKB klanten. De reseller gebruikt wel de terminal (via `cocreatie /installeer` of `curl | bash`), de eindklant nooit.

**Self-hosted**
COCREATORS draait op de eigen hardware van de klant — Mac Mini, VPS, Synology. **Niet** in COCREATORS's cloud. Data blijft bij de klant. Dit is een expliciete product keuze.

**Gateway als service**
Het idee dat `cocreatie` een systeem service wordt (launchd op Mac, systemd op Linux) die 24/7 draait. Na `curl | bash` installeren, nooit meer terminal aanraken. Zie `11-vision/target-architecture.md`.
