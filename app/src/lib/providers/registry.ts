// app/src/lib/providers/registry.ts
// Ported from OpenClaw: onboard-types.ts + extensions/*/onboard.ts + extensions/*/models.ts
import type { ProviderDefinition, ModelDefinition, ProviderGroup } from "./types"

// --- Model Catalogs (exact from OpenClaw extensions) ---

const OPENAI_MODELS: ModelDefinition[] = [
  {
    id: "gpt-4o",
    name: "GPT-4o",
    reasoning: false, vision: true, tools: true,
    contextWindow: 128000, maxTokens: 16384,
    cost: { input: 2.5, output: 10, cacheRead: 1.25, cacheWrite: 2.5 },
  },
  {
    id: "gpt-4o-mini",
    name: "GPT-4o Mini",
    reasoning: false, vision: true, tools: true,
    contextWindow: 128000, maxTokens: 16384,
    cost: { input: 0.15, output: 0.6, cacheRead: 0.075, cacheWrite: 0.15 },
  },
  {
    id: "gpt-4.1",
    name: "GPT-4.1",
    reasoning: false, vision: true, tools: true,
    contextWindow: 1047576, maxTokens: 32768,
    cost: { input: 2, output: 8, cacheRead: 0.5, cacheWrite: 2 },
  },
  {
    id: "gpt-4.1-mini",
    name: "GPT-4.1 Mini",
    reasoning: false, vision: true, tools: true,
    contextWindow: 1047576, maxTokens: 32768,
    cost: { input: 0.4, output: 1.6, cacheRead: 0.1, cacheWrite: 0.4 },
  },
  {
    id: "gpt-4.1-nano",
    name: "GPT-4.1 Nano",
    reasoning: false, vision: true, tools: true,
    contextWindow: 1047576, maxTokens: 32768,
    cost: { input: 0.1, output: 0.4, cacheRead: 0.025, cacheWrite: 0.1 },
  },
  {
    id: "o3",
    name: "o3",
    reasoning: true, vision: true, tools: true,
    contextWindow: 200000, maxTokens: 100000,
    cost: { input: 2, output: 8, cacheRead: 0.5, cacheWrite: 2 },
  },
  {
    id: "o3-mini",
    name: "o3 Mini",
    reasoning: true, vision: false, tools: true,
    contextWindow: 200000, maxTokens: 100000,
    cost: { input: 1.1, output: 4.4, cacheRead: 0.55, cacheWrite: 1.1 },
  },
  {
    id: "o4-mini",
    name: "o4 Mini",
    reasoning: true, vision: true, tools: true,
    contextWindow: 200000, maxTokens: 100000,
    cost: { input: 1.1, output: 4.4, cacheRead: 0.55, cacheWrite: 1.1 },
  },
]

const ANTHROPIC_MODELS: ModelDefinition[] = [
  {
    id: "claude-opus-4",
    name: "Claude Opus 4",
    reasoning: true, vision: true, tools: true,
    contextWindow: 200000, maxTokens: 32000,
    cost: { input: 15, output: 75, cacheRead: 1.5, cacheWrite: 18.75 },
  },
  {
    id: "claude-sonnet-4",
    name: "Claude Sonnet 4",
    reasoning: true, vision: true, tools: true,
    contextWindow: 200000, maxTokens: 64000,
    cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
  },
  {
    id: "claude-haiku-3.5",
    name: "Claude Haiku 3.5",
    reasoning: false, vision: true, tools: true,
    contextWindow: 200000, maxTokens: 8192,
    cost: { input: 0.8, output: 4, cacheRead: 0.08, cacheWrite: 1 },
  },
]

