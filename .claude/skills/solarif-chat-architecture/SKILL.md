---
name: solarif-chat-architecture
description: Complete reference for SOLARIF's dual chat system — AI Chat (Vercel AI SDK + 40+ providers + OpenRouter) and Admin Chat (pi-ai daemon + Socket.IO + workspace tools). Use this skill whenever working on chat features, provider routing, streaming, the Admin Chat daemon, or debugging chat issues. Also use when the user asks about how chat works, how providers are connected, or how the two chat modes differ.
---

# SOLARIF Chat Architecture

SOLARIF has two distinct chat interfaces sharing one UI, toggled via buttons in the chat header. Understanding when to use which path — and how each works end-to-end — prevents debugging in the wrong layer.

## Two Chat Modes

| | AI Chat | Admin Chat |
|---|---------|---------------|
| **Purpose** | General AI conversation | AI workspace assistant with full tool access |
| **Protocol** | HTTP streaming (Vercel AI SDK data stream) | WebSocket (Socket.IO) |
| **Backend** | Next.js API route (`/api/chat/[id]/stream`) | Admin Chat daemon (Node.js on port 18800) |
| **AI Library** | Vercel AI SDK `streamText()` + pi-ai adapter | pi-ai `streamSimple()` directly |
| **Frontend Hook** | `useChat` from `@ai-sdk/react` | Custom Socket.IO client |
| **Tools** | None (text-only chat) | 8 workspace tools (readFile, writeFile, editFile, bash, glob, grep, listFiles, dbQuery) |
| **Toggle** | "AI Chat" button (MessageSquare icon) | "Admin Chat" button (Terminal icon) |

## Architecture Diagram

```
Browser (React)
├── AI Chat mode
│   ├── useChat hook (@ai-sdk/react)
│   ├── POST /api/chat/{sessionId}/stream
│   │   ├── OpenAI OAuth → pi-ai adapter → chatgpt.com/backend-api
│   │   ├── Anthropic/Google/DeepSeek/etc → Vercel AI SDK streamText()
│   │   └── Fallback → OpenRouter
│   └── Response: Vercel AI data stream (0:"text"\n)
│
└── Admin Chat mode
    ├── Socket.IO client → ws://localhost:18800
    ├── Events: text, tool_use, tool_result, done, error, aborted
    └── Daemon: cocreatie-cli/server.js (pi-ai + 8 tools)
```

---

## AI Chat — Detailed Flow

### Frontend
- **Component:** `app/src/app/chat/[sessionId]/page.tsx`
- **Hook:** `useChat` from `@ai-sdk/react` with `api: /api/chat/${sessionId}/stream`
- **State:** `chatMode === 'ai'` renders the standard chat UI
- **Error recovery:** `chatKey` state forces `useChat` to remount after errors via `onError` callback
- **Model selector:** Dynamic from `/api/models` endpoint, falls back to hardcoded `FALLBACK_MODELS`

### API Route
- **File:** `app/src/app/api/chat/[id]/stream/route.ts`
- **Flow:**
  1. Auth check via `auth()` (NextAuth v5)
  2. Session lookup + dev mode fallback
  3. Save user message to DB
  4. Inject @mentioned documents (up to 20K chars)
  5. Build orchestrator context (available specialist agents)
  6. **Provider routing** (see below)
  7. Stream response back
  8. `onFinish`: save assistant message, check for `[DELEGATE:agentId]` tags, log usage

### Provider Routing

The routing for AI Chat has three paths, checked in order:

#### Path 1: OpenAI Codex OAuth (pi-ai)
- **When:** Provider is `openai` AND credential `authType === 'oauth'`
- **Why:** OpenAI OAuth tokens from `loginOpenAICodex()` only work on `chatgpt.com/backend-api`, NOT on `api.openai.com`
- **How:** `streamCodexResponse()` in `app/src/lib/providers/pi-ai-adapter.ts`
  - Creates pi-ai Model with `api: "openai-codex-responses"`, `baseUrl: "https://chatgpt.com/backend-api"`
  - Maps model IDs: `gpt-4o` becomes `gpt-5.4` (Codex-specific, from OpenClaw)
  - Streams via `streamSimple()` from `@mariozechner/pi-ai`
  - Converts pi-ai events (`text_delta`) to Vercel AI SDK data stream format (`0:"text"\n`)
  - Returns raw `Response` object directly (bypasses `streamText`)

