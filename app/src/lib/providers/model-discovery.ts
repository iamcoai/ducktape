// app/src/lib/providers/model-discovery.ts
// Ported from OpenClaw: models-config.plan.ts pattern
import { getAllProviders, getProvider } from "./registry"
import { resolveProviderCredentialOrder, getDecryptedCredential } from "./auth-profiles"
import type { ModelDefinition } from "./types"

// Static models from registry (copied from OpenClaw extensions)
export function getStaticModelsForProvider(providerId: string): ModelDefinition[] {
  const provider = getProvider(providerId)
  return provider?.models ?? []
}

// Dynamic model discovery for providers that support it (OpenRouter, custom endpoints)
export async function discoverModelsForProvider(
  providerId: string,
  apiKey: string,
  baseUrl: string
): Promise<ModelDefinition[]> {
  try {
    const response = await fetch(`${baseUrl}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) return []

    const data = await response.json()
    const models = data.data ?? data.models ?? []

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return models.map((m: Record<string, any>) => ({
      id: m.id ?? m.name,
      name: m.name ?? m.id,
      reasoning: false,
      vision: false,
      tools: false,
      contextWindow: m.context_length ?? m.context_window ?? 4096,
      maxTokens: m.top_provider?.max_completion_tokens ?? m.max_tokens ?? 4096,
      cost: {
        input: (m.pricing?.prompt ?? 0) * 1_000_000,
        output: (m.pricing?.completion ?? 0) * 1_000_000,
        cacheRead: 0,
        cacheWrite: 0,
      },
    }))
  } catch {
    return []
  }
}

// Get all available models for a user (static + dynamic)
export async function getAvailableModelsForUser(
  userId: string
): Promise<Array<{ provider: string; providerName: string; models: ModelDefinition[] }>> {
  const result: Array<{ provider: string; providerName: string; models: ModelDefinition[] }> = []

  for (const provider of getAllProviders()) {
    const credentials = await resolveProviderCredentialOrder(userId, provider.id)

    if (credentials.length > 0) {
      const staticModels = getStaticModelsForProvider(provider.id)

      if (staticModels.length > 0) {
        result.push({ provider: provider.id, providerName: provider.name, models: staticModels })
      } else {
        // Try dynamic discovery for providers without static catalogs
        const decrypted = await getDecryptedCredential(credentials[0].id)
        if (decrypted) {
          let baseUrl = provider.baseUrl
          if (credentials[0].metadata) {
            try {
              const meta = JSON.parse(credentials[0].metadata)
              if (meta.baseUrl) baseUrl = meta.baseUrl
            } catch { /* ignore */ }
          }
          if (baseUrl) {
            const discovered = await discoverModelsForProvider(provider.id, decrypted.apiKey, baseUrl)
            if (discovered.length > 0) {
              result.push({ provider: provider.id, providerName: provider.name, models: discovered })
            }
          }
        }
      }
    }
  }

  return result
}
