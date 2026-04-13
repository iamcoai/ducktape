# AI Chat (Web) — `/api/chat/[id]/stream`

De "normale" AI chat pipeline die elke user gebruikt. Pure web implementatie, gebaseerd op Vercel AI SDK, met provider routing en OpenAI Codex special case.

## Entry point

**Frontend**: `app/src/app/chat/[sessionId]/page.tsx` + `useChat` hook uit Vercel AI SDK.

**Backend**: `app/src/app/api/chat/[id]/stream/route.ts` — POST endpoint die messages streamt.

**Transport**: HTTP POST → Vercel AI Data Stream response format.

## Request shape

```typescript
POST /api/chat/[sessionId]/stream
Body: {
  messages: Array<{
    role: 'user' | 'assistant' | 'system',
    content: string
  }>,
  model?: string  // Optioneel, override van ChatSession.model
}
```

De `messages` array komt uit `useChat`'s chat history + het nieuwe user bericht. De Vercel AI SDK handelt de accumulation automatisch af.

## Backend flow

Basis structuur (pseudocode op basis van bekende patterns):

```typescript
// app/src/app/api/chat/[id]/stream/route.ts

import { streamText } from 'ai'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getModelForUser } from '@/lib/provider-routing'
import { checkGuardrails } from '@/lib/openrouter-config'
import { streamCodexResponse } from '@/lib/providers/pi-ai-adapter'
import { queryKnowledgeForAgent } from '@/lib/knowledge-query'

export async function POST(req, { params }) {
  // 1. Auth
  const session = await auth()
  if (!session?.user?.id) {
    return new Response('Unauthorized', { status: 401 })
  }
  
  const { id: sessionId } = await params
  const body = await req.json()
  
  // 2. Load chat session
  const chatSession = await prisma.chatSession.findUnique({
    where: { id: sessionId, userId: session.user.id }
  })
  if (!chatSession) return new Response('Not found', { status: 404 })
  
  // 3. Determine model (waterfall)
  const model = body.model || chatSession.model || await getDefaultModel()
  
  // 4. Guardrails check
  const guardrailCheck = await checkGuardrails(session.user.id, model)
  if (!guardrailCheck.allowed) {
    return new Response(JSON.stringify({ error: guardrailCheck.reason }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  
  // 5. OpenAI Codex OAuth detection (special path)
  const openaiOauthConn = await prisma.providerConnection.findFirst({
    where: {
      userId: session.user.id,
      provider: 'openai',
      authType: 'oauth',
      isActive: true,
    }
  })
  
  if (openaiOauthConn && model.startsWith('openai/')) {
    // Use pi-ai adapter for Codex
    const { apiKey } = await getDecryptedCredential(openaiOauthConn.id)
    return streamCodexResponse({
      model: model.slice('openai/'.length),
      apiKey,
      messages: body.messages,
      systemPrompt: buildSystemPrompt(...)
    })
  }
  
  // 6. Normal path: getModelForUser
  const { model: aiModel, credentialId } = await getModelForUser(session.user.id, model)
  
  // 7. Knowledge injection (if user mentions @docs)
  const lastUserMsg = body.messages.filter(m => m.role === 'user').pop()
  const knowledgeResults = await queryKnowledgeForAgent(
    chatSession.agentId,
    lastUserMsg.content,
    { limit: 5, userId: session.user.id }
  )
  
  let systemPrompt = chatSession.systemPrompt || defaultSystemPrompt
  if (knowledgeResults.length > 0) {
    const ctx = knowledgeResults.map(r => `--- ${r.source} ---\n${r.content}`).join('\n\n')
    systemPrompt = `${systemPrompt}\n\n## Kennisbank\n${ctx}`
  }
  
  // 8. Stream response
  const result = streamText({
    model: aiModel,
    system: systemPrompt,
    messages: body.messages,
    onFinish: async ({ usage }) => {
      // 9. Log usage + cost
      await prisma.usageLog.create({
        data: {
          userId: session.user.id,
          model,
          tokens: usage?.totalTokens ?? 0,
          promptTokens: usage?.promptTokens ?? 0,
          completionTokens: usage?.completionTokens ?? 0,
          cost: estimateCost(model, usage?.totalTokens ?? 0),
          endpoint: `/api/chat/${sessionId}/stream`,
        }
      })
      
      // 10. Save message to DB
      await prisma.message.create({
        data: {
          sessionId,
          role: 'assistant',
          content: /* accumulated text from stream */,
          model,
          tokens: usage?.totalTokens,
        }
      })
    }
  })
  
  return result.toDataStreamResponse()
}
```

*(Dit is een reconstructie — exacte implementatie kan afwijken in details.)*

## Key features van dit pad

### 1. Dual path voor OpenAI: API key vs OAuth

Als user een OAuth connection heeft voor OpenAI → pi-ai adapter pad naar `chatgpt.com/backend-api` (zie `../01-provider-layer/pi-ai-adapter.md`).

Als user alleen API key heeft → normale Vercel AI SDK pad naar `api.openai.com/v1`.

Deze detectie gebeurt in de route handler door de ProviderConnection te checken. Het is **hardcoded** voor OpenAI — andere providers hebben geen vergelijkbare dual path.

### 2. Multi-credential rotation voor niet-OpenAI

Voor Anthropic, Google, Mistral, etc.: `getModelForUser()` doorloopt alle credentials voor die provider en gebruikt de eerste werkende. Geen retry logic bij exception (regel 87-90 van provider-routing.ts).

### 3. Knowledge injection

Als de user een message heeft met `@doc` mention of gewoon een vraag: `queryKnowledgeForAgent` wordt aangeroepen om relevante docs te vinden en in de system prompt te injecteren. Dit gebruikt BM25 scoring + PageIndex enrichment.

### 4. Guardrails pre-check

`checkGuardrails()` wordt **voor** de stream call aangeroepen. Als het model niet toegestaan is, of budget exceeded, of daily limit hit: 403 zonder de call uit te voeren.

### 5. Usage logging in `onFinish`

Na de stream klaar is wordt `UsageLog` geschreven met tokens + cost. Dit is waar de cost calculation plaatsvindt — een van de drie gedupliceerde pricing tables wordt hier gebruikt.

### 6. Message persistence

Het assistant response wordt na de stream opgeslagen in `Message` tabel zodat de chat history persistent is. De user message is al eerder opgeslagen (voor de POST gebeurde).

## Response format

`result.toDataStreamResponse()` retourneert een `Response` met body in Vercel AI Data Stream format:

```
0:"Hoi"
0:"! Hoe "
0:"kan ik "
0:"helpen?"
d:{"finishReason":"stop","usage":{"promptTokens":18,"completionTokens":6}}
```

Headers:
- `Content-Type: text/plain; charset=utf-8`
- `X-Vercel-AI-Data-Stream: v1`

De `useChat` hook parseert deze stream en update state incrementeel.

## Error handling

**401 Unauthorized**: geen sessie.

**403 Forbidden**: guardrails geblokkeerd. Response body: `{ error: reason }`.

**404 Not Found**: chat session bestaat niet of hoort niet bij deze user.

**500 / stream errors**: provider faalt. Meestal wordt de error via `toDataStreamResponse()` in de stream zelf geencoded als een error event, niet als een HTTP error status.

## Wat dit pad WEL doet

✅ Gebruikt volledig de provider layer (19 providers + OpenRouter fallback)
✅ Multi-credential rotation (door `getModelForUser`)
✅ OAuth refresh automatisch
✅ Guardrails check
✅ Usage tracking + cost logging
✅ Message persistence
✅ Knowledge injection uit de Knowledge Base
✅ Model selection via request body of session setting

## Wat dit pad NIET doet

❌ **Geen tool execution** — pure text generation. Geen read_file, write_file, bash, etc.
❌ **Geen slash commands** — een `/status` bericht wordt als normale text naar de AI gestuurd
❌ **Geen retry op transient errors** — `getModelForUser` doet één attempt per credential, bij exception `continue`
❌ **Geen cross-model fallback** — als `anthropic/claude-opus-4.6` faalt wordt niet automatisch `openai/gpt-4o` geprobeerd (alleen OpenRouter fallback als alle Anthropic credentials falen)

Voor die features is er de `streamWithRetry` wrapper die **niet** door dit pad gebruikt wordt.

## Gebruik in Admin Chat component

**Verwarrend**: de file `cocreatie-chat.tsx` heet "cocreatie chat" maar heet zo omdat het historisch de daemon aanriep. Voor de **normale** AI chat (user-facing) is er een **andere** chat component (waarschijnlijk in `/chat/[sessionId]/page.tsx` zelf geïmplementeerd met directe `useChat` gebruik).

De `cocreatie-chat.tsx` component gebruikt Socket.IO (zie `admin-chat-daemon.md`), niet `useChat` + `/api/chat/[id]/stream`.

## File:line reference

| Item | File:line |
|---|---|
| Route handler | `api/chat/[id]/stream/route.ts` |
| `getModelForUser` call | ongeveer regel 40-50 |
| `checkGuardrails` call | 96-102 |
| Pi-ai adapter detection | ongeveer 244-263 |
| Knowledge injection | in stream-setup section |
| Usage logging in onFinish | in onFinish callback |
| Frontend useChat hook | `app/src/app/chat/[sessionId]/page.tsx` |
| Chat store (Zustand) | `app/src/lib/stores/chat-store.ts` |
| Model selector component | `app/src/components/chat/model-selector.tsx` |

*Let op*: precieze regels niet altijd geverifieerd in deze sessie. De structuur is gereconstrueerd uit patterns en de imports die bekend zijn.