#### Path 2: Direct Provider (Vercel AI SDK)
- **When:** User has active `ProviderConnection` for the model's provider
- **How:** `getModelForUser()` in `app/src/lib/provider-routing.ts`
  - Queries `resolveProviderCredentialOrder()` — sorted by priority, filtered by eligibility
  - Decrypts credential, creates AI SDK model instance:
    - OpenAI API keys: `createOpenAI({ apiKey, baseURL: "https://api.openai.com/v1" })`
    - Anthropic: `createAnthropic({ apiKey })`
    - Google: `createGoogleGenerativeAI({ apiKey })`
    - DeepSeek/Mistral/xAI/Together/Moonshot: `createOpenAI({ apiKey, baseURL: provider.baseUrl })` (OpenAI-compatible)
  - Uses `streamText()` from Vercel AI SDK

#### Path 3: OpenRouter Fallback
- **When:** No direct credentials available
- **How:** `createOpenRouter({ apiKey })` with encrypted key from `AppSettings.openrouter_api_key`

### Multi-Credential Fallback (from OpenClaw)
- **File:** `app/src/lib/providers/auth-profiles.ts`
- Multiple credentials per provider, ordered by priority
- Round-robin: oauth > token > api_key, then oldest `lastUsed` first
- On failure: `markCredentialError()` with exponential backoff cooldown (1s, 2s, 4s... max 60s)
- On success: `markCredentialSuccess()` resets error count and cooldown

### Provider Registry
- **File:** `app/src/lib/providers/registry.ts`
- 40+ providers with model catalogs copied from OpenClaw extensions
- Each provider: `id`, `name`, `group`, `authMethods`, `baseUrl`, `apiType`, `models[]`
- Groups: recommended (OpenAI, Anthropic, Google), popular (DeepSeek, Mistral, xAI, Together), gateway (OpenRouter), more (Moonshot, HuggingFace, Venice), custom endpoints

---

## Admin Chat — Detailed Flow

### Frontend
- **Component:** `app/src/components/chat/cocreatie-chat.tsx` (export: `AdminChat`)
- **Protocol:** Socket.IO client connecting to `ws://localhost:18800`
- **State:** `chatMode === 'admin'` renders the Admin Chat UI
- **Connection indicator:** Green dot = connected, red dot = daemon not running
- **Streaming buffer:** Uses `useRef` (NOT `useState`) to prevent double-render. Pattern from OpenClaw `ui/src/ui/controllers/chat.ts` + Open-WebUI in-place mutation. Buffer ref is `null` when no stream active, `string` during streaming. On `done`: ref is nulled FIRST (synchronous), then message added to state. UI checks `bufferRef.current !== null` — never shows buffer and message simultaneously.
- **Verbose logging:** Daemon logs full AI response text to `/tmp/cocreatie-daemon.log` via `process.stdout.write(delta)` in text_delta handler

### Socket.IO Events

| Direction | Event | Payload | Purpose |
|-----------|-------|---------|---------|
| Client → Server | `message` | `{ content, chatId }` | Send user message |
| Client → Server | `abort` | `{ chatId }` | Stop current generation |
| Server → Client | `text` | `{ content, chatId }` | Streaming text delta |
| Server → Client | `tool_use` | `{ name, input, id, chatId }` | Tool call started |
| Server → Client | `tool_result` | `{ tool_use_id, result, chatId }` | Tool call completed |
| Server → Client | `done` | `{ chatId }` | Generation complete |
| Server → Client | `error` | `{ error, chatId }` | Error occurred |
| Server → Client | `aborted` | — | Generation was aborted |

### Daemon Server
- **File:** `cocreatie-cli/server.js`
- **Port:** 18800 (configurable via `DAEMON_PORT`)
- **Libraries:** Express + Socket.IO + pi-ai `streamSimple()`
- **Start command:** `cd cocreatie-cli && node server.js`

### Daemon Flow
1. Socket.IO connection received
2. `message` event: read admin's OAuth token from SQLite DB (`ProviderConnection` table)
3. Decrypt token using same AES-256-GCM as the web app (shared `NEXTAUTH_SECRET`)
4. Create pi-ai Model object based on provider:
   - OpenAI OAuth: `api: "openai-codex-responses"`, `baseUrl: "https://chatgpt.com/backend-api"`, model: `gpt-5.4`
   - Anthropic: `api: "anthropic-messages"`, model: `claude-sonnet-4`
   - Google: `api: "google-generative-ai"`, model: `gemini-2.5-flash`
5. Stream with tool loop (max 10 iterations):
   - Call `streamSimple(model, context, { apiKey, tools })`
   - For each `text_delta` event: emit `text` to client
   - On `done`: check for tool calls in assistant content
   - If tool calls: execute tools server-side, add results to context, loop
   - If no tool calls: emit `done` to client

### Available Tools

