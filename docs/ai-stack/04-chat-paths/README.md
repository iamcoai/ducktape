# Chat Paths

COCREATORS heeft **twee volledig gescheiden chat backends**. Dit document legt uit wat ze zijn, hoe ze verschillen, en waarom deze splitsing bestaat.

## De twee paden

### Pad 1: AI Chat (web-native)

```
User Browser
  ↓ POST /api/chat/[id]/stream
Next.js API route
  ↓ getModelForUser()
Provider routing layer (19 providers)
  ↓ streamText() of pi-ai-adapter
External provider (Anthropic/OpenAI/Google/etc.)
  ↓ Vercel AI Data Stream
Browser (useChat hook)
```

**File**: `app/src/app/api/chat/[id]/stream/route.ts`
**Component**: `useChat` hook uit Vercel AI SDK, via normale chat UI
**Tools**: geen (pure text generation)
**Providers**: alle 14 uit registry + OpenRouter fallback
**Gebruikers**: elke ingelogde user

Gedocumenteerd in `ai-chat-web.md`.

### Pad 2: Admin Chat (daemon-based)

```
Admin Browser
  ↓ Socket.IO ws://localhost:18800
cocreatie-daemon (Node.js, Express + Socket.IO)
  ↓ getProviderConnection() via execSync sqlite3
  ↓ createPiAiModel() (hardcoded switch)
  ↓ pi-ai streamSimple() met tool loop
External provider (OpenAI Codex / Anthropic / Google)
  ↓ Socket.IO events (text, tool_use, tool_result, done)
Browser (cocreatie-chat.tsx)
```

**File**: `cocreatie-cli/server.js` (813 regels)
**Component**: `app/src/components/chat/cocreatie-chat.tsx` met Socket.IO client
**Tools**: 8 (read_file, write_file, edit_file, bash, glob, grep, listFiles, dbQuery)
**Providers**: alleen 3 hardcoded (OpenAI Codex, Anthropic, Google)
**Gebruikers**: alleen ADMIN role

Gedocumenteerd in `admin-chat-daemon.md`.

## Gescheiden op elk niveau

| Aspect | AI Chat (web) | Admin Chat (daemon) |
|---|---|---|
| **Proces** | `cocreators-web` PM2 process | `cocreatie-daemon` PM2 process |
| **Poort** | 3000 | 18800 |
| **Transport** | HTTP + Vercel AI Data Stream | Socket.IO WebSocket |
| **Framework** | Next.js 15 App Router | Express + socket.io |
| **AI library** | Vercel AI SDK + `@ai-sdk/*` packages + pi-ai voor Codex | pi-ai `streamSimple` voor alles |
| **Provider routing** | `getModelForUser()` uit `lib/provider-routing.ts` met 19 providers | `createPiAiModel()` hardcoded switch met 3 providers |
| **Credential access** | Prisma client + `auth-profiles.ts` | `execSync('sqlite3 -json ...')` + inline decrypt |
| **Multi-credential rotation** | ✅ (priority, cooldowns, lastUsed) | ❌ (alleen eerste actieve connection) |
| **OAuth refresh** | ✅ automatisch bij expiry | ❌ geen refresh support |
| **Guardrails** | ✅ `checkGuardrails()` aangeroepen | ❌ geen check |
| **Tools** | Geen (text only) | 8 tools: read/write/edit/bash/glob/grep/ls/dbQuery |
| **Tool loop** | N/A | Max 10 iteraties, auto-compact @ 8000 tokens |
| **Slash commands** | Beperkt (UI features) | 27 slash commands (`/status`, `/cost`, `/agents`, etc.) |
| **Chat history** | Prisma `ChatSession` + `Message` | In-memory per socket connection |
| **Model selection** | Per message via body, persisted op `ChatSession.model` | Wordt genegeerd — hardcoded per provider |
| **Access control** | Elke logged in user | Alleen ADMIN via UI constraint |
| **Encryption impl** | `lib/encryption.ts` | `server.js:38-51` (duplicaat) |

## Gedeelde state

Ondanks de gescheiden code:

