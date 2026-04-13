# Divergence — Waar de twee chat paths uit elkaar lopen

Een expliciete mapping van **welke features wel in welk pad bestaan**, en de **impact** van deze gaps.

## Feature matrix

| Feature | Web AI Chat | Admin Chat Daemon | Impact bij divergentie |
|---|---|---|---|
| **Aantal providers** | 14 | 3 | Daemon kan geen DeepSeek/Mistral/xAI gebruiken |
| **Aantal modellen** | 58 + OpenRouter runtime | 3 hardcoded (1 per provider) | Admin kan in daemon geen model kiezen |
| **Provider routing code** | `getModelForUser()` → 109 regels | `createPiAiModel()` → 57 regels | Twee codebases om synced te houden |
| **Credential chain rotation** | ✅ via `auth-profiles.ts` | ❌ eerste active connection | Cooldowns werken niet voor daemon |
| **OAuth refresh** | ✅ automatisch | ❌ geen refresh | Expired OAuth → daemon faalt |
| **Cooldowns bij fouten** | ✅ exponential backoff 1-60s | ❌ geen cooldown | Daemon kan in loop tegen rate-limited provider blijven hameren |
| **Retry logic** | ⚠️ Streaming.ts heeft, maar getModelForUser niet | ❌ geen retry | Transient errors = direct fail |
| **Fallback naar OpenRouter** | ✅ als alle direct credentials falen | ❌ geen OpenRouter | Daemon stopt bij 3 provider failures |
| **Custom baseUrl via metadata** | ✅ via credential metadata JSON | ❌ baseUrl is per model hardcoded | Daemon kan Mac Mini / Ollama niet bereiken |
| **Guardrails check** | ✅ `checkGuardrails()` aangeroepen | ❌ geen check | Admin chat omzeilt alle limits |
| **User allowlist check** | ✅ | ❌ | Admin kan elk model gebruiken via daemon |
| **Budget enforcement** | ✅ global + per-user | ❌ | Admin chat costs zijn invisible voor budget |
| **Daily request limit** | ✅ | ❌ | Geen limit op admin chat |
| **UsageLog cost tracking** | ✅ in onFinish callback | ❌ geen INSERT | Admin chat usage is niet zichtbaar in analytics |
| **Model selector UI** | ✅ per chat session | ❌ hardcoded per provider | Admin ziet geen dropdown |
| **Chat history persistence** | ✅ ChatSession + Message Prisma rijen | ❌ in-memory per socket | Admin chat history verdwijnt bij daemon restart |
| **Knowledge injection** | ✅ queryKnowledgeForAgent + @mention | ❌ geen knowledge context | Admin chat weet niets van de knowledge base automatisch |
| **Tool execution** | ❌ geen tools | ✅ 8 tools (read/write/edit/bash/glob/grep/ls/dbQuery) | Web chat kan geen files aanraken |
| **Slash commands** | ❌ (alleen UI-level) | ✅ 27 commands | Web chat heeft geen `/status`, `/cost`, etc. |
| **Session compaction** | ❌ (stream is pure) | ✅ auto-compact bij 8000 tokens | Long daemon sessions blijven beheersbaar |
| **Platform context injection** | ❌ | ✅ live DB snapshot per message | Daemon AI weet realtime staat van projecten/agents/taken |
| **Prisma client access** | ✅ via @/lib/prisma | ❌ execSync naar sqlite3 CLI | Daemon werkt alleen met SQLite |
| **Encryption impl** | `lib/encryption.ts` | `server.js:38-51` duplicaat | Twee places to maintain |
| **Rate limiting (429) handling** | ✅ skip credential, mark error | ❌ geen detection | 429 → stream crash |
| **Auth error (401/403) handling** | ✅ skip credential | ❌ geen detection | 401 → stream crash |
| **Session stickiness** | ❌ (OpenClaw heeft dit wel) | ❌ | Provider cache wordt niet warm gehouden |
| **Abort / cancel support** | ⚠️ via useChat stop() maar niet altijd | ✅ via socket.emit('abort') | Daemon iets rijker qua cancel |

## Concrete voorbeelden van de impact

### Scenario 1: user maakt agent met DeepSeek model

**Setup**: Admin heeft een DeepSeek API key toegevoegd via `/admin`. Agent wordt gemaakt met `model: "deepseek/deepseek-chat"`.

**Web agent execute**:
- `getModelForUser(userId, "deepseek/deepseek-chat")` → registry lookup → `createOpenAI({ apiKey, baseURL: "https://api.deepseek.com" })` → werkt
- Agent response komt terug, usage gelogged

**Admin chat "voer agent uit" via daemon**:
- Als admin een user vraag stelt die de AI naar de agent delegate route, hangt het af van of de tool chain van de daemon de web API route aanroept (`/api/agents/[id]/execute`) — dan werkt het wel
- Maar als admin **zelf** direct met DeepSeek wil praten in de daemon: onmogelijk, daemon kent alleen 3 providers

**Resultaat**: user vraag gaat via de juiste route (web agent execute), dus de impact is beperkt tot "admin chat kan niet direct met niet-registered providers praten".

### Scenario 2: Anthropic billing failure

**Setup**: Anthropic credit balance is 0. API returnt 402 Payment Required of "insufficient credits".

**Web AI chat**:
- `getModelForUser` probeert Anthropic → fails with error containing "credits"
- Streaming.ts classificeert niet specifiek (geen "rate" / "invalid" / "unauthorized" match), maar wel als non-auth transient
- Retry loop doet sleep + retry → nog steeds faalt
- Na maxRetries: `markCredentialError` → cooldown 60s (cap) → skip
- OpenRouter fallback probeert → **werkt** want OpenRouter heeft eigen credit
- User krijgt antwoord, mag niet meer direct Anthropic maar wel via OpenRouter

