# Pi-ai to Vercel AI SDK Adapter

## Why This Exists
OpenAI OAuth tokens (from `loginOpenAICodex`) are ChatGPT session tokens scoped to `chatgpt.com/backend-api`. They do NOT work on `api.openai.com`. The Vercel AI SDK's `createOpenAI()` only talks to `api.openai.com`. So we need an adapter that:

1. Uses pi-ai's `streamSimple()` to talk to `chatgpt.com/backend-api`
2. Converts the pi-ai event stream to Vercel AI SDK data stream format
3. Returns a `Response` that `useChat` can consume

## Vercel AI SDK Data Stream Protocol
The `useChat` hook from `@ai-sdk/react` expects streaming responses in this format:
```
0:"text chunk here"\n      ← text delta (JSON-escaped string)
d:{"finishReason":"stop","usage":{"promptTokens":0,"completionTokens":0}}\n  ← done
```

The `0:` prefix means "text" in the data stream protocol. The `d:` prefix means "data/done".

## Pi-ai Event Stream
Pi-ai's `streamSimple()` returns an `AsyncIterable<AssistantMessageEvent>`:
```
{ type: "text_delta", delta: "Hello", contentIndex: 0, partial: {...} }
{ type: "text_delta", delta: " world", contentIndex: 0, partial: {...} }
{ type: "text_end", contentIndex: 0, content: "Hello world", partial: {...} }
{ type: "done", reason: "stop", message: { role: "assistant", content: [...], usage: {...} } }
```

## The Conversion
```typescript
for await (const event of piStream) {
  if (event.type === "text_delta") {
    controller.enqueue(`0:${JSON.stringify(event.delta)}\n`)
  } else if (event.type === "done") {
    controller.enqueue(`d:${JSON.stringify({ finishReason: "stop", usage: {...} })}\n`)
    controller.close()
  }
}
```

## Codex Model ID Mapping
ChatGPT backend-api rejects standard OpenAI model IDs. Mapping (from OpenClaw `openai-codex-provider.ts`):

| User selects | Codex receives |
|-------------|---------------|
| gpt-4o | gpt-5.4 |
| gpt-4o-mini | gpt-5.4 |
| gpt-4.1 | gpt-5.4 |
| gpt-4.1-mini | gpt-5.4 |
| o3, o3-mini, o4-mini | gpt-5.4 |
| gpt-5.4 | gpt-5.4 (pass-through) |
| gpt-5.3-codex | gpt-5.3-codex (pass-through) |
| gpt-5.2-codex | gpt-5.2-codex (pass-through) |

## Required: System Prompt
ChatGPT backend-api returns `"Instructions are required"` if no system prompt is provided. The adapter defaults to `"You are a helpful assistant."` when none is given.

## File
`app/src/lib/providers/pi-ai-adapter.ts`
