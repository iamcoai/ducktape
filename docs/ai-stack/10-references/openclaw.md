# OpenClaw

Het referentieproject waar COCREATORS veel patterns van heeft (of zou moeten) overnemen. Multi-channel AI gateway gebouwd op pi-framework.

## Feitelijke info

- **Versie bij audit**: `openclaw@2026.4.2` (commit `d74a122`)
- **Install locatie**:
  - Binary: `/opt/homebrew/bin/openclaw`
  - Global npm: `/opt/homebrew/lib/node_modules/openclaw`
- **Package grootte**: ~180 regels in `package.json`, grote file tree met docs/skills/plugins
- **License**: MIT
- **Author**: Mario "badlogic" Zechner
- **GitHub**: https://github.com/openclaw/openclaw
- **Tagline**: "WhatsApp automation without the 'please accept our new privacy policy'"

## Architectuur

OpenClaw = **CLI + gateway daemon + plugin SDK**:

```
User (terminal)
  ↓
openclaw CLI (Node.js entry)
  ├── Slash commands (onboard, doctor, models, etc.)
  └── Interactive REPL
        ↓
        Connects to WebSocket Gateway
        ↓
  openclaw gateway (persistent daemon)
  ├── Provider routing
  ├── Auth profiles
  ├── Model failover chain
  ├── Multi-channel (WhatsApp, Telegram, Discord)
  └── Plugin SDK hook execution
        ↓
        Calls pi-ai / pi-agent-core
        ↓
  External LLM provider
```

## Dependency stack

Uit `package.json`:

```json
"dependencies": {
  "@mariozechner/pi-ai": "0.64.0",
  "@mariozechner/pi-agent-core": "0.64.0",
  "@mariozechner/pi-coding-agent": "0.64.0",
  "@mariozechner/pi-tui": "0.64.0",
  "@anthropic-ai/vertex-sdk": "^0.14.4",
  // ... 70 totale deps
}
```

**Pi-framework**: 4 packages (pi-ai, pi-agent-core, pi-coding-agent, pi-tui). COCREATORS gebruikt alleen `pi-ai`.

## CLI command surface

Uit `openclaw --help`:

```
acp *                Agent Control Protocol tools
agent                Run one agent turn via the Gateway
agents *             Manage isolated agents (workspaces, auth, routing)
approvals *          Manage exec approvals
backup *             Create and verify local backup archives
channels *           Manage connected chat channels (Telegram, Discord, etc.)
clawbot *            Legacy clawbot command aliases
completion           Generate shell completion script
config *             Non-interactive config helpers
configure            Interactive configuration
cron *               Manage cron jobs via the Gateway scheduler
daemon *             Gateway service (legacy alias)
dashboard            Open the Control UI
devices *            Device pairing + token management
directory *          Lookup contact and group IDs
dns *                DNS helpers for wide-area discovery
docs                 Search the live OpenClaw docs
doctor               Health checks + quick fixes
gateway *            Run, inspect, and query the WebSocket Gateway
health               Fetch health from the running gateway
help                 Display help for command
hooks *              Manage internal agent hooks
logs                 Tail gateway file logs via RPC
memory               Search, inspect, and reindex memory files
message *            Send, read, and manage messages
models *             Discover, scan, and configure models
node *               Run and manage the headless node host service
nodes *              Manage gateway-owned node pairing and node commands
onboard              Interactive onboarding
pairing *            Secure DM pairing
plugins *            Manage OpenClaw plugins and extensions
qr                   Generate iOS pairing QR
reset                Reset local config/state
status               Show channel health
system *             System events, heartbeat, and presence
tasks *              Inspect durable background task state
tui                  Open a terminal UI
uninstall            Uninstall the gateway service
update *             Update OpenClaw
webhooks *           Webhook helpers and integrations
```

**Totaal**: 37+ top-level commands, elk met meerdere subcommands. Functioneel **rijker** dan COCREATORS's cocreatie-cli (13 commands).

## Skills folder

55 skills in `/opt/homebrew/lib/node_modules/openclaw/skills/`:

```
1password, apple-notes, apple-reminders, bear-notes, blogwatcher,
blucli, bluebubbles, camsnap, canvas, clawflow, clawflow-inbox-triage,
clawhub, coding-agent, discord, eightctl, gemini, gh-issues, gifgrep,
github, gog, goplaces, healthcheck, himalaya, imsg, mcporter,
model-usage, nano-pdf, node-connect, notion, obsidian, openai-whisper,
openai-whisper-api, openhue, oracle, ordercli, peekaboo, sag,
session-logs, sherpa-onnx-tts, skill-creator, slack, songsee, sonoscli,
spotify-player, summarize, things-mac, tmux, trello, video-frames,
voice-call, wacli, weather, xurl
```

Skills zijn **markdown-based behaviors** die gedetailleerde instructies aan de AI geven voor specifieke domeinen. Claude Code pattern.

## Docs folder

44 doc categorieën in `/opt/homebrew/lib/node_modules/openclaw/docs/`:

