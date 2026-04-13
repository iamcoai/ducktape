# Request Flow — User AI Chat

Sequence diagram van wat er gebeurt als een normale user een bericht stuurt in de chat. Dit is het "web AI chat" pad (niet de admin daemon).

```
User (Browser)          Next.js API route            Provider lib                  External Provider
   │                         │                           │                               │
   │  [1] typt "Hallo"      │                           │                               │
   │  useChat.append()       │                           │                               │
   │──────────────────────▶ │                           │                               │
   │                         │                           │                               │
   │  [2] POST /api/chat/    │                           │                               │
   │      [id]/stream        │                           │                               │
   │      body: { messages,  │                           │                               │
   │              model }    │                           │                               │
   │                         │                           │                               │
   │                         │  [3] auth() check         │                               │
   │                         │──────────▶                │                               │
   │                         │  ◀────────  user session  │                               │
   │                         │                           │                               │
   │                         │  [4] loadChatSession      │                               │
   │                         │──────────▶ Prisma         │                               │
   │                         │  ◀────────  ChatSession   │                               │
   │                         │                           │                               │
   │                         │  [5] resolveModel         │                               │
   │                         │  (body.model ||           │                               │
   │                         │   session.model ||        │                               │
   │                         │   getDefaultModel())      │                               │
   │                         │                           │                               │
   │                         │  [6] checkGuardrails(     │                               │
   │                         │    userId, model)         │                               │
   │                         │──────────▶                │                               │
   │                         │  aiEnabled? allowlist?    │                               │
   │                         │  budget? daily limit?     │                               │
   │                         │  ◀──────── { allowed }    │                               │
   │                         │                           │                               │
   │  ────── IF NOT ALLOWED: 403 Forbidden ───────        │                               │
   │                         │                           │                               │
   │                         │  [7] knowledgeInjection   │                               │
   │                         │  queryKnowledgeForAgent() │                               │
   │                         │──────────▶ knowledge-     │                               │
   │                         │             query.ts      │                               │
   │                         │  ◀──────── topN docs      │                               │
   │                         │             voor context  │                               │
   │                         │                           │                               │
   │                         │  [8] Check OpenAI OAuth   │                               │
   │                         │  special case             │                               │
   │                         │──────────▶ Prisma         │                               │
   │                         │  ◀──────── connection?    │                               │
   │                         │                           │                               │
   │       ┌─────────────────┴──────────┐                │                               │
   │       │                            │                │                               │
   │    Codex OAuth pad          Normale pad              │                               │
   │       │                            │                │                               │
   │       │ [9a] streamCodex           │ [9b] getModelForUser(                          │
   │       │     Response()             │      userId, modelId)                          │
   │       │                            │                │                               │
   │       │ pi-ai-adapter.ts:58        │ provider-routing.ts:29                         │
   │       │                            │                │                               │
   │       │ createCodexModel()         │ parseModelId                                   │
   │       │                            │ resolveProviderCredential                      │
   │       │ streamSimple(pi-ai)        │ Order(userId, provider)                        │
   │       │                            │                │                               │
   │       │                            │ for each cred:                                 │
   │       │                            │  getDecryptedCredential                        │
   │       │                            │  (OAuth refresh if needed)                     │
   │       │                            │                │                               │
   │       │                            │  if OpenAI api_key:                            │
   │       │                            │    baseURL = api.openai.com/v1                 │
   │       │                            │                │                               │
   │       │                            │  switch apiType:                               │
   │       │                            │    createOpenAI/                               │
   │       │                            │    createAnthropic/                            │
   │       │                            │    createGoogleGenAI                           │
   │       │                            │                │                               │
   │       │                            │  return model instance                         │
   │       │                            │                │                               │
   │       │                            │  catch: continue naar volgende cred            │
   │       │                            │                │                               │
   │       │                            │  als alle credentials fail:                    │
   │       │                            │    fallback naar OpenRouter                    │
   │       │                            │                │                               │
   │       │  [10a]                     │                │                               │
   │       │  pi-ai streamSimple        │  [10b] streamText(model, messages)            │
   │       │     direct API call        │──────────────────────────────────▶            │
   │       │──────────────▶             │                │                               │
   │       │  chatgpt.com/              │                │ api.anthropic.com /etc        │
   │       │   backend-api              │                │                               │
   │       │                            │                │                               │
   │       │  [11a] text_delta events   │  [11b] Vercel AI Data Stream                  │
   │       │                            │                │ 0:"Hallo"\n                   │
   │       │  Adapter vertaalt naar     │                │ 0:"!"\n                       │
   │       │  Vercel data stream format:│                │ d:{"finishReason":"stop",...}  │
   │       │  0:"Hallo"\n               │                │                               │
   │       │  0:"!"\n                   │                │                               │
   │       │  d:{...}\n                 │                │                               │
   │       │                            │                │                               │
   │       └──────────┬─────────────────┘                │                               │
   │                  │                                  │                               │
   │                  │ Return Response                  │                               │
   │                  │ (streaming)                      │                               │
   │                  ▼                                  │                               │
   │  [12] Browser receives stream                       │                               │
   │  useChat parses data stream events                  │                               │
   │  state.messages updated incrementally              │                               │
   │  UI re-renders per chunk                           │                               │
   │ ◀────────────────────────                          │                               │
   │                                                     │                               │
   │                         │  [13] onFinish callback   │                               │
   │                         │  (in streamText options)  │                               │
   │                         │                           │                               │
   │                         │  INSERT INTO UsageLog {   │                               │
   │                         │    userId, model, tokens, │                               │
   │                         │    cost, endpoint,        │                               │
   │                         │    latencyMs              │                               │
   │                         │  }                        │                               │
   │                         │                           │                               │
   │                         │  INSERT INTO Message {    │                               │
   │                         │    sessionId, role:       │                               │
   │                         │    'assistant', content   │                               │
   │                         │  }                        │                               │
   │                         │                           │                               │
   │                         │  markCredentialSuccess(   │                               │
   │                         │    credentialId)          │                               │
   │                         │                           │                               │
   │  [14] Message compleet  │                           │                               │
   │  User kan nieuw bericht  │                           │                               │
   │  sturen                  │                           │                               │
```

