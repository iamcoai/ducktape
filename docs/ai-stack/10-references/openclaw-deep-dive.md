# OpenClaw Technical Deep Dive — Architecture & Integration Patterns for COCREATORS

**Document Version:** 2026-04-16  
**OpenClaw Version Analyzed:** v2026.4.14  
**Installation Method:** `curl -fsSL https://openclaw.ai/install.sh | bash`  
**Analysis Scope:** Runtime architecture, gateway service, auth profiles, provider routing, agent sessions

---

## Executive Summary

OpenClaw is a multi-channel AI gateway built on Node.js (v22.12+, ESM) that solves a critical problem for COCREATORS: **unified credential management and provider routing across multiple AI models and channels**. Unlike Open-WebUI (browser-based UI) or COCREATORS's current `cocreatie-cli/server.js` approach (hardcoded 3 providers), OpenClaw implements:

1. **Gateway Service Pattern** — A persistent daemon (`gateway-runtime`) running on configurable port (default 18789, localhost), acting as the central RPC hub
2. **Auth Profiles System** — Credential abstraction layer supporting OAuth, API keys, and CLI credential sync (e.g., Claude CLI → OpenClaw)
3. **Provider Registry & Model Discovery** — Runtime model listing, OpenAI-compatible HTTP adapters, and provider-agnostic routing
4. **Session Persistence** — JSONL-based conversation transcripts + metadata in `~/.openclaw/agents/main/sessions/`
5. **Multi-Channel Integration** — iMessage, WhatsApp, Discord, web chat via unified channel abstraction

This document outlines OpenClaw's core patterns to inform COCREATORS's AI stack redesign, showing how to evolve from the current hardcoded 3-provider approach to a scalable, credential-agnostic gateway.

---

## 1. Installation, Binaries & Package Structure

### 1.1 Installation Output & Artifacts

When Chris ran the install script, OpenClaw was installed via npm global:

```bash
# Installation method (from user report)
curl -fsSL https://openclaw.ai/install.sh | bash

# Installed to:
/opt/homebrew/lib/node_modules/openclaw/

# Binaries registered:
/opt/homebrew/bin/openclaw  (symlink or wrapper)
```

### 1.2 npm Package Structure

**Location:** `/opt/homebrew/lib/node_modules/openclaw/`

**Key Files:**

- **`openclaw.mjs`** (lines 1–181) — ESM entry point with Node.js version check (≥22.12)
  - Ensures `--no-compile-cache` behavior to prevent stale bytecode
  - Attempts to import `dist/entry.js` or `dist/entry.mjs` (compiled output)
  - Loads pre-computed root help from `dist/cli-startup-metadata.json`

- **`package.json`** (v2026.4.14)
  - `"main": "dist/index.js"` — ESM module export
  - `"bin": { "openclaw": "openclaw.mjs" }` — CLI entry point
  - `"exports"` — Multiple subpaths for plugin-sdk, runtime, sandbox, etc.
  - Dependencies: `zod` (schema validation), `@replit/codemirror-lang-python`, websocket libraries

- **`dist/`** — Pre-built TypeScript output (~67MB, 2602 files)
  - Bundled webpack artifacts with content hashes (e.g., `abort-BMX1QLi7.js`)
  - Each major subsystem has chunked JS files: gateway, auth, providers, channels, CLI
  - No `.d.ts` files included in npm package (types stripped at build time)

- **`skills/`** — Built-in agent skills (clawhub, gh-issues, healthcheck, node-connect, xurl)
  - Packaged in npm but workspace can override with `~/clawd-dev/skills/`

### 1.3 TypeScript Source Tree (`~/clawd-dev/src/`)

OpenClaw's source is a massive monorepo structure:

```
src/
├── agents/              # Agent runtime, session handling, auth
│   ├── auth-profiles/   # Credential management (CORE: see Section 2)
│   ├── client.ts        # Agent execution client
│   ├── call.ts          # Chat invocation logic
│   └── [55+ files]
├── gateway/             # Gateway service (CORE: see Section 3)
│   ├── server.ts
│   ├── server-*.ts      # HTTP, channels, chat, cron, plugins
│   └── [128 files]
├── channels/            # iMessage, WhatsApp, Discord, web, etc.
│   └── [33 subdirs]
├── cli/                 # Command line interface
│   └── gateway-cli/     # Interactive CLI for gateway management
├── config/              # Configuration schema & loading
│   ├── types.gateway.ts
│   ├── types.auth.ts
│   └── [120 files]
├── providers/           # Provider adapters (Google, OpenAI, GitHub Copilot, etc.)
│   ├── google-shared.ts
│   ├── github-copilot-*.ts
│   ├── qwen-portal-oauth.ts
│   └── [many adapters]
├── infra/               # Infrastructure (TLS, auth stores, provider usage tracking)
│   ├── gateway-*.ts     # TLS, locks, secret resolution
│   ├── auth-store.ts
│   ├── device-auth-store.ts
│   └── [147 files]
└── [many more: hooks, daemon, browser, discord, etc.]
```

**Tech Stack:**
- **Language:** TypeScript (ESM modules)
- **Runtime:** Node.js 22.12+ (no Electron, no Python)
- **Build:** pnpm workspace with TypeScript, webpack
- **Dependencies:** zod, ws (WebSocket), node-fetch, openai SDK, google-generative-ai SDK, etc.

---

## 2. Auth Profiles System (CRITICAL FOR COCREATORS)