const GOOGLE_MODELS: ModelDefinition[] = [
  {
    id: "gemini-2.5-pro",
    name: "Gemini 2.5 Pro",
    reasoning: true, vision: true, tools: true,
    contextWindow: 1048576, maxTokens: 65536,
    cost: { input: 1.25, output: 10, cacheRead: 0.315, cacheWrite: 1.25 },
  },
  {
    id: "gemini-2.5-flash",
    name: "Gemini 2.5 Flash",
    reasoning: true, vision: true, tools: true,
    contextWindow: 1048576, maxTokens: 65536,
    cost: { input: 0.15, output: 0.6, cacheRead: 0.0375, cacheWrite: 0.15 },
  },
  {
    id: "gemini-2.0-flash",
    name: "Gemini 2.0 Flash",
    reasoning: false, vision: true, tools: true,
    contextWindow: 1048576, maxTokens: 8192,
    cost: { input: 0.1, output: 0.4, cacheRead: 0.025, cacheWrite: 0.1 },
  },
]

const DEEPSEEK_MODELS: ModelDefinition[] = [
  {
    id: "deepseek-chat",
    name: "DeepSeek Chat",
    reasoning: false, vision: false, tools: true,
    contextWindow: 131072, maxTokens: 8192,
    cost: { input: 0.28, output: 0.42, cacheRead: 0.014, cacheWrite: 0.28 },
  },
  {
    id: "deepseek-reasoner",
    name: "DeepSeek Reasoner",
    reasoning: true, vision: false, tools: true,
    contextWindow: 131072, maxTokens: 65536,
    cost: { input: 0.28, output: 0.42, cacheRead: 0.014, cacheWrite: 0.28 },
  },
]

