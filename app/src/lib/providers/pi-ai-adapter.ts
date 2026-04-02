// app/src/lib/providers/pi-ai-adapter.ts
// Adapter: pi-ai streamSimple → Vercel AI SDK data stream format
// Copied from OpenClaw's pattern: uses pi-ai for OpenAI Codex (chatgpt.com/backend-api)
import { streamSimple } from "@mariozechner/pi-ai"
import type { Model, Context } from "@mariozechner/pi-ai"

// Codex-supported model IDs (from OpenClaw openai-codex-provider.ts)
// ChatGPT backend-api only accepts these specific model IDs
// Regular OpenAI API models (gpt-4o, gpt-4o-mini) are NOT supported on Codex
const CODEX_DEFAULT_MODEL = "gpt-5.4"
const CODEX_MODEL_MAP: Record<string, string> = {
  // Direct Codex models
  "gpt-5.4": "gpt-5.4",
  "gpt-5.3-codex": "gpt-5.3-codex",
  "gpt-5.3-codex-spark": "gpt-5.3-codex-spark",
  "gpt-5.2-codex": "gpt-5.2-codex",
  "gpt-5.2": "gpt-5.2",
  // Map old model IDs to Codex default
  "gpt-4o": CODEX_DEFAULT_MODEL,
  "gpt-4o-mini": CODEX_DEFAULT_MODEL,
  "gpt-4.1": CODEX_DEFAULT_MODEL,
  "gpt-4.1-mini": CODEX_DEFAULT_MODEL,
  "gpt-4.1-nano": CODEX_DEFAULT_MODEL,
  "o3": CODEX_DEFAULT_MODEL,
  "o3-mini": CODEX_DEFAULT_MODEL,
  "o4-mini": CODEX_DEFAULT_MODEL,
}

/**
 * Create a pi-ai Model object for OpenAI Codex (chatgpt.com/backend-api).
 * From OpenClaw: extensions/openai/openai-codex-catalog.ts
 */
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

/**
 * Stream a chat response using pi-ai's streamSimple and return a Response
 * in Vercel AI SDK data stream format (compatible with useChat hook).
 *
 * Vercel AI SDK data stream protocol:
 * - Text chunks: `0:"text chunk"\n`
 * - Done: `d:{"finishReason":"stop","usage":{"promptTokens":0,"completionTokens":0}}\n`
 */
export function streamCodexResponse(params: {
  model: string
  apiKey: string
  messages: Array<{ role: string; content: string }>
  systemPrompt?: string
}): Response {
  const piModel = createCodexModel(params.model)
  // Pi-ai Message format requires timestamp for UserMessage
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const piMessages: any[] = params.messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => {
      if (m.role === "user") {
        return {
          role: "user" as const,
          content: m.content,
          timestamp: Date.now(),
        }
      }
      return {
        role: "assistant" as const,
        content: [{ type: "text" as const, text: m.content }],
        api: "openai-codex-responses",
        provider: "openai-codex",
        model: params.model,
      }
    })

  const context: Context = {
    systemPrompt: params.systemPrompt || "You are a helpful assistant.",
    messages: piMessages,
  }

  const encoder = new TextEncoder()

  const readable = new ReadableStream({
    async start(controller) {
      try {
        const stream = streamSimple(piModel, context, {
          apiKey: params.apiKey,
        })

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
            console.error("[pi-ai-adapter] Stream error:", event.error)
            controller.error(new Error("Stream error from provider"))
            return
          }
        }

        // If stream ends without done event, close gracefully
        const finishData = JSON.stringify({
          finishReason: "stop",
          usage: { promptTokens: 0, completionTokens: 0 },
        })
        controller.enqueue(encoder.encode(`d:${finishData}\n`))
        controller.close()
      } catch (err) {
        console.error("[pi-ai-adapter] Stream exception:", err)
        controller.error(err)
      }
    },
  })

  return new Response(readable, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Vercel-AI-Data-Stream": "v1",
    },
  })
}