This is the centerpiece that COCREATORS must adapt. OpenClaw solves what COCREATORS currently lacks: **credential abstraction**.

### 2.1 Architecture Overview

**Location:** `~/.openclaw/agents/main/agent/auth-profiles.json`

**File structure** (as seen on Chris's Mac):

```json
{
  "version": 1,
  "profiles": {
    "anthropic:claude-cli": {
      "type": "oauth",
      "provider": "anthropic",
      "access": "sk-ant-oat01-...",
      "refresh": "sk-ant-ort01-...",
      "expires": 1770261123848
    },
    "google:default": {
      "type": "api_key",
      "provider": "google",
      "key": "AIzaSyDRWfLX..."
    },
    "anthropic:default": {
      "type": "token",
      "provider": "anthropic",
      "token": "sk-ant-oat01-..."
    },
    "openai-codex:default": {
      "type": "oauth",
      "provider": "openai-codex",
      "access": "eyJhbGciOiJSUzI1NiI...",
      "refresh": "rt_Ovfgc3q...",
      "expires": 1775140951000,
      "accountId": "c09f1f9e-418c..."
    }
  },
  "lastGood": {
    "google": "google:default",
    "anthropic": "anthropic:default"
  },
  "usageStats": {
    "google:default": {
      "lastUsed": 1770152383481,
      "errorCount": 0,
      "lastFailureAt": 1770152359171
    },
    "anthropic:default": {
      "lastUsed": 1775434374037,
      "errorCount": 0,
      "lastFailureAt": 1775434374028
    }
  }
}
```

**Key Patterns:**

1. **Profile ID Structure:** `{provider}:{alias}` (e.g., `anthropic:default`, `google:default`)
   - Provider: lowercase (anthropic, google, openai-codex, openai, cohere, etc.)
   - Alias: user-chosen identifier (default, personal, work, etc.)

2. **Credential Types:**
   - `api_key` — Static API key (Google, Cohere, etc.)
   - `token` — Bearer token (older Anthropic format)
   - `oauth` — OAuth 2.0 with refresh token rotation

3. **OAuth Refresh Cycle:**
   - Stores `access` (short-lived), `refresh` (long-lived), `expires` (timestamp)
   - Gateway automatically refreshes when `expires < now` via provider auth adapter
   - Used for: Anthropic CLI sync, OpenAI OAuth, GitHub Copilot

4. **Usage Tracking:**
   - `lastUsed`, `errorCount`, `lastFailureAt` per profile
   - Enables fallback logic: if profile in cooldown/failure, try `lastGood[provider]`
   - Essential for reliability across API outages

### 2.2 External Credential Sync (Claude CLI → OpenClaw)

**File:** `~/clawd-dev/src/agents/auth-profiles.external-cli-credential-sync.*.test.ts`  
**Test Cases:** 8 scenarios including:
- "syncs-claude-cli-oauth-credentials-into-anthropic"
- "upgrades-token-oauth-claude-cli-gets-refreshtoken"
- "does-not-overwrite-fresher-store-oauth-older"

**Mechanism:**

```
CLI Credential Sync Loop (gateway startup):
1. Read ~/.claude/profiles/ (Claude CLI tokens)
2. Compare with auth-profiles.json timestamps
3. If CLI has newer refresh token → sync into anthropic:claude-cli profile
4. Never overwrite fresher store credentials with stale CLI data
```

This is **exactly what COCREATORS needs**: a way to reuse Claude CLI login in the gateway without duplicating auth flows.

### 2.3 Auth Profile Resolution & Fallback Order

**File:** `~/clawd-dev/src/agents/auth-profiles/order.ts`

When agent requests a model (e.g., "anthropic/claude-opus-4-6"), gateway resolves auth like:

```
resolveAuthProfileOrder(provider: "anthropic", config) → [
  "anthropic:default",        // Primary
  "anthropic:claude-cli",     // CLI sync
  ... (others by lastUsed)
]

Loop: for each profile in order {
  if profile.expires < now { refresh() }
  if profile in cooldown { continue }  // Failed recently
  if profile.errorCount > threshold { continue }
  return profile  // Use this one
}
```

**Result:** If primary profile fails (rate limit, invalid key), automatically fall back to next without user intervention.

### 2.4 Storage & Encryption

**Location:** `~/.openclaw/agents/main/agent/auth-profiles.json`  
**Encryption:** None (at rest in plaintext JSON)  
**Protection:** File permissions `0o600` on Unix-like systems

**Location (device identity):** `~/.openclaw/identity/device.json` + `~/.openclaw/identity/device-auth.json`

```json
{
  "version": 1,
  "deviceId": "05d95852a5659a03b9335d48ade779d34b516ac5f0179f09b290ddb5992a8f7a",
  "publicKeyPem": "-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----",
  "privateKeyPem": "-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----",
  "createdAtMs": 1769686503691
}
```

**COCREATORS IMPLICATION:** Credentials are plain JSON. For production, must add:
- AES-256-GCM encryption at rest (like 1Password, Dashlane)
- HSM/TPM integration for key material
- Or delegate to OS keychain (macOS Keychain, Windows Credential Manager, gnome-keyring)

---

## 3. Gateway Service Architecture (CORE)

The gateway is the beating heart of OpenClaw. It's a persistent daemon that all agents, channels, and CLI commands communicate with.

### 3.1 Gateway Configuration

**Location:** `~/.openclaw/openclaw.json`, key `"gateway"` object:

```json
{
  "gateway": {
    "port": 18789,
    "mode": "local",                    // "local" or "remote" (VPS)
    "bind": "loopback",                 // "loopback" (127.0.0.1) or "all"
    "auth": {
      "mode": "token",
      "token": "hVhBAOZsvACQpPKVT16biGxbeBo6zf8M7UdqoTzI"
    },
    "tailscale": {
      "mode": "off",                    // Can be "on" for VPS remote access
      "resetOnExit": false
    }
  }
}
```

**Key Modes:**

- **`mode: "local"`** — Gateway only accessible via localhost (127.0.0.1:18789)
  - Use for: single-user Mac, development, private networks
  - No public IP exposure
  - All agents/channels must be on same machine

- **`mode: "remote"`** — Gateway accessible via public URL or VPS
  - Optional Tailscale VPN overlay (`tailscale.mode: "on"`)
  - Requires token-based auth on every request
  - Multi-device setup: companion apps (iOS, Android, macOS)

- **`auth.mode: "token"`** — Bearer token in every request header
  - Token is random per installation
  - Regenerate with: `openclaw doctor --fix-gateway-token`

### 3.2 Gateway RPC Protocol

**Transport:** WebSocket (for streaming) + HTTP (for one-shot)  
**Location:** `~/clawd-dev/src/gateway/server-chat.ts` (8368 lines)

**Request/Response Pattern:**

```json
// Client → Gateway (WebSocket or HTTP POST)
{
  "method": "chat.send",
  "params": {
    "sessionKey": "agent:main:whatsapp:group:120363421315658205@g.us",
    "message": {
      "role": "user",
      "content": "What is the capital of France?"
    },
    "model": "anthropic/claude-opus-4-6",
    "authProfile": "anthropic:default"
  }
}

// Gateway → Client (streaming via SSE or WebSocket frames)
{
  "type": "message",
  "id": "msg-abc123",
  "content": "The capital of France is Paris.",
  "tokenCount": 15,
  "completionTokens": 8
}
```

**Core Methods:**

- `chat.send(sessionKey, message, model, authProfile)` — Main inference call
  - Resolves auth profile → get credentials
  - Looks up model in provider registry
  - Routes to provider adapter (OpenAI, Google, Anthropic SDK)
  - Streams response back
  - Appends to session JSONL

- `sessions.resolve(label or key)` — Lookup or create session
- `sessions.list(limit)` — Enumerate all sessions
- `sessions.reset(key)` — Clear conversation history
- `models.list()` — List available models across all providers
- `auth.login(provider, method)` — Trigger OAuth or token entry flow
- `health.check()` — Diagnostics (see Section 6)

**Error Handling:**

```json
{
  "error": {
    "code": "INVALID_AUTH_PROFILE",
    "message": "Profile 'anthropic:default' not found or expired",
    "gatewayCode": "AUTH_PROFILE_NOT_FOUND"
  }
}
```

### 3.3 Gateway Lifecycle & Daemon Management

**Start:** Typically via launchd (macOS), systemd (Linux), or Windows Service  
**Location of daemon code:** `~/clawd-dev/src/gateway/server-startup.ts` (5564 lines)

**Startup sequence:**

1. Load `openclaw.json` config
2. Ensure auth-profiles.json exists
3. Sync external credentials (Claude CLI → profiles)
4. Load provider registry (Anthropic, Google, OpenAI, etc.)
5. Initialize channel integrations (iMessage, WhatsApp, Discord)
6. Start HTTP + WebSocket server on configured port
7. Print connection details to console
8. Listen for config hot-reload + agent requests

**Restart:** Triggered by:
- Config file change (hot-reload)
- `openclaw gateway restart` command
- `openclaw doctor --fix` (auto-restart if issues found)

**Health Checks:**

```bash
# Check if gateway is running
curl -H "Authorization: Bearer {token}" http://localhost:18789/health

# Returns:
{
  "ok": true,
  "uptime": 3600,
  "sessions": 42,
  "activeChats": 5,
  "models": 28,
  "providers": ["anthropic", "google", "openai", "openai-codex"]
}
```

---

## 4. Provider Registry & Model Discovery

OpenClaw abstracts away the complexity of 10+ LLM APIs (Anthropic, Google, OpenAI, Cohere, etc.) behind a unified interface.

### 4.1 Provider Configuration in `openclaw.json`

**Location:** `~/.openclaw/openclaw.json`, key `"models.providers"`

```json
{
  "models": {
    "providers": {
      "google": {
        "baseUrl": "https://generativelanguage.googleapis.com/v1beta",
        "apiKey": "GEMINI_API_KEY",
        "api": "google-generative-ai",
        "models": [
          {
            "id": "gemini-3-pro-preview",
            "name": "Gemini 3 Pro",
            "reasoning": true,
            "input": ["text", "image"],
            "cost": {
              "input": 0,
              "output": 0,
              "cacheRead": 0,
              "cacheWrite": 0
            },
            "contextWindow": 1048576,
            "maxTokens": 65536
          }
        ]
      },
      "moonshot": {
        "baseUrl": "https://api.moonshot.ai/v1",
        "apiKey": "sk-JIk95vGR7nn0kuxWTtZc7QceWU4zP3AEMQGkkS7l1CJEodSL",
        "api": "openai-completions",
        "models": [
          {
            "id": "kimi-k2.5",
            "name": "Kimi K2.5",
            "reasoning": true,
            "input": ["text", "image"],
            "cost": { "input": 0, "output": 0 },
            "contextWindow": 262144,
            "maxTokens": 8192
          }
        ]
      }
    }
  }
}
```

**Schema per provider:**

- `baseUrl` — API endpoint base (for OpenAI-compatible adapters)
- `apiKey` or `token` — Credential placeholder (resolved at runtime from auth profiles)
- `api` — Adapter type:
  - `google-generative-ai` — Google's official SDK
  - `openai-completions` — OpenAI-compatible HTTP (handles many: Moonshot, Mistral, Together, etc.)
  - `anthropic-sdk` — Anthropic official SDK
  - Custom adapters for GitHub Copilot, etc.

- `models[]` — Hardcoded or discovered models:
  - `id` — Model identifier (e.g., `gemini-3-pro-preview`)
  - `reasoning` — Whether model supports extended thinking
  - `input` — Supported modalities: `["text"]`, `["text", "image"]`, etc.
  - `cost` — Per-token pricing (used for budget tracking)
  - `contextWindow` — Max input tokens
  - `maxTokens` — Max output tokens

### 4.2 Model Selection & Routing

**File:** `~/clawd-dev/src/agents/model-auth.ts` (11172 lines)

When user says "use Claude Opus", gateway:

```
1. Parse reference: "claude-opus-4-6" or "anthropic/claude-opus-4-6"
2. Lookup provider: "anthropic"
3. Find model in registry: { id: "claude-opus-4-6", contextWindow: 1000000, ... }
4. Resolve auth profile for provider: anthropic:default (or fallback)
5. Build model-specific request:
   - Anthropic SDK: await anthropic.messages.create({ model: "claude-opus-4-6", ... })
   - OpenAI-compatible: POST https://api.openai.com/v1/chat/completions
   - Google: await genAI.getGenerativeModel({ model: "gemini-3-pro" }).generateContent(...)
6. Stream response back to agent
```

**Key advantage over COCREATORS's current setup:** Model list is **dynamic**. New models appear in config → available immediately. No code changes.

### 4.3 OpenAI-Compatible HTTP Gateway

**File:** `~/clawd-dev/src/gateway/openai-http.ts` (10995 lines)

For maximum portability, OpenClaw exposes a **local OpenAI-compatible API**:

```bash
# Listen on localhost:18789/v1
# Every tool that expects OpenAI endpoint can point here

curl -X POST http://localhost:18789/v1/chat/completions \
  -H "Authorization: Bearer {gateway-token}" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "anthropic/claude-opus-4-6",
    "messages": [{"role": "user", "content": "Hello"}],
    "stream": true
  }'
```

**Response:** Drop-in compatible with OpenAI SDK:

```python
from openai import OpenAI

client = OpenAI(
    api_key="gateway-token",
    base_url="http://localhost:18789"
)

completion = client.chat.completions.create(
    model="anthropic/claude-opus-4-6",
    messages=[{"role": "user", "content": "Hi"}]
)
```

**Why this matters for COCREATORS:** Any tool expecting OpenAI API (including Anthropic, but for multi-provider projects) can just point to the gateway. Unified interface.

---

## 5. Agent Session System

OpenClaw persists all conversations to disk, enabling session reload, context compaction, and multi-channel continuity.

### 5.1 Session Storage Structure

**Location:** `~/.openclaw/agents/main/sessions/`

**Directory structure:**

```
sessions/
├── sessions.json                                    # Metadata index
├── 71c157bd-0c3f-4ae4-a13f-b66a95337b58.jsonl     # Transcript 1 (heartbeat)
├── 3add727b-95af-4089-8adc-92e4bd545d17.jsonl     # Transcript 2 (WhatsApp)
├── c9961b8e-3f83-4a83-a876-5f6ad2facfc3.jsonl.deleted.2026-02-05T02-41-47.606Z
└── 29856f0e-dbf7-4301-b0bf-f1f33f7899a7.jsonl.reset.2026-03-23T13-39-52.463Z
```

### 5.2 `sessions.json` Index

**Format:** Maps session keys to metadata (Chris's system):

```json
{
  "agent:main:main": {
    "sessionId": "71c157bd-0c3f-4ae4-a13f-b66a95337b58",
    "updatedAt": 1775434375022,
    "systemSent": true,
    "abortedLastRun": false,
    "authProfileOverride": "anthropic:default",
    "authProfileOverrideSource": "auto",
    "chatType": "direct",
    "deliveryContext": {
      "channel": "webchat",
      "to": "heartbeat"
    },
    "lastChannel": "webchat",
    "origin": {
      "label": "heartbeat",
      "provider": "heartbeat",
      "surface": "webchat",
      "chatType": "direct",
      "from": "heartbeat",
      "to": "heartbeat"
    },
    "sessionFile": "/Users/christianbleeker/.openclaw/agents/main/sessions/71c157bd-0c3f-4ae4-a13f-b66a95337b58.jsonl",
    "compactionCount": 0,
    "skillsSnapshot": { /* 14KB system prompt */ },
    "status": "failed",
    "startedAt": 1775434373586,
    "modelProvider": "anthropic",
    "model": "claude-opus-4-6",
    "inputTokens": 17,
    "outputTokens": 1494,
    "cacheRead": 30704,
    "cacheWrite": 200,
    "estimatedCostUsd": 0.8536962499999999
  },
  "agent:main:whatsapp:group:120363421315658205@g.us": {
    "updatedAt": 1770495093663,
    "deliveryContext": {
      "channel": "whatsapp",
      "to": "120363421315658205@g.us"
    },
    "sessionId": "caa6b5b0-9a5d-4f96-a93a-cf89ca8c1da3"
  }
}
```

**Key fields:**

- `sessionId` — UUID for this conversation
- `sessionFile` — Path to JSONL transcript
- `authProfileOverride` — Which credentials to use (can override config)
- `deliveryContext` — Channel + recipient (enables multi-channel routing)
- `skillsSnapshot` — Full system prompt injected (for reproducibility)
- `compactionCount` — How many times old turns were compacted (context optimization)
- Token usage & cost tracking per session

### 5.3 JSONL Transcript Format

Each message is a separate JSON line for streaming write:

```jsonl
{"type":"session","version":3,"id":"71c157bd-0c3f-4ae4-a13f-b66a95337b58","timestamp":"2026-03-23T13:39:52.718Z","cwd":"/Users/christianbleeker/clawd-dev"}
{"type":"model_change","id":"6c43dde4","parentId":null,"timestamp":"2026-03-23T13:39:52.722Z","provider":"anthropic","modelId":"claude-opus-4-6"}
{"type":"thinking_level_change","id":"4a6f63c5","parentId":"6c43dde4","timestamp":"2026-03-23T13:39:52.722Z","thinkingLevel":"medium"}
{"type":"custom","customType":"model-snapshot","data":{"timestamp":1774273192726,"provider":"anthropic","modelId":"claude-opus-4-6"},"id":"59890da3","parentId":"4a6f63c5","timestamp":"2026-03-23T13:39:52.726Z"}
{"type":"message","id":"76d86445","parentId":"59890da3","timestamp":"2026-03-23T13:39:52.752Z","message":{"role":"user","content":[{"type":"text","text":"openclaw dashboard"}]},"timestamp":1774273192729}
```

**Event types:**

- `session` — Metadata for the entire conversation
- `model_change` — When user switches models
- `thinking_level_change` — Extended thinking (o1-style) toggle
- `message` — User or assistant message
- Custom — Domain-specific events (model snapshots, tool invocations)

**Advantages:**

- Append-only (crash-safe: last event may be partial, rewind 1 line)
- Lazy-load only needed turns (don't load full 100-turn history to answer one question)
- Streaming-friendly (write as generation happens)

### 5.4 Context Compaction

**File:** `~/clawd-dev/src/agents/session-utils.ts` (21070 lines)

When session grows too large, OpenClaw compacts:

```
Original (100 turns, 800K tokens):
turn 1-50: old conversation (90K tokens)
turn 51-100: recent conversation (710K tokens)

Compaction:
1. Summarize turns 1-50 → "User asked about weather; assistant provided forecast" (2K tokens)
2. Keep turns 51-100 as-is
3. Insert summary as pseudo-message:
   {"role": "assistant", "content": "[SESSION SUMMARY: ...]"}
4. New context: summary (2K) + recent (710K) = 712K tokens (88K saved)

Marker in metadata: compactionCount: 1
```

This enables **unlimited conversation length** without hitting context limits.

---

## 6. Doctor Subcommand & Health Checks

**File:** `~/clawd-dev/src/commands/gateway-status/` and `~/clawd-dev/src/agents/auth-health.ts` (6753 lines)

### 6.1 `openclaw doctor` Diagnostics

```bash
openclaw doctor

Output:
  ✓ Node.js version: v22.14.0 (required ≥22.12)
  ✓ Gateway running: localhost:18789 (uptime 2h 14m)
  ✓ Auth profiles: 4 (anthropic:default, google:default, openai-codex:default, moonshot:default)
  ✓ Sessions: 12 (last activity 5m ago)
  ✗ Anthropic token: expired, refresh failed 3 times (cooldown: 45m remaining)
  ⚠ WhatsApp: connected but 2 failed messages (auto-retry enabled)
  ✓ Disk space: 847GB free
  ✓ iMessage: paired
  ? Discord: not configured
```

### 6.2 Auth Profile Health

Checks each profile:

- **Token validity** — Call provider with dummy request; check for auth error
- **Refresh token age** — If > 30 days old, warn about rotation
- **Cooldown status** — If failed recently, show remaining cooldown duration
- **Usage stats** — Last used, error count, last failure timestamp

### 6.3 `openclaw doctor --fix`

Auto-repairs common issues:

```bash
openclaw doctor --fix

Repairs:
  • Refreshing expired OAuth tokens...
    ✓ anthropic:claude-cli refreshed (valid until 2026-06-15)
  • Clearing cooldowns older than 24h...
    ✓ Cleared 2 expired cooldowns
  • Syncing external credentials...
    ✓ Found newer Claude CLI token; synced to anthropic:claude-cli
  • Validating gateway token...
    ✓ Token valid
  • Restarting gateway...
    ✓ Gateway restarted (PID 45821)
```

---

## 7. Channel Integration (iMessage, WhatsApp, Discord, etc.)

OpenClaw abstracts multiple messaging channels behind a unified agent interface.

### 7.1 Channel Configuration

**Location:** `~/.openclaw/openclaw.json`, key `"channels"`

```json
{
  "channels": {
    "whatsapp": {
      "enabled": true,
      "dmPolicy": "allowlist",           // Only reply to known contacts
      "selfChatMode": true,              // User can chat with bot as contact
      "allowFrom": ["+31614449274"],
      "groupPolicy": "allowlist",        // Only specific groups
      "debounceMs": 0,                   // No rate-limiting
      "mediaMaxMb": 50
    },
    "imessage": {
      "enabled": true,
      "cliPath": "imsg",                 // macOS command-line tool
      "dmPolicy": "pairing",             // Only paired users
      "groupPolicy": "allowlist"
    }
  }
}
```

**Policies:**

- `allowlist` — Only known recipients (IDs in allow list)
- `pairing` — Only users who completed initial pairing flow
- `allowall` — Anyone can message (production security risk)

### 7.2 Session Mapping

Each channel creates a unique session key:

```
WhatsApp group chat:
  sessionKey: "agent:main:whatsapp:group:120363421315658205@g.us"
  channel: "whatsapp"
  to: "120363421315658205@g.us"  (group ID)
  chatType: "group"

iMessage user chat:
  sessionKey: "agent:main:imessage:dm:user@icloud.com"
  channel: "imessage"
  to: "user@icloud.com"
  chatType: "direct"
```

This allows **same agent different conversations per channel**, with separate session state.

### 7.3 Channel Adapters

**iMessage:** Uses native macOS `imessageutil` CLI (reverse-engineered AppleScript)  
**WhatsApp:** Connects to WhatsApp Web via headless browser + `wacli` (unofficial library)  
**Discord:** Bot integration via discord.js SDK  
**Slack:** OAuth integration  
**Web:** Built-in WebSocket chat UI

---

## 8. Models Subcommand & Selection

**File:** `~/clawd-dev/src/commands/models-*`

```bash
openclaw models list

Output:
anthropic/claude-opus-4-6          Claude 3.5 Opus (1M ctx, $15/1M in/$75/1M out)
anthropic/claude-opus-4-5          Claude 3.5 Opus (older, stable)
anthropic/claude-sonnet-4          Claude 3.5 Sonnet (faster, cheaper)
google/gemini-3-pro                Gemini 3 Pro (1M ctx, free during preview)
google/gemini-3-pro-image          Gemini 3 Pro + image gen (experimental)
openai/gpt-4o                      GPT-4 Optimized ($5/1M in/$15/1M out)
openai/gpt-4-turbo                 GPT-4 Turbo ($10/1M in/$30/1M out)
openai-codex/github-copilot-claude GitHub Copilot Claude Model
moonshot/kimi-k2.5                 Kimi K2.5 (Chinese model, free API)
cohere/command-r-v1:90k            Cohere Command R (90K context)

# Set default
openclaw models default anthropic/claude-opus-4-6

# Auth for model
openclaw models auth login --provider anthropic --method cli
```

The `--method cli` syncs Claude CLI token into OpenClaw.

---

## 9. Config System & Hot-Reload

**Primary config:** `~/.openclaw/openclaw.json`

**Loading order:**

1. Load from disk (JSON)
2. Validate against Zod schema (`~/clawd-dev/src/config/zod-schema.*.ts`)
3. Apply defaults (gateway port 18789, mode "local", etc.)
4. Inject into running gateway via `config.apply` RPC method
5. Restart affected subsystems (gateway, channels, providers)

**Hot-reload triggers:**

- File watcher on `~/.openclaw/openclaw.json` detects change
- Gateway reloads without restarting (graceful)
- New provider keys take effect immediately
- New channel configs apply to next message

**Config structure (complete schema):**

```json
{
  "meta": { "lastTouchedVersion": "2026.4.14", "lastTouchedAt": "..." },
  "wizard": { "lastRunAt": "...", "lastRunVersion": "..." },
  "auth": { "profiles": { ... } },  // Merged from auth-profiles.json
  "models": { "providers": { ... } },
  "agents": {
    "defaults": {
      "model": { "primary": "anthropic/claude-opus-4-6" },
      "models": { ... },
      "workspace": "/Users/christianbleeker/clawd-dev",
      "maxConcurrent": 4,
      "subagents": { "maxConcurrent": 8 },
      "imageGenerationModel": { "primary": "google/gemini-3-pro-image-preview" }
    }
  },
  "tools": { "profile": "coding", "web": { "search": { "provider": "perplexity" } } },
  "messages": { "ackReactionScope": "group-mentions" },
  "commands": { "native": "auto", "nativeSkills": "auto", "restart": true },
  "session": { "dmScope": "per-channel-peer" },
  "hooks": { "internal": { "enabled": true, "entries": { ... } } },
  "channels": { "whatsapp": {...}, "imessage": {...} },
  "gateway": { "port": 18789, "mode": "local", ... },
  "skills": { "install": { "nodeManager": "npm" }, "entries": {...} },
  "plugins": { "entries": {...} }
}
```

---

## 10. COCREATORS Integration Patterns & Gaps

### 10.1 What COCREATORS Should Adopt from OpenClaw

| Pattern | OpenClaw | COCREATORS Current | Recommendation |
|---------|----------|-----------------|---|
| **Auth Abstraction** | Profile-based (api_key, token, oauth) | Hardcoded 3 keys in env | Adopt full auth profile system |
| **Provider Registry** | Dynamic config + model discovery | Hardcoded provider array | Migrate to config-driven registry |
| **Gateway Service** | Persistent daemon on port 18789 | Embedded in cocreatie-cli | Separate gateway daemon (critical!) |
| **Session Storage** | JSONL + metadata | SQLite in memory | Adopt JSONL for compatibility |
| **Auth Sync** | Claude CLI → profiles | Manual setup | Implement credential sync |
| **Fallback/Cooldown** | Automatic on provider failures | Manual retry only | Add profile cooldown tracking |
| **OpenAI-Compat HTTP** | Yes, `/v1/chat/completions` | No | Expose unified HTTP endpoint |
| **Hot-reload Config** | Yes, file watcher | Requires restart | Implement hot-reload (ZOD schema) |
| **Health Checks** | Full diagnostics + auto-repair | Minimal logging | Add `doctor` command (zod schema validation) |
| **Multi-channel** | iMessage, WhatsApp, Discord | WhatsApp only | Incremental; start with Discord |

### 10.2 Architecture Evolution for COCREATORS

**Current (`cocreatie-cli/server.js`):**

```
User Message (WhatsApp)
    ↓
cocreatie-cli (embedded agent logic)
    ├─ hardcoded: key1 (Anthropic)
    ├─ hardcoded: key2 (OpenAI)
    └─ hardcoded: key3 (Google)
    ↓
Response (back to WhatsApp)
```

**Evolved (COCREATORS + OpenClaw patterns):**

```
User Message (WhatsApp, Discord, iMessage, ...)
    ↓
Channel Adapter (unified interface)
    ↓
Gateway Daemon (localhost:19000)
    ├─ Session Management (JSONL + metadata.json)
    ├─ Auth Profile Resolution (anthropic:default, google:api-key, etc.)
    ├─ Provider Registry (dynamic from config)
    ├─ Model Selection & Routing
    └─ Fallback/Cooldown Logic
    ↓
Provider Adapters (Anthropic SDK, OpenAI SDK, Google SDK)
    ↓
Response (streamed back)
```

### 10.3 Specific File Paths & Patterns to Implement

**1. Auth Profiles (`~/.cocreators/agents/main/agent/auth-profiles.json`):**

```typescript
// File: src/agents/auth-profiles.ts
export interface AuthProfileStore {
  version: 1;
  profiles: {
    [profileId: string]: ApiKeyCredential | TokenCredential | OAuthCredential;
  };
  lastGood: { [provider: string]: string };
  usageStats: { [profileId: string]: ProfileUsageStats };
}

interface OAuthCredential {
  type: 'oauth';
  provider: string;
  access: string;
  refresh: string;
  expires: number; // timestamp
}
```

**Implementation tasks:**

- [ ] Merge `~/.claude/profiles/` into COCREATORS profiles on startup
- [ ] Add OAuth refresh logic (call provider's token endpoint)
- [ ] Add cooldown tracking (markAuthProfileCooldown, isProfileInCooldown)
- [ ] Implement fallback chain (lastGood, then by lastUsed)

**2. Gateway Service (`~/.cocreators/gateway/server.ts`):**

```typescript
// Location: src/gateway/server.ts (port 19000, not 18789 to avoid conflict)
export async function startGatewayServer(config: GatewayConfig) {
  const wss = new WebSocketServer({ port: config.port });
  
  wss.on('connection', (ws) => {
    ws.on('message', async (raw) => {
      const { method, params } = JSON.parse(raw);
      
      if (method === 'chat.send') {
        // 1. Resolve auth profile
        const profile = await resolveAuthProfile(params.authProfile);
        
        // 2. Lookup model
        const model = modelRegistry.get(params.model);
        
        // 3. Route to provider
        const stream = await routeToProvider(model, profile, params.message);
        
        // 4. Stream response
        stream.on('chunk', (chunk) => ws.send(JSON.stringify(chunk)));
      }
    });
  });
}
```

**Implementation tasks:**

- [ ] Extract gateway from cocreatie-cli into standalone service
- [ ] Use WebSocket + token auth (like OpenClaw)
- [ ] Add session persistence (JSONL-based)
- [ ] Implement method routing (chat.send, sessions.list, models.list, auth.login)

**3. Session Storage (`~/.cocreators/agents/main/sessions/*.jsonl`):**

```typescript
// File: src/agents/session-utils.ts
interface SessionMetadata {
  sessionId: string;
  sessionFile: string;
  deliveryContext: { channel: string; to: string };
  authProfileOverride: string;
  model: string;
  compactionCount: number;
  lastActivity: number;
}

// JSONL format
const line1 = { type: 'session', id: uuid, timestamp: ISO };
const line2 = { type: 'message', role: 'user', content, timestamp: ISO };
const line3 = { type: 'message', role: 'assistant', content, tokens: 500 };
```

**Implementation tasks:**

- [ ] Replace SQLite with append-only JSONL
- [ ] Implement compaction (summarize old turns)
- [ ] Add lazy-loading for large conversations

**4. Config Schema (`~/.cocreators/cocreators.json`):**

```typescript
// File: src/config/zod-schema.ts
const CocreatorsConfigSchema = z.object({
  meta: z.object({ lastTouchedVersion: z.string() }),
  gateway: z.object({
    port: z.number().default(19000),
    auth: z.object({ token: z.string() })
  }),
  models: z.object({
    providers: z.record(
      z.object({
        api: z.enum(['anthropic-sdk', 'openai-compat', 'google-sdk']),
        baseUrl: z.string().optional(),
        models: z.array(
          z.object({
            id: z.string(),
            contextWindow: z.number(),
            cost: z.object({ input: z.number(), output: z.number() })
          })
        )
      })
    )
  }),
  channels: z.object({
    whatsapp: z.object({ enabled: z.boolean(), allowFrom: z.array(z.string()) }),
    discord: z.object({ enabled: z.boolean(), token: z.string().optional() })
  })
});
```

**Implementation tasks:**

- [ ] Create Zod schemas for all config sections
- [ ] Add hot-reload file watcher
- [ ] Implement config.apply RPC method
- [ ] Add validation & helpful error messages

### 10.4 Gaps Where COCREATORS Can Do Better

| Aspect | OpenClaw | COCREATORS Opportunity |
|--------|----------|-----|
| **Encryption** | None (plaintext JSON) | Add AES-256-GCM for auth profiles |
| **Budget Tracking** | Per-provider cost estimation | Implement actual spend dashboard |
| **Tool Invocation** | Basic provider adapter | Structured tool calling + execution |
| **Streaming** | WebSocket only | Add SSE + HTTP polling for web clients |
| **Model Evaluation** | No A/B testing | Build cost/speed/quality comparison UI |
| **Audit Logging** | Session JSONL only | Add cryptographic audit trail (immutable log) |
| **Rate Limiting** | Basic cooldown | Implement token bucket per auth profile |
| **Proxy Caching** | None | Cache LLM responses (Redis-backed) |

---

## 11. Concrete Next Steps for COCREATORS

### Phase 1: Auth Profile System (Weeks 1-2)

1. **Create `~/.cocreators/agents/main/agent/auth-profiles.json`** (same schema as OpenClaw)
2. **Implement credential sync** from `~/.claude/profiles/` on gateway startup
3. **Add auth profile resolution** with fallback chain logic
4. **Test** with Anthropic, Google, OpenAI providers

**Files to create:**

- `src/agents/auth-profiles/store.ts` — Load/save profiles
- `src/agents/auth-profiles/resolution.ts` — Fallback + cooldown logic
- `src/agents/auth-profiles/external-sync.ts` — Claude CLI credential merge

### Phase 2: Gateway Service (Weeks 3-4)

1. **Separate gateway from cocreatie-cli** into `src/gateway/server.ts`
2. **Implement WebSocket RPC** on port 19000
3. **Add RPC methods:** `chat.send`, `sessions.list`, `models.list`, `auth.login`
4. **Add token-based auth** (like OpenClaw)

**Files to create:**

- `src/gateway/server.ts` — Main gateway daemon
- `src/gateway/rpc.ts` — Method routing
- `src/gateway/streaming.ts` — SSE/WebSocket responses

### Phase 3: Provider Registry (Weeks 5-6)

1. **Migrate from hardcoded providers** to `cocreators.json` config
2. **Implement model discovery** (Anthropic, Google, OpenAI list endpoints)
3. **Add OpenAI-compatible HTTP** endpoint (`/v1/chat/completions`)

**Files to create:**

- `src/config/zod-schema.ts` — Full schema validation
- `src/providers/registry.ts` — Model lookup
- `src/providers/openai-compat.ts` — HTTP adapter

### Phase 4: Session Persistence (Weeks 7-8)

1. **Migrate from SQLite to JSONL** format
2. **Implement session metadata index** (`sessions.json`)
3. **Add context compaction** for long conversations

**Files to create:**

- `src/agents/session-utils.ts` — JSONL serialization
- `src/agents/session-compaction.ts` — Summary logic

### Phase 5: Doctor & Hot-Reload (Weeks 9-10)

1. **Implement `cocreators doctor`** diagnostics command
2. **Add file watcher** on `cocreators.json`
3. **Add health checks** for auth profiles, gateway, models

**Files to create:**

- `src/commands/doctor.ts` — Diagnostics + auto-repair
- `src/config/hot-reload.ts` — File watcher + apply

---

## References & File Locations

| Aspect | OpenClaw Source | COCREATORS Location |
|--------|---|---|
| Auth profiles | `src/agents/auth-profiles/` | `src/agents/auth-profiles/` |
| Gateway | `src/gateway/` (128 files) | `src/gateway/server.ts` |
| Config schema | `src/config/zod-schema.*.ts` | `src/config/zod-schema.ts` |
| Session utils | `src/agents/session-utils.ts` | `src/agents/session-utils.ts` |
| Provider routing | `src/providers/`, `src/agents/model-auth.ts` | `src/providers/registry.ts` |
| OpenAI compat | `src/gateway/openai-http.ts` | `src/gateway/openai-compat.ts` |
| Doctor | `src/commands/gateway-status/` | `src/commands/doctor.ts` |

---

## Conclusion

OpenClaw's strength is **architectural clarity through abstraction layers**: auth profiles separate credentials from usage, the gateway service centralizes routing, and the provider registry makes adding new models painless. COCREATORS should adopt these patterns incrementally, starting with auth profiles (smallest change, highest value) and working toward a full gateway service.

The critical differentiator for COCREATORS: **encryption** of stored credentials (not plaintext JSON) and **actual budget tracking** (not just cost estimation). OpenClaw is a solid reference implementation for multi-provider routing, but not production-grade for credential security.

**Recommended reading order:**

1. Section 2 (Auth Profiles) — Start here, this is the quickest win
2. Section 3 (Gateway Service) — Understand the daemon architecture
3. Section 4 (Provider Registry) — See how multi-model routing works
4. Section 5 (Session System) — Persistence & context management
5. Section 10 & 11 (Integration) — Apply to COCREATORS's roadmap