- **Zelfde SQLite database** (`app/prisma/dev.db`)
- **Zelfde `ProviderConnection` rijen** — beide lezen uit dezelfde tabel
- **Zelfde `NEXTAUTH_SECRET`** voor encryption/decryption
- **Zelfde admin user** — wordt geauthenticeerd via NextAuth op het web, daemon trust dat de verbinding van een admin komt op basis van socket origin

**Gevolg**: als admin in het web een OpenAI credential toevoegt, kan de daemon die meteen lezen (volgende message). Maar alleen als de daemon's switch op `"openai"` hem kan mappen naar zijn hardcoded model.

## Waarom bestaat deze splitsing?

Historische redenen (afgeleid uit CLAUDE.md en file naming):

1. **OpenClaw origine** — de daemon is geport van OpenClaw's pattern (`cocreatie-cli/server.js` staat bekend als "admin chat daemon, using pi-ai same library as OpenClaw"). OpenClaw is een standalone Node.js CLI die via een daemon met de frontend praat. Het was simpeler om dit pattern 1:1 over te nemen dan om het volledig in Next.js te integreren.

2. **Tool execution** — de daemon heeft shell access, file edit, DB queries. Die dingen zijn lastig om veilig in Next.js API routes te doen (sandbox concerns). Een aparte daemon met expliciete tools is cleaner vanuit security perspectief.

3. **Claude Code parity** — de daemon imiteert de Claude Code CLI ervaring (slash commands, tool calls met approval, bash execution). Dit pattern komt uit de Paperclip / Claude Code reference repos.

4. **Persistent process voordeel** — voor slash commands zoals `/agents` (query DB), `/cost` (aggregate usage), etc. is het handig om een persistent proces te hebben dat live context kan meegeven. De daemon injecteert bij elke message een "platform snapshot" in de system prompt.

## Waarom dit een probleem is (audit bottleneck #2)

De splitsing heeft veel kosten:

### 1. Code duplicatie

- Provider routing: twee implementaties
- Encryption: twee implementaties (met subtiele verschillen in fallback secrets)
- Model config: web weet van ModelConfig tabel, daemon niet
- Credential handling: web heeft auth-profiles, daemon heeft geen cooldowns

### 2. Sync drift

Als developer X de provider routing update (bv. voegt DeepSeek toe), vergeet X de daemon te updaten. Daemon werkt nog met oude 3-provider set. Admin verwacht DeepSeek te kunnen gebruiken in admin chat → faalt.

### 3. Inconsistent gedrag

Dezelfde model naam (`anthropic/claude-sonnet-4`) gebruikt in web chat en admin chat kan:
- **Web**: credential chain, retry, fallback → werkt
- **Daemon**: eerste active connection, geen retry → faalt bij fout

Admin krijgt een inconsistent idee van wat werkt.

### 4. Inconsistent tracking

- Web calls gaan naar `UsageLog` via guardrails en cost calculation
- Daemon calls: onbekend of `UsageLog` wordt geschreven. Het is niet duidelijk in de daemon code dat cost wordt bijgehouden.

Dus admin chat costs zijn **niet** meegeteld in het maandelijkse budget. Admin kan effectief ongelimiteerd AI calls doen via admin chat.

### 5. Security implications

- Daemon heeft **shell access** (bash tool) en **file write** (write_file, edit_file)
- Daemon doet **geen guardrails check**
- Daemon vertrouwt dat client === admin (geen explicit auth check op socket)
- Iedereen die kan praten met de daemon op port 18800 kan bash commands draaien

In production zou dit moeten achter een reverse proxy of authentication layer. In dev is het unauth'd op localhost.

### 6. Doubled maintenance burden

Bij elke provider upgrade, elke AI SDK upgrade, elke encryption verandering, elke model catalog update: **twee** codebases om bij te werken.

## Cross-references

- Web chat pipeline: `ai-chat-web.md`
- Daemon chat pipeline: `admin-chat-daemon.md`
- Waar de code daadwerkelijk uiteenloopt: `divergence.md`
- Audit bottleneck: `../09-audit/bottlenecks.md` #2
- Vision om dit op te lossen: `../11-vision/target-architecture.md`
- cocreatie-cli daemon details: `../05-cocreatie-cli/server-daemon.md`
