# pi-ai Adapter — `lib/providers/pi-ai-adapter.ts`

208 regels code. Een speciaal pad voor **OpenAI Codex OAuth**. Bestaat omdat de Vercel AI SDK (`@ai-sdk/openai`) niet naadloos werkt met de `chatgpt.com/backend-api` endpoint die OpenAI Codex OAuth tokens vereist.

## Waarom bestaat dit?

OpenAI heeft twee endpoints:

1. **`api.openai.com/v1`** — voor API keys (sk-...). Werkt met `createOpenAI({ apiKey })` in Vercel AI SDK. Dit is wat iedereen standaard gebruikt.

2. **`chatgpt.com/backend-api`** — voor OAuth tokens van ChatGPT/Codex subscriptions. Een **andere API shape** (Codex Responses API) die de Vercel AI SDK niet out of the box ondersteunt.

De pi-ai library van Mario Zechner heeft wel een implementatie voor dit backend-api pad, gemarkeerd als `api: "openai-codex-responses"`. COCREATORS heeft deze integratie uit OpenClaw's `openai-codex-provider.ts` gekopieerd.

**Eindresultaat**: wanneer een COCREATORS user OAuth connected met OpenAI via Codex, gaan zijn chat requests via dit adapter pad, niet via de gewone `getModelForUser` flow.

## Codex model map

Regel 10-27:

```typescript
const CODEX_DEFAULT_MODEL = "gpt-5.4"

const CODEX_MODEL_MAP: Record<string, string> = {
  // Directe Codex model IDs
  "gpt-5.4": "gpt-5.4",
  "gpt-5.3-codex": "gpt-5.3-codex",
  "gpt-5.3-codex-spark": "gpt-5.3-codex-spark",
  "gpt-5.2-codex": "gpt-5.2-codex",
  "gpt-5.2": "gpt-5.2",
  
  // Oude OpenAI model IDs → redirect naar Codex default
  "gpt-4o": CODEX_DEFAULT_MODEL,
  "gpt-4o-mini": CODEX_DEFAULT_MODEL,
  "gpt-4.1": CODEX_DEFAULT_MODEL,
  "gpt-4.1-mini": CODEX_DEFAULT_MODEL,
  "gpt-4.1-nano": CODEX_DEFAULT_MODEL,
  "o3": CODEX_DEFAULT_MODEL,
  "o3-mini": CODEX_DEFAULT_MODEL,
  "o4-mini": CODEX_DEFAULT_MODEL,
}
```

**Kritiek gedrag**: als een user in de UI `gpt-4o` kiest maar via OAuth verbonden is, wordt er **stilzwijgend** `gpt-5.4` gebruikt in plaats van `gpt-4o`. De user ziet "ik praat met gpt-4o" maar praat eigenlijk met `gpt-5.4`. **Dit is user-facing verwarring**.

De reden: de `chatgpt.com/backend-api` endpoint accepteert alleen een beperkte set model IDs (de gpt-5.x reeks). Een poging om `gpt-4o` te sturen geeft een 400 of 403 error. Door te mappen naar `gpt-5.4` krijgt de user altijd een werkend antwoord.

**Audit bevinding**: dit is bottleneck #6 uit de AI agnostic audit. De mapping zou in config moeten staan (niet hardcoded), en de UI zou moeten laten zien dat model X wordt gesubstitueerd voor model Y. Zie `../09-audit/bottlenecks.md`.

## `createCodexModel(modelName)` — regel 33-48

Maakt een `pi-ai` Model object dat wordt doorgegeven aan `streamSimple()`:

```typescript
export function createCodexModel(modelName: string): Model<"openai-codex-responses"> {
  const codexModelId = CODEX_MODEL_MAP[modelName] ?? modelName
  const isReasoning = codexModelId.startsWith("o3") || codexModelId.startsWith("o4")
  return {
    id: codexModelId,
    name: codexModelId,
    api: "openai-codex-responses",
    provider: "openai-codex",
    baseUrl: "https://chatgpt.com/backend-api",
    reasoning: isReasoning,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 128000,
    maxTokens: 16384,
  }
}
```

**Hardcoded waarden**:
- `contextWindow: 128000` — voor ALLE Codex modellen, ongeacht wat de modellen werkelijk ondersteunen
- `maxTokens: 16384` — idem
- `cost: { 0, 0, 0, 0 }` — alle kosten op nul gezet (Codex OAuth heeft geen per-token billing, het is subscription-based)
- `input: ["text"]` — geen images, geen audio
- `reasoning` wordt afgeleid van model prefix (`o3*` of `o4*`)