- `auth-credential-semantics.md`
- `automation`
- `brave-search.md`
- `channels` (WhatsApp, Telegram, Discord)
- `ci.md`
- `cli` (commands reference)
- `concepts` (38+ concept docs waaronder `model-providers.md`, `model-failover.md`, `oauth.md`, `retry.md`)
- `gateway` (configuration, security, daemon)
- `plugins` (plugin ecosystem)
- `providers` (38 provider docs: anthropic, openai, google, deepseek, groq, mistral, ollama, huggingface, together, etc.)
- `reference`
- `security`
- `start` (getting started)

**Dit is een complete documentation suite** — veel rijker dan wat COCREATORS momenteel heeft.

## Het plugin SDK — 23 provider hooks

Uit `docs/concepts/model-providers.md:26-34`:

```typescript
// Plugin hooks die providers kunnen implementeren:
registerProvider({
  id: "anthropic",
  catalog: [...],
  auth: [{ run, runNonInteractive }],
  wizard: { setup, modelPicker },
  resolveDynamicModel: ...,
  prepareDynamicModel: ...,
  normalizeResolvedModel: ...,
  capabilities: ...,
  prepareExtraParams: ...,
  wrapStreamFn: ...,
  formatApiKey: ...,
  refreshOAuth: ...,
  buildAuthDoctorHint: ...,
  isCacheTtlEligible: ...,
  buildMissingAuthMessage: ...,
  suppressBuiltInModel: ...,
  augmentModelCatalog: ...,
  isBinaryThinking: ...,
  supportsXHighThinking: ...,
  resolveDefaultThinkingLevel: ...,
  isModernModelRef: ...,
  prepareRuntimeAuth: ...,
  resolveUsageAuth: ...,
  fetchUsageSnapshot: ...,
})
```

Elke provider **owns z'n eigen logic** via deze hooks. Core code is generic:

```
Core: for each provider, call the appropriate hooks
Plugin: bijvoorbeeld Anthropic plugin implementeert refreshOAuth anders dan OpenAI plugin
```

**Gevolg**: nieuwe provider toevoegen = plugin file schrijven, geen core changes.

**COCREATORS heeft dit niet**. Hoogste "steal target" voor een future refactor.

## Auth profiles pattern

`docs/concepts/model-failover.md` beschrijft het pattern:

```
1. Auth profile rotation within current provider
2. Model fallback to next model in `agents.defaults.model.fallbacks`

Profile IDs:
- provider:default
- provider:<email>

Rotation order:
1. Explicit config: auth.order[provider]
2. Configured profiles: auth.profiles filtered by provider
3. Stored profiles: auth-profiles.json

Default order:
- Primary key: authType (oauth before api_key)
- Secondary key: lastUsed (oldest first, round-robin)
```

**COCREATORS heeft dit 1:1 geport** naar `auth-profiles.ts`. Zie `../01-provider-layer/auth-profiles.md` — de code commenten expliciet "Ported from OpenClaw".

