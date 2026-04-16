# Admin Chat Daemon — Technical Reference

## Overview
The Admin Chat daemon (`cocreatie-cli/server.js`) is a standalone Node.js server that gives the AI full workspace access via pi-ai streaming + server-side tool execution. It's the equivalent of OpenClaw's gateway agent, adapted for COCREATORS's web dashboard.

## How It Reads Credentials
The daemon reads the admin's provider credentials directly from SQLite:
```sql
SELECT provider, accessToken FROM ProviderConnection WHERE isActive = 1 LIMIT 1
```
It decrypts the token using the same AES-256-GCM as the web app (same `NEXTAUTH_SECRET` key derivation with `scryptSync` and `cocreators-static-salt-v1`).

## Pi-ai Model Configuration
The daemon creates provider-specific pi-ai Model objects matching OpenClaw's exact format:

### OpenAI (Codex OAuth)
```javascript
{
  id: 'gpt-5.4',
  name: 'GPT-5.4',
  api: 'openai-codex-responses',
  provider: 'openai-codex',
  baseUrl: 'https://chatgpt.com/backend-api',
  reasoning: false,
  input: ['text', 'image'],
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  contextWindow: 128000,
  maxTokens: 16384,
}
```

### Anthropic
```javascript
{
  id: 'claude-sonnet-4',
  name: 'Claude Sonnet 4',
  api: 'anthropic-messages',
  provider: 'anthropic',
  baseUrl: 'https://api.anthropic.com',
  reasoning: true,
  input: ['text', 'image'],
  cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
  contextWindow: 200000,
  maxTokens: 64000,
}
```

### Google
```javascript
{
  id: 'gemini-2.5-flash',
  name: 'Gemini 2.5 Flash',
  api: 'google-generative-ai',
  provider: 'google',
  baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
  reasoning: true,
  input: ['text', 'image'],
  cost: { input: 0.15, output: 0.6, cacheRead: 0.0375, cacheWrite: 0.15 },
  contextWindow: 1048576,
  maxTokens: 65536,
}
```

## Pi-ai Model Object Requirements
Pi-ai's `streamSimple` requires ALL these fields on the model object. Missing fields cause runtime errors:
- `id`, `name` — model identifier
- `api` — transport protocol (e.g., `openai-codex-responses`, `anthropic-messages`)
- `provider` — provider identifier
- `baseUrl` — API endpoint
- `reasoning` — boolean, affects thinking/reasoning features
- `input` — array of input types (`["text"]` or `["text", "image"]`)
- `cost` — object with `input`, `output`, `cacheRead`, `cacheWrite` (per 1M tokens)
- `contextWindow`, `maxTokens` — token limits

If `cost` is missing or has wrong shape, pi-ai throws: `Cannot read properties of undefined (reading 'input')`.

## Tool Loop Pattern
The daemon implements an agentic tool loop (max 10 iterations):

```
User message → streamSimple(model, context, { tools })
  ├── AI responds with text → emit to client
  ├── AI responds with tool_use → execute tool → add result to context → loop
  └── AI responds with done + no tool calls → emit done
```

This matches OpenClaw's embedded runner pattern from `run/attempt.ts`.

## Pi-ai Event Types
The daemon handles these pi-ai `AssistantMessageEvent` types:
- `text_delta` — incremental text (has `.delta` string property)
- `text_end` — text block complete
- `toolcall_end` — tool call complete (has `.partial.content` with tool_use blocks)
- `done` — generation complete
- `error` — stream error (has `.error.errorMessage`)

Note: pi-ai does NOT emit a `delta` type — it's `text_delta`. This was a bug in the original server code that caused text not to stream.

## Verbose Logging
De daemon logt nu de volledige AI response tekst naar stdout (en `/tmp/cocreatie-daemon.log`):
- `[admin-chat] --- Response ---` voor de response
- Elke `text_delta` wordt via `process.stdout.write(delta)` gelogd
- `[admin-chat] --- End Response ---` na de response
- Tool calls worden gelogd als `[admin-chat] Tool: {name}`

## Frontend Buffer Pattern (dubbele berichten fix)
De React component (`cocreatie-chat.tsx`) gebruikt `useRef` voor de streaming buffer, niet `useState`:
- `bufferRef.current = null` → geen actieve stream (UI toont niets)
- `bufferRef.current = ''` → stream gestart, nog geen tekst (UI toont "Thinking...")
- `bufferRef.current = 'text...'` → stream actief (UI toont streaming tekst)
- Op `done`: ref wordt sync ge-nulled VOOR `setMessages()` → voorkomt dubbele weergave
- `forceRender` counter state triggert re-renders voor streaming text updates

Dit pattern komt van OpenClaw (`ui/src/ui/controllers/chat.ts:317` — `chatStream = null`) gecombineerd met Open-WebUI's in-place mutation approach.

## Process Management
```bash
# Development
cd cocreatie-cli && node server.js

# Production (PM2)
pm2 start ecosystem.config.js
# ecosystem.config.js defines both cocreators-web and cocreatie-daemon

# Health check
curl http://localhost:18800/api/cocreatie/health
```