## `streamCodexResponse(params): Response` — regel 58-145

De hoofdfunctie die wordt aangeroepen vanuit `/api/chat/[id]/stream/route.ts` wanneer een OpenAI OAuth connection actief is:

```typescript
export function streamCodexResponse(params: {
  model: string
  apiKey: string
  messages: Array<{ role: string; content: string }>
  systemPrompt?: string
}): Response
```

### Stap 1: Bouw pi-ai messages (regel 67-84)

```typescript
const piMessages = params.messages
  .filter((m) => m.role === "user" || m.role === "assistant")
  .map((m) => {
    if (m.role === "user") {
      return {
        role: "user",
        content: m.content,
        timestamp: Date.now(),  // pi-ai UserMessage vereist timestamp
      }
    }
    return {
      role: "assistant",
      content: [{ type: "text", text: m.content }],
      api: "openai-codex-responses",
      provider: "openai-codex",
      model: params.model,
    }
  })
```

De pi-ai library heeft een ander message format dan Vercel AI SDK. User messages moeten een `timestamp` hebben, assistant messages moeten de `api`/`provider`/`model` metadata bijgevoegd hebben.

**System messages worden gefilterd** (`filter` op regel 68) — de system prompt wordt los meegegeven in de context.

### Stap 2: Build context (regel 86-89)

```typescript
const context: Context = {
  systemPrompt: params.systemPrompt || "You are a helpful assistant.",
  messages: piMessages,
}
```

**Kritiek detail**: de chatgpt.com backend-api **vereist een non-empty system prompt**. Als de caller geen system prompt meegeeft wordt er een default `"You are a helpful assistant."` gebruikt. Zonder system prompt krijg je een `"Instructions are required"` error van OpenAI.

### Stap 3: Vertaal pi-ai events → Vercel data stream (regel 93-137)

```typescript
const readable = new ReadableStream({
  async start(controller) {
    try {
      const stream = streamSimple(piModel, context, { apiKey: params.apiKey })
      
      for await (const event of stream) {
        if (event.type === "text_delta") {
          // Vercel AI SDK data stream format: 0:"escaped text"\n
          const escaped = JSON.stringify(event.delta)
          controller.enqueue(encoder.encode(`0:${escaped}\n`))
        } else if (event.type === "done") {
          // Send finish event
          const usage = event.message?.usage
          const finishData = JSON.stringify({
            finishReason: "stop",
            usage: {
              promptTokens: usage?.input ?? 0,
              completionTokens: usage?.output ?? 0,
            },
          })
          controller.enqueue(encoder.encode(`d:${finishData}\n`))
          controller.close()
          return
        } else if (event.type === "error") {
          controller.error(new Error("Stream error from provider"))
          return
        }
      }
      
      // Als de stream eindigt zonder done event: graceful close
      const finishData = JSON.stringify({ finishReason: "stop", usage: { promptTokens: 0, completionTokens: 0 } })
      controller.enqueue(encoder.encode(`d:${finishData}\n`))
      controller.close()
    } catch (err) {
      controller.error(err)
    }
  },
})
```

**Vercel AI Data Stream format**:
- Text chunks: `0:"escaped text"\n` — prefix `0:`
- Done event: `d:{"finishReason":"stop","usage":{...}}\n` — prefix `d:`

Dit format is wat `useChat` hook in de frontend parseert. Door events te vertalen van pi-ai's `text_delta`/`done`/`error` events naar deze strings, kan de frontend de Codex response behandelen alsof het een normale Vercel AI SDK stream is.

### Stap 4: Return Response (regel 139-144)

```typescript
return new Response(readable, {
  headers: {
    "Content-Type": "text/plain; charset=utf-8",
    "X-Vercel-AI-Data-Stream": "v1",
  },
})
```

De `X-Vercel-AI-Data-Stream: v1` header vertelt de `useChat` hook dat dit een data stream is.

## `generateCodexObject<T>()` — regel 155-208

Een tweede adapter voor structured output (JSON object generation). Gebruikt wanneer COCREATORS `generateObject()` wil doen via de Codex endpoint:

```typescript
export async function generateCodexObject<T>(params: {
  model: string
  apiKey: string
  system: string
  prompt: string
  schemaDescription: string
}): Promise<T>
```

