// app/src/lib/providers/types.ts
// Ported from OpenClaw: config/types.models.ts + auth-profiles/types.ts + usage-accumulator.ts

// --- Provider Definition Types (from OpenClaw onboard-types.ts) ---

export type ApiType =
  | "openai-completions"
  | "openai-responses"
  | "anthropic-messages"
  | "google-generative-ai"

export type AuthMethod = "oauth" | "api-key" | "token"

export type ProviderGroup = "recommended" | "popular" | "gateway" | "more" | "china" | "custom"

export type OAuthConfig = {
  clientId: string
  authorizationUrl: string
  tokenUrl: string
  userinfoUrl?: string
  scopes: string[]
  usePKCE: boolean
}

export type ModelDefinition = {
  id: string
  name: string
  reasoning: boolean
  vision: boolean
  tools: boolean
  contextWindow: number
  maxTokens: number
  cost: {
    input: number      // per 1M tokens
    output: number
    cacheRead: number
    cacheWrite: number
  }
}

export type ProviderDefinition = {
  id: string
  name: string
  group: ProviderGroup
  authMethods: AuthMethod[]
  baseUrl: string
  apiType: ApiType
  keyPrefix?: string
  keyEnvVar?: string
  models: ModelDefinition[]
  oauthConfig?: OAuthConfig
}

// --- Auth Profile Types (from OpenClaw auth-profiles/types.ts) ---

export type CredentialEligibility = {
  eligible: boolean
  reason: "ok" | "missing_credential" | "expired" | "cooldown" | "inactive"
}

// --- Usage Types (from OpenClaw usage-accumulator.ts) ---

export type UsageAccumulator = {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  total: number
  lastInput: number
  lastOutput: number
  lastCacheRead: number
  lastCacheWrite: number
  lastTotal: number
}

// --- Streaming Types ---

export type StreamWithRetryParams = {
  userId: string
  model: string
  messages: Array<{ role: string; content: string }>
  systemPrompt?: string
  maxRetries?: number
  timeoutMs?: number
  fallbackModels?: string[]
}
