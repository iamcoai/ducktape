// app/src/lib/providers/streaming.ts
// Ported from OpenClaw: pi-embedded-runner/run/attempt.ts retry + fallback patterns
import { streamText } from "ai"
import { createOpenAI } from "@ai-sdk/openai"
import { createAnthropic } from "@ai-sdk/anthropic"
import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { getProvider, parseModelId } from "./registry"
import {
  resolveProviderCredentialOrder,
  getDecryptedCredential,
  markCredentialSuccess,
  markCredentialError,
} from "./auth-profiles"
import {
  createUsageAccumulator,
  mergeUsageIntoAccumulator,
} from "./usage-tracker"
import { getOpenRouterApiKey } from "@/lib/openrouter-config"
import type { StreamWithRetryParams } from "./types"

// --- AI SDK Model Creation (from OpenClaw pi-model-discovery.ts pattern) ---
// Key insight from OpenClaw: most providers use OpenAI-compatible API,
// so createOpenAI() with custom baseURL handles them all.

function createAISDKModel(
  providerId: string,
  modelName: string,
  apiKey: string,
  baseUrl?: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): any {
  const provider = getProvider(providerId)
  if (!provider) throw new Error(`Unknown provider: ${providerId}`)

  const url = baseUrl || provider.baseUrl

  switch (provider.apiType) {
    case "openai-completions":
    case "openai-responses":
      // Works for: OpenAI, DeepSeek, Mistral, xAI, Together, Moonshot, custom-openai
      return createOpenAI({ apiKey, baseURL: url })(modelName)

    case "anthropic-messages":
      // Works for: Anthropic, custom-anthropic
      return createAnthropic({ apiKey, baseURL: url })(modelName)

    case "google-generative-ai":
      // Works for: Google
      return createGoogleGenerativeAI({ apiKey })(modelName)

    default:
      throw new Error(`Unsupported API type: ${provider.apiType}`)
  }
}

// --- Sleep helper for retry backoff ---

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// --- Main streaming function with retry/fallback ---
// Ported from OpenClaw run/attempt.ts retry + fallback chain pattern

export async function streamWithRetry(params: StreamWithRetryParams) {
  const {
    userId,
    model: modelId,
    messages,
    systemPrompt,
    maxRetries = 2,
    timeoutMs = 120_000,
    fallbackModels = [],
  } = params

  const modelsToTry = [modelId, ...fallbackModels]
  const errors: Array<{ model: string; error: string }> = []
  const usageAccumulator = createUsageAccumulator()
  const startTime = Date.now()

  for (const currentModelId of modelsToTry) {
    const { providerId, modelName } = parseModelId(currentModelId)

    // Get credential chain for this provider
    const credentials = await resolveProviderCredentialOrder(userId, providerId)

    // Try each credential (from OpenClaw order.ts pattern)
    for (const credential of credentials) {
      const decrypted = await getDecryptedCredential(credential.id)
      if (!decrypted) continue

      // Parse custom baseUrl from metadata if present
      let customBaseUrl: string | undefined
      if (credential.metadata) {
        try {
          const meta = JSON.parse(credential.metadata)
          if (meta.baseUrl) customBaseUrl = meta.baseUrl
        } catch { /* ignore parse errors */ }
      }

      // Retry loop with exponential backoff (from OpenClaw attempt.ts)
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          const model = createAISDKModel(
            providerId,
            modelName,
            decrypted.apiKey,
            customBaseUrl
          )

          const result = streamText({
            model,
            messages: messages as Parameters<typeof streamText>[0]["messages"],
            system: systemPrompt,
            abortSignal: AbortSignal.timeout(timeoutMs),
            onFinish: (event) => {
              mergeUsageIntoAccumulator(usageAccumulator, {
                input: event.usage?.promptTokens,
                output: event.usage?.completionTokens,
                total: (event.usage?.promptTokens ?? 0) + (event.usage?.completionTokens ?? 0),
              })
            },
          })

          // Mark success on the credential
          await markCredentialSuccess(credential.id)

          return {
            result,
            credentialId: credential.id,
            usage: usageAccumulator,
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err)
          errors.push({ model: currentModelId, error: message })

          // Rate limit or auth error → skip to next credential (from OpenClaw pattern)
          const isRateLimit = message.includes("429") || message.toLowerCase().includes("rate")
          const isAuthError = message.includes("401") || message.includes("403") ||
                              message.toLowerCase().includes("invalid") ||
                              message.toLowerCase().includes("unauthorized")

          if (isRateLimit || isAuthError) {
            await markCredentialError(credential.id, message)
            break // Try next credential, don't retry
          }

          // Other errors: retry with exponential backoff (1s, 2s, 4s)
          if (attempt < maxRetries) {
            const backoffMs = 1000 * Math.pow(2, attempt)
            await sleep(backoffMs)
          } else {
            await markCredentialError(credential.id, message)
          }
        }
      }
    }

    // Try OpenRouter fallback for this model
    try {
      const openRouterKey = await getOpenRouterApiKey()
      if (openRouterKey) {
        const openrouter = createOpenRouter({ apiKey: openRouterKey })
        const result = streamText({
          model: openrouter(currentModelId),
          messages: messages as Parameters<typeof streamText>[0]["messages"],
          system: systemPrompt,
          abortSignal: AbortSignal.timeout(timeoutMs),
          onFinish: (event) => {
            mergeUsageIntoAccumulator(usageAccumulator, {
              input: event.usage?.promptTokens,
              output: event.usage?.completionTokens,
              total: (event.usage?.promptTokens ?? 0) + (event.usage?.completionTokens ?? 0),
            })
          },
        })

        return { result, credentialId: null, usage: usageAccumulator }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      errors.push({ model: `openrouter/${currentModelId}`, error: message })
    }
  }

  // All models and credentials exhausted
  const latencyMs = Date.now() - startTime
  throw new Error(
    `All providers failed after ${latencyMs}ms. Errors:\n` +
    errors.map((e) => `  ${e.model}: ${e.error}`).join("\n")
  )
}