### Aanpak

Omdat pi-ai altijd streamt en geen native `generateObject` biedt:

1. Stuur een system prompt die instrueert **"Antwoord ALLEEN met geldig JSON"** (regel 165-173):
   ```
   BELANGRIJK: Antwoord ALLEEN met een geldig JSON object.
   Geen uitleg, geen markdown, geen ```json blokken — puur JSON.
   
   Het JSON object moet dit schema volgen:
   {schemaDescription}
   ```

2. Stream de response, accumuleer alle text_delta events (regel 186-198)

3. Parse de JSON uit de volledige text. Handle ``` ```json``` ``` wraps die de model ondanks instructies soms geeft (regel 201-205):
   ```typescript
   const fenceMatch = jsonText.match(/```(?:json)?\s*([\s\S]*?)```/)
   if (fenceMatch) {
     jsonText = fenceMatch[1].trim()
   }
   ```

4. Return via `JSON.parse<T>()`.

**Zwakheid**: geen schema validation. Als het model JSON genereert dat niet matcht met `T`, krijg je een runtime error. Voor robuustheid zou je dit moeten combineren met Zod validation.

**Gebruikers**: typisch voor onboarding flows die bedrijfsinformatie willen extracten (business profile, branche detection).

## Hoe wordt dit aangeroepen?

In `app/src/app/api/chat/[id]/stream/route.ts` is er een detectie:

```typescript
// Pseudocode gebaseerd op CLAUDE.md beschrijving
const connection = await prisma.providerConnection.findFirst({
  where: { userId, provider: 'openai', authType: 'oauth', isActive: true }
})

if (connection) {
  // Gebruik pi-ai adapter pad
  return streamCodexResponse({ model, apiKey: decrypted, messages, systemPrompt })
} else {
  // Gebruik gewone Vercel AI SDK pad via getModelForUser
  const { model: aiModel } = await getModelForUser(userId, modelId)
  const result = streamText({ model: aiModel, messages, system: systemPrompt })
  return result.toDataStreamResponse()
}
```

Dit is het **dual-path** gedrag voor OpenAI:
- OAuth → pi-ai adapter (chatgpt.com/backend-api)
- API key → Vercel AI SDK direct (api.openai.com/v1)

## Wat deze file in essentie is

Een **brug** tussen twee verschillende conventies:
- **Input side**: Vercel AI SDK's `useChat` → wil Vercel AI Data Stream response
- **Output side**: chatgpt.com/backend-api → werkt alleen met pi-ai's `streamSimple`
- **Adapter**: deze file vertaalt pi-ai events naar Vercel data stream format

Zonder deze file zou COCREATORS geen OpenAI Codex OAuth ondersteunen.

## Issues

1. **Hardcoded CODEX_MODEL_MAP** — nieuwe Codex modellen vereisen code push. Zie audit bottleneck #6.
2. **Stille model substitution** — user kiest X, krijgt Y. Geen UI hint.
3. **Cost hardcoded op 0** — Codex subscription pricing valt buiten COCREATORS's budget tracking. UsageLog krijgt cost: 0 voor Codex calls.
4. **Hardcoded contextWindow/maxTokens** — alle modellen gelijk, ongeacht werkelijke capaciteit.
5. **Geen tool support** — deze adapter streamt alleen text. Voor tool use moet je een andere route. De daemon (`server.js`) gebruikt ook pi-ai maar met een eigen tool loop.
6. **Dubbele pi-ai integratie** — pi-ai wordt op 2 plekken gebruikt: hier (web app, alleen Codex) én in `cocreatie-cli/server.js` (daemon, alle providers). De daemon omzeilt dit adapter omdat het zelf met pi-ai praat.

## File:line reference

| Functie | Regels |
|---|---|
| `CODEX_DEFAULT_MODEL` | 10 |
| `CODEX_MODEL_MAP` | 11-27 |
| `createCodexModel` | 33-48 |
| `streamCodexResponse` | 58-145 |
| Pi-ai message conversion | 67-84 |
| Default system prompt | 87 |
| Stream event handler | 100-123 |
| Vercel data stream format: text | 103-104 |
| Vercel data stream format: done | 106-116 |
| `generateCodexObject` | 155-208 |
| JSON-only system prompt | 165-173 |
| JSON extraction met fence match | 201-205 |