## Stap voor stap

### [1-2] User input
User typt, `useChat` hook fired `POST /api/chat/[id]/stream` met messages array + optional model override.

### [3] Auth
`auth()` uit `lib/auth.ts` verifieert NextAuth session cookie. Returnt user ID of null (→ 401).

### [4] Load chat session
`prisma.chatSession.findUnique` — gets the session record. 404 als niet gevonden of niet van deze user.

### [5] Resolve model (waterfall)
```typescript
const model = body.model || chatSession.model || await getDefaultModel()
```
Priority: request → session default → app default.

### [6] Guardrails
`checkGuardrails(userId, model)` — 6 checks uit `openrouter-config.ts:79-177`. Return `{ allowed: boolean, reason?: string }`.

Als `allowed: false` → **HTTP 403** met reason in body. Flow stopt hier.

### [7] Knowledge injection
`queryKnowledgeForAgent(chatSession.agentId, lastUserMessage, { limit: 5, userId })` — BM25 scoring over knowledge base, returnt top 5 relevant docs. Wordt in system prompt gemerged.

### [8] OpenAI Codex detection
Check of user een active `ProviderConnection` heeft met `provider === 'openai' && authType === 'oauth' && isActive === true`. Zo ja + model starts met `openai/`: gebruik `streamCodexResponse` pad.

### [9a] Codex pad
`streamCodexResponse` uit `pi-ai-adapter.ts:58`:
- `createCodexModel(modelName)` — mapt naar gpt-5.4 via CODEX_MODEL_MAP
- `streamSimple(piModel, context, { apiKey })` — pi-ai native streaming
- Vertaalt events naar Vercel AI Data Stream format on-the-fly

### [9b] Normale pad
`getModelForUser(userId, modelId)` uit `provider-routing.ts:29`:
- `parseModelId` → providerId + modelName
- `resolveProviderCredentialOrder` → gesorteerde credential lijst
- Voor elke credential: decrypt, check custom baseUrl, create AI SDK model via switch op apiType
- Eerste werkende wordt teruggegeven
- Fallback naar OpenRouter als niks werkt

### [10] External API call
De AI SDK stuurt een POST naar de provider's endpoint (api.anthropic.com, api.openai.com, chatgpt.com/backend-api, openrouter.ai). Native streaming via server-sent events.

### [11] Stream response
Responses komen terug als stream chunks. Frontend parseert via `useChat` hook.

### [12] UI updates
De `useChat` hook update `messages` state incrementeel per chunk. React re-rendered de chat weergave per update.

### [13] onFinish callback
Wanneer de stream klaar is:
- `UsageLog` row wordt geïnsert met tokens + cost
- `Message` row wordt opgeslagen (assistant response)
- Credential wordt gemarkeerd als success via `markCredentialSuccess`

### [14] Done
User kan volgende bericht sturen. De cycle herhaalt.

## Error paths

| Step | Error | Wat gebeurt |
|---|---|---|
| [3] auth | Niet ingelogd | 401 Unauthorized |
| [4] loadChatSession | Not found / andere user | 404 Not Found |
| [6] guardrails | Allowlist / budget / limit | 403 Forbidden + reason |
| [9] getModelForUser | Geen credential + geen OpenRouter | Error → 500 |
| [10] provider call | 429 rate limit | Next credential tried, of fallback OpenRouter |
| [10] provider call | 401 auth error | Credential marked error, next tried |
| [10] provider call | Timeout / network | Error → 500 of retry in streamWithRetry |
| [13] UsageLog insert | DB error | Request succeeded al, error alleen gelogd |

## Niet in deze flow

- **Geen tool execution** — pure text generation
- **Geen slash command handling** — Admin chat heeft dat, web chat niet
- **Geen image/audio support** — alleen text messages
- **Geen session compaction** — lange chats blijven volledig in context (kan duur worden)

## Cross-references

- Provider layer details: `../01-provider-layer/`
- Web chat pad uitleg: `../04-chat-paths/ai-chat-web.md`
- Pi-ai adapter: `../01-provider-layer/pi-ai-adapter.md`
- Guardrails: `../03-models/guardrails.md`
- Credential resolution: `../02-credentials/`