**Admin chat daemon**:
- `createPiAiModel` returnt Anthropic config
- `streamSimple` wordt aangeroepen → pi-ai doet de call
- Anthropic returnt error
- Stream event type 'error' → socket emit error → user ziet error
- **Geen fallback** — daemon heeft geen OpenRouter support
- Admin moet wachten of manually switchen naar Google of OpenAI

**Impact**: daemon heeft geen resilience tegen billing failures.

### Scenario 3: Gebruiker reset admin chat na server restart

**Web AI chat**: chats staan in `ChatSession` + `Message` Prisma rijen. Na restart: volledige history beschikbaar.

**Admin chat daemon**: berichten staan in de Socket.IO in-memory context van de connection. Bij disconnect/reconnect: **alles weg**. Geen persistence.

**Impact**: admin kan geen lange-lopende gesprekken voeren. Als de browser tab crashed, alles weg.

### Scenario 4: OpenAI OAuth token expired

**Setup**: user heeft OAuth connected 2 dagen geleden, token is expired.

**Web**:
- `getDecryptedCredential` detecteert OAuth + `conn.expiresAt` < now
- Roept `refreshOAuthToken` aan
- Nieuwe access token opgehaald, DB update
- Stream call met nieuwe token → werkt

**Daemon**:
- `getProviderConnection` doet `SELECT ... LIMIT 1` → krijgt de encrypted access token
- Decrypt → **oude expired token**
- `streamSimple` met oude token → OpenAI returnt 401
- Error, stream crash, geen refresh, geen recovery

**Impact**: admin moet elke 1-2 uur manueel disconnecten en reconnecten om daemon te laten werken. Frictie.

## Waarom zijn er geen edge cases dekkend?

De daemon werd gebouwd als "snelle port uit OpenClaw pattern" maar implementeert slechts de **happy path**:

1. Er is een active connection voor een van de 3 providers
2. Het token is geldig (OAuth niet expired, API key niet ingetrokken)
3. De provider is niet rate-limited
4. De provider heeft credit/quota

Elke edge case die de web app wel handlet, mist in de daemon.

## De wortel van het probleem

Er zijn **geen shared libraries** tussen `app/src/` (Next.js web) en `cocreatie-cli/` (daemon). Ze zijn aparte Node.js packages met eigen `node_modules`:

- `app/node_modules/@ai-sdk/openai`, `@ai-sdk/anthropic`, `@ai-sdk/google`, `@openrouter/ai-sdk-provider`, `@mariozechner/pi-ai`, `ai` (Vercel AI SDK)
- `cocreatie-cli/node_modules/@ai-sdk/openai`, `@ai-sdk/anthropic`, `@ai-sdk/google`, `@mariozechner/pi-ai` (geen Vercel AI SDK)

Elke file in `app/src/lib/providers/` zou theoretisch naar `cocreatie-cli/` geïmporteerd kunnen worden, maar:
- TypeScript compilation is apart
- `@/lib/prisma` alias werkt alleen in het Next.js project
- De Prisma client moet opnieuw gegenereerd worden voor de daemon

Dit betekent dat code sharing niet-triviaal is. De "lazy" oplossing was om alles te dupliceren.

## De correcte oplossing

Drie opties, in volgorde van effort:

### Optie 1: Daemon verhuizen naar Next.js API route

Elimineer de daemon volledig. `server.js` functionaliteit wordt verplaatst naar `/api/admin/chat/stream/route.ts`. Socket.IO wordt vervangen door Next.js streaming response (SSE of Vercel AI Data Stream). `cocreatie-chat.tsx` gaat `useChat` gebruiken in plaats van Socket.IO.

**Voordelen**:
- Eén proces, één codebase
- Alle provider routing direct gedeeld
- Prisma client direct beschikbaar
- Guardrails gratis erbij
- Geen sync problem meer

**Nadelen**:
- Tool execution (bash, file write) in een Next.js API route is **risicovol** vanuit security perspectief (CSP, server isolation). Requires extra care.
- Lange-lopende tool loops moeten goed werken met Next.js streaming response timeouts.

### Optie 2: Shared library via npm workspace

Maak een `packages/ai-stack/` folder met de shared code (providers, auth-profiles, encryption). Beide `app/` en `cocreatie-cli/` consumen deze als lokale workspace dependency.

**Voordelen**:
- Daemon blijft bestaan als apart proces (voor tool isolation)
- Provider logic gedeeld
- Prisma client is lastiger maar oplosbaar via workspace

**Nadelen**:
- npm workspaces setup werk
- Prisma generatie voor twee packages
- Meer complexiteit in build

### Optie 3: Daemon roept web API aan

Daemon heeft geen eigen provider routing meer. Bij elke message roept hij `POST http://localhost:3000/api/cocreatie/internal-chat` aan. De web API doet de provider selectie, calling, tool dispatching.

**Voordelen**:
- Minimale change aan daemon code
- Web API is single source of truth
- Tools kunnen in de daemon blijven voor security isolation

**Nadelen**:
- Extra latency (daemon → HTTP → web → provider)
- Circular dependency aanvoelend (web → daemon → web)
- Tool loop in de daemon moet nog steeds bestaan

## Chris's vision verhouding

Zie `../11-vision/target-architecture.md`. In de vision wordt de daemon vervangen door een Gateway pattern waar de web app **is** de gateway. Dit is optie 1 hierboven.

## Cross-reference

- Web chat details: `ai-chat-web.md`
- Daemon details: `admin-chat-daemon.md`
- cocreatie-cli complete picture: `../05-cocreatie-cli/`
- Audit bottleneck #2: `../09-audit/bottlenecks.md`
- Target state: `../11-vision/target-architecture.md`
