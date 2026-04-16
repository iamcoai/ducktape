# Provider Layer

De provider layer is de kern van COCREATORS's AI agnostic architectuur. Het is de laag tussen "user wil een chat sturen met model X" en "HTTP POST naar provider endpoint Y met credential Z".

## Files in deze laag

Alle files leven in `app/src/lib/providers/` behalve `provider-routing.ts` die op `app/src/lib/` niveau staat.

| File | Regels | Verantwoordelijkheid | Document |
|---|---|---|---|
| `lib/providers/registry.ts` | 579 | Provider + model declaraties (static catalog) | `registry.md` |
| `lib/provider-routing.ts` | 109 | `getModelForUser(userId, modelId)` — de entry function | `routing.md` |
| `lib/providers/auth-profiles.ts` | 223 | Multi-credential rotation + cooldowns + OAuth refresh | `auth-profiles.md` |
| `lib/providers/streaming.ts` | 193 | `streamWithRetry()` — retry + fallback chain | `streaming.md` |
| `lib/providers/pi-ai-adapter.ts` | 208 | OpenAI Codex OAuth via chatgpt.com/backend-api | `pi-ai-adapter.md` |
| `lib/providers/types.ts` | ? | Type definities (ProviderDefinition, ModelDefinition, etc.) | inline in `registry.md` |

## Conceptuele lagen

```
┌────────────────────────────────────────────────────────────┐
│   Caller (API route, Wiki Maintainer, Agent execute, ...)  │
└────────────────────────────┬───────────────────────────────┘
                             │
                             │ getModelForUser(userId, "openai/gpt-4o")
                             ▼
┌────────────────────────────────────────────────────────────┐
│              provider-routing.ts                            │
│   1. parseModelId("openai/gpt-4o") → { openai, gpt-4o }    │
│   2. resolveProviderCredentialOrder(userId, "openai")      │
│   3. For each credential: decrypt → create AI SDK model    │
│   4. Return first working model, else fallback OpenRouter  │
└────────────────────────────┬───────────────────────────────┘
                             │
                             │ uses
                             ▼
┌────────────────────────────────────────────────────────────┐
│              auth-profiles.ts                               │
│   - resolveProviderCredentialOrder() — sorted credentials  │
│   - evaluateCredentialEligibility() — inactive/cooldown?   │
│   - getDecryptedCredential() — decrypt + refresh OAuth     │
│   - markCredentialError() — exponential backoff            │
│   - markCredentialSuccess() — clear error state            │
│   - refreshOAuthToken() — OAuth refresh flow               │
│   - clearExpiredCooldowns() — cleanup on read              │
└────────────────────────────┬───────────────────────────────┘
                             │
                             │ reads from
                             ▼
┌────────────────────────────────────────────────────────────┐
│              Prisma: ProviderConnection                     │
│   encrypted credentials + metadata + cooldown state        │
└────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────┐
│              registry.ts                                    │
│   Static catalog: 14 providers × 58 models                 │
│   - ProviderDefinition[] PROVIDERS                         │
│   - getProvider(id), getAllProviders(),                    │
│     parseModelId(), getModelDefinition(), validateApiKey() │
└────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────┐
│              streaming.ts                                   │
│   streamWithRetry() — higher-level wrapper met:            │
│   - Multi-model fallback loop (primary + fallbackModels)   │
│   - Per-credential retry loop met exponential backoff      │
│   - Rate limit / auth error → skip credential              │
│   - Usage accumulator voor token tracking                  │
│   - OpenRouter fallback als alle direct credentials falen  │
└────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────┐
│              pi-ai-adapter.ts                               │
│   Speciaal pad voor OpenAI Codex OAuth:                    │
│   - JWT decode → accountId extractie                       │
│   - Model mapping gpt-4o → gpt-5.4                         │
│   - Call naar chatgpt.com/backend-api (niet api.openai.com)│
│   - Vertaalt pi-ai event stream naar Vercel AI SDK format  │
└────────────────────────────────────────────────────────────┘
```

## Twee entry points voor AI calls

Er zijn twee plekken waar callers de provider layer aanroepen:

### 1. `getModelForUser(userId, modelId)` — lightweight

Voor simpele use cases waar je alleen een AI SDK model object wilt hebben om mee te streamen. Geeft:
- First eligible credential
- Direct AI SDK model (via `createOpenAI` / `createAnthropic` / `createGoogleGenerativeAI`)
- Fallback naar OpenRouter als er niks werkt

**Gebruikers**: `/api/chat/[id]/stream/route.ts`, `/api/agents/[id]/execute/route.ts`, `wiki/maintainer.ts`.

### 2. `streamWithRetry(params)` — rijke wrapper

Voor use cases waar je retry logic en model fallback wilt:
- Probeert primary model, dan `fallbackModels[]`
- Per model: probeert alle credentials, met retry per credential (max 2 met exponential backoff)
- Rate limit (`429`) of auth error (`401`/`403`) → skip credential
- Mark success/error op credential na afloop
- Usage accumulator voor cost tracking

**Gebruikers**: bedoeld voor toekomstig gebruik, **niet veel actief in gebruik** in de huidige codebase. De meeste chat routes gebruiken direct `getModelForUser` + inline `streamText`.

## Flow bij een user chat message

1. User in browser typt "Hallo" → `useChat` hook
2. POST `/api/chat/[id]/stream` met `{ messages, model: "anthropic/claude-opus-4.6" }`
3. Route handler roept `getModelForUser(userId, "anthropic/claude-opus-4.6")`
4. `provider-routing.ts` split naar `{ providerId: "anthropic", modelName: "claude-opus-4.6" }`
5. `resolveProviderCredentialOrder(userId, "anthropic")` returnt gesorteerde lijst credentials
6. Voor elke credential: decrypt → `createAnthropic({ apiKey, baseURL }).models("claude-opus-4.6")`
7. Eerste die werkt wordt teruggegeven als AI SDK model
8. Route handler streamt via `streamText({ model, messages, system })`
9. Response via Vercel AI data stream formaat terug naar browser

Als stap 5 een lege array teruggeeft (geen credentials voor Anthropic) of stap 6 faalt voor alle credentials: fallback naar OpenRouter met `createOpenRouter({ apiKey: openRouterKey })(modelId)`.

## Wat deze laag NIET doet

- **Geen model allowlist check** — dat doet `checkGuardrails()` in `openrouter-config.ts`, aangeroepen apart
- **Geen budget check** — idem, `checkGuardrails()`
- **Geen usage logging** — dat gebeurt in de `onFinish` callback van `streamText` door de caller
- **Geen pricing berekening** — dat gebeurt in `estimateAgentCost()` (gedupliceerd op 3 plekken, zie `09-audit/bottlenecks.md`)
- **Geen admin UI** — die leeft in `app/src/app/admin/ai-provider-tab.tsx` en `/api/admin/providers/*`
- **Geen runtime model discovery** — behalve specifiek voor OpenRouter in `/api/admin/openrouter/models/route.ts`

## Cross‑references

- Credential storage en encryption: `../02-credentials/`
- Model catalog en pricing: `../03-models/`
- Hoe de daemon dit omzeilt: `../04-chat-paths/admin-chat-daemon.md`
- Specifieke file walkthroughs: `registry.md`, `routing.md`, `auth-profiles.md`, `streaming.md`, `pi-ai-adapter.md`