| Tool | Description | Execution |
|------|-------------|-----------|
| `readFile` | Read project file | `fs.readFileSync` (max 10K chars) |
| `writeFile` | Write/create file | `fs.writeFileSync` with `mkdirSync` |
| `editFile` | String replacement | `content.replace(oldString, newString)` |
| `bash` | Shell command | `execSync` (30s timeout, 1MB buffer) |
| `glob` | Find files by pattern | `find . -path` |
| `grep` | Search code | `grep -rn` on `.ts/.tsx/.js` files |
| `listFiles` | List directory | `ls -la` |
| `dbQuery` | SQLite query | `sqlite3 -json` on dev.db |

### Health Check
- **Endpoint:** `GET http://localhost:18800/api/cocreatie/health`
- **Response:** `{ status, uptime, provider, tools, cwd }`

---

## Key Files Reference

### AI Chat
| File | Purpose |
|------|---------|
| `app/src/app/chat/[sessionId]/page.tsx` | Chat page with mode toggle |
| `app/src/app/api/chat/[id]/stream/route.ts` | Stream API route |
| `app/src/lib/provider-routing.ts` | Credential chain + model creation |
| `app/src/lib/providers/registry.ts` | 40+ provider definitions |
| `app/src/lib/providers/auth-profiles.ts` | Multi-credential fallback logic |
| `app/src/lib/providers/pi-ai-adapter.ts` | Pi-ai to Vercel AI SDK adapter |
| `app/src/lib/providers/streaming.ts` | `streamWithRetry` wrapper |
| `app/src/lib/providers/usage-tracker.ts` | Token/cost tracking |
| `app/src/lib/providers/model-discovery.ts` | Static + dynamic model discovery |
| `app/src/lib/openrouter-config.ts` | OpenRouter key, guardrails |

### Admin Chat
| File | Purpose |
|------|---------|
| `app/src/components/chat/cocreatie-chat.tsx` | Admin Chat chat component |
| `cocreatie-cli/server.js` | Daemon with pi-ai + tools |
| `cocreatie-cli/package.json` | Daemon dependencies |

### Shared
| File | Purpose |
|------|---------|
| `app/prisma/schema.prisma` | ProviderConnection model (credentials) |
| `app/src/lib/encryption.ts` | AES-256-GCM encrypt/decrypt |
| `app/src/lib/auth.ts` | NextAuth v5 configuration |

---

## Common Issues and Solutions

### "Thinking..." but no response in AI Chat
- `useChat` hook has a stuck error state from a previous failure
- Fix: the `chatKey` state + `onError` callback auto-resets, but a hard refresh (Cmd+Shift+R) + new chat also works
- Check: server logs should show `POST /api/chat/.../stream` — if missing, it's a frontend issue

### Admin Chat shows message twice (OPGELOST)
- **Oorzaak:** `useState` voor de streaming buffer triggert een React re-render bij zowel buffer clear als message add, waardoor een frame beide toont
- **Fix:** Buffer is nu een `useRef` (geen re-render). Op `done`: `bufferRef.current = null` (sync), daarna `setMessages(...)`. UI checkt `bufferRef.current !== null` — toont stream OF message, nooit beide
- **Reference:** OpenClaw `ui/src/ui/controllers/chat.ts:317` (chatStream = null) + Open-WebUI in-place mutation pattern

### Red dot on Admin Chat
- The Admin Chat daemon is not running on port 18800
- Fix: `cd cocreatie-cli && node server.js`
- Verify: `curl http://localhost:18800/api/cocreatie/health`

### OpenAI OAuth "model not supported"
- Codex tokens (from `loginOpenAICodex`) only work with specific model IDs
- Supported: `gpt-5.4`, `gpt-5.3-codex`, `gpt-5.2-codex`
- NOT supported: `gpt-4o`, `gpt-4o-mini`, `gpt-4.1`
- The pi-ai adapter maps old IDs to `gpt-5.4` automatically

### OpenAI OAuth 403 "Missing scopes"
- The Codex OAuth token is scoped to `chatgpt.com`, not `api.openai.com`
- Direct API calls to `api.openai.com` will fail — must use `chatgpt.com/backend-api`
- The `pi-ai-adapter.ts` and `server.js` both use the correct endpoint

### "Instructions are required" error
- ChatGPT backend-api requires a system prompt
- Both `pi-ai-adapter.ts` and `server.js` default to `"You are a helpful assistant."` if none provided

### Port 1455 conflict on OAuth
- `loginOpenAICodex()` starts a callback server on port 1455
- If a previous OAuth flow didn't clean up, the port stays occupied
- Fix: restart the dev server to release the port

---

## Starting the Full Stack

```bash
# Terminal 1: Next.js dev server
cd app && npm run dev

# Terminal 2: Admin Chat daemon
cd cocreatie-cli && node server.js

# Or via PM2 (production):
pm2 start ecosystem.config.js
```

Both need `NEXTAUTH_SECRET` in the environment (or `.env`) for credential decryption to work.