Wat nog **niet** geport is:
- Session stickiness (pin choice per session voor cache warming)
- Billing vs rate-limit differentiatie (5u-24u billing backoff)
- Longer cooldown caps (1h vs COCREATORS's 60s)

## Model failover chain

Uit `docs/concepts/model-failover.md:137-149`:

```json
{
  "agents": {
    "defaults": {
      "model": {
        "primary": "anthropic/claude-sonnet-4-6",
        "fallbacks": [
          "lmstudio/my-local-model",
          "anthropic/claude-opus-4-6"
        ]
      }
    }
  }
}
```

**Cross-model fallback**: als primary faalt → probeer `lmstudio/my-local-model` → dan `claude-opus-4-6`. Kan zelfs tussen providers wisselen.

**COCREATORS heeft `fallbackModels[]`** in `streamWithRetry` maar die wrapper wordt niet veel gebruikt. De meeste chat routes gebruiken `getModelForUser` + inline `streamText` wat **geen cross-model fallback** heeft.

## Local models support

`docs/providers/ollama.md` (352 regels, complete Ollama integratie guide):

```bash
# Quick start
openclaw onboard
# Select "Ollama" from provider list
# Auto-discovers local models at http://127.0.0.1:11434
# Supports "Cloud + Local" of "Local only"
```

En `docs/gateway/local-models.md` voor LM Studio / vLLM:

```json
{
  "models": {
    "providers": {
      "lmstudio": {
        "baseUrl": "http://127.0.0.1:1234/v1",
        "apiKey": "lmstudio",
        "api": "openai-responses",
        "models": [{
          "id": "my-local-model",
          "name": "Local Model",
          "contextWindow": 196608,
          "maxTokens": 8192,
          "cost": { "input": 0, "output": 0, "cacheRead": 0, "cacheWrite": 0 },
        }]
      }
    }
  }
}
```

**Hybrid config**: hosted primary, local fallback, of omgekeerd.

**COCREATORS heeft dit niet**. Breuklijn #7.

## Doctor command

`openclaw doctor` — comprehensive health check:

```
$ openclaw doctor
✓ Gateway running on port 18789
✓ WhatsApp Web connected
✓ Anthropic auth profile valid (chris@gmail.com)
✗ OpenAI API key missing
  → Fix: openclaw models auth paste-token --provider openai
✓ Database reachable
✓ 12 models configured, 3 enabled
✓ Cache warmed up
```

Quick fixes die het kan suggesten:
- Missing credentials → guided paste flow
- Expired tokens → refresh
- Network issues → diagnosis
- Config errors → show fix commands

**COCREATORS heeft een `/status` command** in zowel `bin/cocreatie` als de daemon, maar **geen `doctor` met fix suggesties**. Dit is een gewaardeerd patroon om te stelen.

## Models subcommands

`openclaw models <subcommand>`:

- `list` — beschikbare modellen
- `set <id>` — default model wijzigen
- `scan` — runtime discovery over alle providers
- `auth` — auth profile management
- `fallbacks` — fallback chain config
- `image-fallbacks` — image model fallbacks
- `status` — configured model state

**COCREATORS**: deze commands zijn er niet. Model beheer gaat alleen via de browser admin UI.

## API key rotation via env vars

Uit `docs/concepts/model-providers.md:120-131`:

```
OPENCLAW_LIVE_<PROVIDER>_KEY   (single live override, highest priority)
<PROVIDER>_API_KEYS            (comma or semicolon list)
<PROVIDER>_API_KEY             (primary key)
<PROVIDER>_API_KEY_*           (numbered list)
```

Voorbeeld voor OpenAI:
```bash
OPENAI_API_KEYS="sk-org1,sk-org2,sk-legacy"
OPENAI_API_KEY_1="sk-specific1"
OPENAI_API_KEY_2="sk-specific2"
```

**Rotation logic**:
- Priority order: dedupe, sort
- Retry alleen op rate limit (429, quota, resource exhausted)
- Non-rate-limit failures fail immediately

**COCREATORS heeft multi-credential via DB** maar geen env-var-based config. OpenClaw's pattern is handiger voor dev/CI scenarios.

## API type abstraction

Uit `docs/concepts/model-providers.md:47-50`:

```
- auth[].run / auth[].runNonInteractive: provider owns onboarding/login
- wizard.setup / wizard.modelPicker: provider owns auth-choice labels
- catalog: provider appears in models.providers
- resolveDynamicModel: provider accepts model ids not in static catalog
- ...23 hooks totaal
```

**Provider owns zijn eigen behavior**. Core code is generic. Dit is **het grootste architecturale verschil** met COCREATORS's hardcoded switch.

## Wat COCREATORS heeft gestolen

✅ **Auth profiles pattern** — `lib/providers/auth-profiles.ts:1-3` commenten "Ported from OpenClaw"
✅ **Streaming retry pattern** — `lib/providers/streaming.ts:2-3` commenten "Ported from OpenClaw: pi-embedded-runner/run/attempt.ts"
✅ **Pi-ai library gebruik** — via `pi-ai-adapter.ts` + daemon
✅ **`openai-codex-responses` apiType** voor Codex OAuth

## Wat COCREATORS nog zou moeten stelen

❌ **Plugin SDK** — 23 hooks pattern (grootste win)
❌ **Doctor command** met fix suggesties
❌ **Models subcommands** — list/set/scan/auth/fallbacks
❌ **Cross-model fallback chain** (in volledig gebruik)
❌ **Local models support** (Ollama, LM Studio)
❌ **Longer cooldowns** (1u cap, billing differentiatie)
❌ **Session stickiness** voor cache warming
❌ **Env var credential rotation** voor dev workflows

## OpenClaw als runtime gebruiken (in plaats van stelen)?

Eerder in de sessie bekeken als optie: COCREATORS kan `openclaw gateway` runnen als sidecar op port 18789 en de Next.js app kan er via HTTP naar praten via `openai-http-api`.

**Voordelen**:
- Geen eigen provider routing onderhouden
- Automatische updates via `openclaw update`
- Multi-channel voor gratis (WhatsApp, Telegram, Discord)
- Plugin SDK beschikbaar
- `doctor`, `models`, `agents` commands gratis

**Nadelen**:
- Extra proces draaien
- OpenClaw state split van COCREATORS state (`~/.openclaw/` vs Prisma DB)
- Minder control over het exact gedrag
- Credential migratie van `ProviderConnection` naar `~/.openclaw/agents/<id>/agent/auth-profiles.json`

**Alternatief voor Chris's visie**: niet gebruikt in deze docs, maar worth considering voor future architecture.

## File locaties

| Item | Pad |
|---|---|
| Binary | `/opt/homebrew/bin/openclaw` |
| Package | `/opt/homebrew/lib/node_modules/openclaw/` |
| Skills | `/opt/homebrew/lib/node_modules/openclaw/skills/` |
| Docs | `/opt/homebrew/lib/node_modules/openclaw/docs/` |
| Source (dist) | `/opt/homebrew/lib/node_modules/openclaw/dist/` |
| Plugin SDK types | `/opt/homebrew/lib/node_modules/openclaw/dist/plugin-sdk/` |

Je kunt lokaal naar deze files navigeren voor verder onderzoek.