const MISTRAL_MODELS: ModelDefinition[] = [
  {
    id: "codestral-latest",
    name: "Codestral",
    reasoning: false, vision: false, tools: true,
    contextWindow: 256000, maxTokens: 32768,
    cost: { input: 0.3, output: 0.9, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "devstral-medium-latest",
    name: "Devstral Medium",
    reasoning: false, vision: false, tools: true,
    contextWindow: 262144, maxTokens: 32768,
    cost: { input: 0.4, output: 2.0, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "magistral-small",
    name: "Magistral Small",
    reasoning: true, vision: false, tools: true,
    contextWindow: 128000, maxTokens: 40000,
    cost: { input: 0.5, output: 1.5, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "mistral-large-latest",
    name: "Mistral Large",
    reasoning: false, vision: true, tools: true,
    contextWindow: 262144, maxTokens: 16384,
    cost: { input: 0.5, output: 1.5, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "mistral-medium-2508",
    name: "Mistral Medium",
    reasoning: false, vision: false, tools: true,
    contextWindow: 262144, maxTokens: 16384,
    cost: { input: 0.4, output: 1.2, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "mistral-small-latest",
    name: "Mistral Small",
    reasoning: false, vision: false, tools: true,
    contextWindow: 131072, maxTokens: 8192,
    cost: { input: 0.1, output: 0.3, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "pixtral-large-latest",
    name: "Pixtral Large",
    reasoning: false, vision: true, tools: true,
    contextWindow: 128000, maxTokens: 32768,
    cost: { input: 2, output: 6, cacheRead: 0, cacheWrite: 0 },
  },
]

const XAI_MODELS: ModelDefinition[] = [
  {
    id: "grok-3",
    name: "Grok 3",
    reasoning: false, vision: false, tools: true,
    contextWindow: 131072, maxTokens: 8192,
    cost: { input: 3, output: 15, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "grok-3-fast",
    name: "Grok 3 Fast",
    reasoning: false, vision: false, tools: true,
    contextWindow: 131072, maxTokens: 8192,
    cost: { input: 5, output: 25, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "grok-3-mini",
    name: "Grok 3 Mini",
    reasoning: true, vision: false, tools: true,
    contextWindow: 131072, maxTokens: 8192,
    cost: { input: 0.3, output: 0.5, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "grok-3-mini-fast",
    name: "Grok 3 Mini Fast",
    reasoning: true, vision: false, tools: true,
    contextWindow: 131072, maxTokens: 8192,
    cost: { input: 0.6, output: 4, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "grok-4",
    name: "Grok 4",
    reasoning: true, vision: false, tools: true,
    contextWindow: 256000, maxTokens: 65536,
    cost: { input: 3, output: 15, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "grok-4-fast",
    name: "Grok 4 Fast",
    reasoning: false, vision: false, tools: true,
    contextWindow: 2000000, maxTokens: 30000,
    cost: { input: 5, output: 25, cacheRead: 0, cacheWrite: 0 },
  },
]

const TOGETHER_MODELS: ModelDefinition[] = [
  {
    id: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
    name: "Llama 3.3 70B Turbo",
    reasoning: false, vision: false, tools: true,
    contextWindow: 131072, maxTokens: 8192,
    cost: { input: 0.88, output: 0.88, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
    name: "Llama 4 Scout",
    reasoning: false, vision: false, tools: true,
    contextWindow: 10000000, maxTokens: 32768,
    cost: { input: 0.18, output: 0.3, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "meta-llama/Llama-4-Maverick-17B-128E-Instruct-FP8",
    name: "Llama 4 Maverick",
    reasoning: false, vision: false, tools: true,
    contextWindow: 20000000, maxTokens: 32768,
    cost: { input: 0.27, output: 0.35, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "deepseek-ai/DeepSeek-V3.1",
    name: "DeepSeek V3.1",
    reasoning: false, vision: false, tools: true,
    contextWindow: 131072, maxTokens: 8192,
    cost: { input: 0.6, output: 1.25, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "deepseek-ai/DeepSeek-R1",
    name: "DeepSeek R1",
    reasoning: true, vision: false, tools: true,
    contextWindow: 131072, maxTokens: 8192,
    cost: { input: 3.0, output: 7.0, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "moonshotai/Kimi-K2.5",
    name: "Kimi K2.5",
    reasoning: true, vision: true, tools: true,
    contextWindow: 262144, maxTokens: 32768,
    cost: { input: 0.5, output: 2.8, cacheRead: 0, cacheWrite: 0 },
  },
]

const MOONSHOT_MODELS: ModelDefinition[] = [
  {
    id: "moonshot-v1-8k",
    name: "Moonshot v1 8K",
    reasoning: false, vision: false, tools: true,
    contextWindow: 8192, maxTokens: 4096,
    cost: { input: 0.12, output: 0.12, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "moonshot-v1-32k",
    name: "Moonshot v1 32K",
    reasoning: false, vision: false, tools: true,
    contextWindow: 32768, maxTokens: 16384,
    cost: { input: 0.24, output: 0.24, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "moonshot-v1-128k",
    name: "Moonshot v1 128K",
    reasoning: false, vision: false, tools: true,
    contextWindow: 131072, maxTokens: 65536,
    cost: { input: 0.6, output: 0.6, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "kimi-k2",
    name: "Kimi K2",
    reasoning: true, vision: false, tools: true,
    contextWindow: 131072, maxTokens: 65536,
    cost: { input: 0.5, output: 2.0, cacheRead: 0, cacheWrite: 0 },
  },
]

const HUGGINGFACE_MODELS: ModelDefinition[] = [
  {
    id: "deepseek-ai/DeepSeek-R1",
    name: "DeepSeek R1",
    reasoning: true, vision: false, tools: false,
    contextWindow: 131072, maxTokens: 8192,
    cost: { input: 3.0, output: 7.0, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "deepseek-ai/DeepSeek-V3.1",
    name: "DeepSeek V3.1",
    reasoning: false, vision: false, tools: false,
    contextWindow: 131072, maxTokens: 8192,
    cost: { input: 0.6, output: 1.25, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
    name: "Llama 3.3 70B Turbo",
    reasoning: false, vision: false, tools: false,
    contextWindow: 131072, maxTokens: 8192,
    cost: { input: 0.88, output: 0.88, cacheRead: 0, cacheWrite: 0 },
  },
]

const VENICE_MODELS: ModelDefinition[] = [
  {
    id: "deepseek-r1-671b",
    name: "DeepSeek R1 671B",
    reasoning: true, vision: false, tools: false,
    contextWindow: 131072, maxTokens: 8192,
    cost: { input: 3, output: 7, cacheRead: 0, cacheWrite: 0 },
  },
  {
    id: "llama-3.3-70b",
    name: "Llama 3.3 70B",
    reasoning: false, vision: false, tools: false,
    contextWindow: 131072, maxTokens: 8192,
    cost: { input: 0.88, output: 0.88, cacheRead: 0, cacheWrite: 0 },
  },
]

// --- Provider Registry (from OpenClaw onboard-types.ts + extensions) ---

const PROVIDERS: ProviderDefinition[] = [
  // === RECOMMENDED ===
  {
    // OpenAI Codex OAuth — uses chatgpt.com/backend-api (from OpenClaw openai-codex-provider.ts)
    id: "openai",
    name: "OpenAI",
    group: "recommended",
    authMethods: ["oauth", "api-key"],
    baseUrl: "https://chatgpt.com/backend-api",  // Codex OAuth tokens go here
    apiType: "openai-completions",
    keyPrefix: "sk-",
    keyEnvVar: "OPENAI_API_KEY",
    models: OPENAI_MODELS,
    oauthConfig: {
      clientId: "app_EMoamEEZ73f0CkXaXp7hrann",
      authorizationUrl: "https://auth.openai.com/authorize",
      tokenUrl: "https://auth.openai.com/token",
      userinfoUrl: undefined,
      scopes: ["openid", "profile", "email", "offline_access"],
      usePKCE: true,
    },
  },
  {
    id: "anthropic",
    name: "Anthropic",
    group: "recommended",
    authMethods: ["api-key"],
    baseUrl: "https://api.anthropic.com",
    apiType: "anthropic-messages",
    keyPrefix: "sk-ant-",
    keyEnvVar: "ANTHROPIC_API_KEY",
    models: ANTHROPIC_MODELS,
  },
  {
    // fal.ai — gateway to Seedream 4.5 (image) + Seedance 2.0 (video) via ByteDance.
    // Used by Portrait Studio; image/video only, no chat models surfaced here.
    id: "fal",
    name: "fal.ai",
    group: "recommended",
    authMethods: ["api-key"],
    baseUrl: "https://fal.run",
    apiType: "openai-completions",
    keyEnvVar: "FAL_KEY",
    models: [],
  },
  {
    id: "google",
    name: "Google",
    group: "recommended",
    authMethods: ["oauth", "api-key"],
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    apiType: "google-generative-ai",
    keyEnvVar: "GOOGLE_API_KEY",
    models: GOOGLE_MODELS,
    oauthConfig: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenUrl: "https://oauth2.googleapis.com/token",
      userinfoUrl: "https://www.googleapis.com/oauth2/v3/userinfo",
      scopes: ["openid", "email", "profile",
               "https://www.googleapis.com/auth/generative-language"],
      usePKCE: true,
    },
  },

  // === POPULAR ===
  {
    id: "deepseek",
    name: "DeepSeek",
    group: "popular",
    authMethods: ["api-key"],
    baseUrl: "https://api.deepseek.com",
    apiType: "openai-completions",
    keyPrefix: "sk-",
    keyEnvVar: "DEEPSEEK_API_KEY",
    models: DEEPSEEK_MODELS,
  },
  {
    id: "mistral",
    name: "Mistral",
    group: "popular",
    authMethods: ["api-key"],
    baseUrl: "https://api.mistral.ai/v1",
    apiType: "openai-completions",
    keyEnvVar: "MISTRAL_API_KEY",
    models: MISTRAL_MODELS,
  },
  {
    id: "xai",
    name: "xAI / Grok",
    group: "popular",
    authMethods: ["api-key"],
    baseUrl: "https://api.x.ai/v1",
    apiType: "openai-responses",
    keyPrefix: "xai-",
    keyEnvVar: "XAI_API_KEY",
    models: XAI_MODELS,
  },
  {
    id: "together",
    name: "Together",
    group: "popular",
    authMethods: ["api-key"],
    baseUrl: "https://api.together.xyz/v1",
    apiType: "openai-completions",
    keyEnvVar: "TOGETHER_API_KEY",
    models: TOGETHER_MODELS,
  },

  // === GATEWAY ===
  {
    id: "openrouter",
    name: "OpenRouter",
    group: "gateway",
    authMethods: ["api-key"],
    baseUrl: "https://openrouter.ai/api/v1",
    apiType: "openai-completions",
    keyPrefix: "sk-or-",
    keyEnvVar: "OPENROUTER_API_KEY",
    models: [], // Dynamic discovery via OpenRouter API
  },

  // === MORE PROVIDERS ===
  {
    id: "moonshot",
    name: "Moonshot / Kimi",
    group: "more",
    authMethods: ["api-key"],
    baseUrl: "https://api.moonshot.ai/v1",
    apiType: "openai-completions",
    keyEnvVar: "MOONSHOT_API_KEY",
    models: MOONSHOT_MODELS,
  },
  {
    id: "moonshot-cn",
    name: "Moonshot CN",
    group: "china",
    authMethods: ["api-key"],
    baseUrl: "https://api.moonshot.cn/v1",
    apiType: "openai-completions",
    keyEnvVar: "MOONSHOT_CN_API_KEY",
    models: MOONSHOT_MODELS,
  },
  {
    id: "huggingface",
    name: "HuggingFace",
    group: "more",
    authMethods: ["api-key"],
    baseUrl: "https://api-inference.huggingface.co/v1",
    apiType: "openai-completions",
    keyPrefix: "hf_",
    keyEnvVar: "HUGGINGFACE_API_KEY",
    models: HUGGINGFACE_MODELS,
  },
  {
    id: "venice",
    name: "Venice AI",
    group: "more",
    authMethods: ["api-key"],
    baseUrl: "https://api.venice.ai/api/v1",
    apiType: "openai-completions",
    keyEnvVar: "VENICE_API_KEY",
    models: VENICE_MODELS,
  },

  // === CUSTOM ENDPOINTS ===
  {
    id: "custom-openai",
    name: "Custom (OpenAI-compatible)",
    group: "custom",
    authMethods: ["api-key"],
    baseUrl: "", // User-provided
    apiType: "openai-completions",
    models: [],
  },
  {
    id: "custom-anthropic",
    name: "Custom (Anthropic-compatible)",
    group: "custom",
    authMethods: ["api-key"],
    baseUrl: "", // User-provided
    apiType: "anthropic-messages",
    models: [],
  },
]

// --- Registry API ---

const providerMap = new Map<string, ProviderDefinition>(
  PROVIDERS.map((p) => [p.id, p])
)

export function getProvider(id: string): ProviderDefinition | undefined {
  return providerMap.get(id)
}

export function getAllProviders(): ProviderDefinition[] {
  return PROVIDERS
}

export function getProvidersByGroup(group: ProviderGroup): ProviderDefinition[] {
  return PROVIDERS.filter((p) => p.group === group)
}

export function getProviderForModel(modelId: string): ProviderDefinition | undefined {
  const slash = modelId.indexOf("/")
  if (slash === -1) {
    for (const provider of PROVIDERS) {
      if (provider.models.some((m) => m.id === modelId)) {
        return provider
      }
    }
    return undefined
  }
  const providerId = modelId.slice(0, slash)
  return providerMap.get(providerId)
}

export function parseModelId(modelId: string): { providerId: string; modelName: string } {
  const slash = modelId.indexOf("/")
  if (slash === -1) {
    for (const provider of PROVIDERS) {
      if (provider.models.some((m) => m.id === modelId)) {
        return { providerId: provider.id, modelName: modelId }
      }
    }
    return { providerId: "openrouter", modelName: modelId }
  }
  return { providerId: modelId.slice(0, slash), modelName: modelId.slice(slash + 1) }
}

export function getModelDefinition(
  providerId: string,
  modelName: string
): ModelDefinition | undefined {
  const provider = providerMap.get(providerId)
  if (!provider) return undefined
  return provider.models.find((m) => m.id === modelName)
}

export function validateApiKey(providerId: string, key: string): boolean {
  const provider = providerMap.get(providerId)
  if (!provider?.keyPrefix) return key.length > 0
  return key.startsWith(provider.keyPrefix)
}
