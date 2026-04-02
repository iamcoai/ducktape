// Re-export from new registry for new code
export {
  getProvider,
  getAllProviders,
  getProvidersByGroup,
  getProviderForModel as getProviderForModelNew,
  parseModelId,
  getModelDefinition,
  validateApiKey,
} from './providers/registry';

// Legacy types — kept for existing OAuth routes
export type ProviderId = 'anthropic' | 'openai' | 'google';

/** Auth method: 'oauth' = browser redirect flow, 'api_key' = manual key paste */
export type AuthMethod = 'oauth' | 'api_key';

export interface ProviderAuthConfig {
  id: ProviderId;
  name: string;
  description: string;
  authMethod: AuthMethod;
  /** OAuth fields — only used when authMethod === 'oauth' */
  authorizationUrl?: string;
  tokenUrl?: string;
  scopes?: string[];
  userinfoUrl?: string;
  usePKCE?: boolean;
  /** API key fields — only used when authMethod === 'api_key' */
  keyPlaceholder?: string;
  keyHelpUrl?: string;
  keyPrefix?: string;
  /** Hardcoded public client_id (e.g. OpenClaw's registered app) */
  defaultClientId?: string;
  /** Env var names for OAuth client credentials */
  clientIdEnv: string;
  clientSecretEnv: string;
  supportsRefresh: boolean;
}

export const PROVIDER_CONFIGS: Record<ProviderId, ProviderAuthConfig> = {
  openai: {
    id: 'openai',
    name: 'OpenAI (ChatGPT)',
    description: 'Login via je ChatGPT account',
    // Same OAuth flow as OpenClaw — hardcoded public client_id, PKCE, no client_secret
    authMethod: 'oauth',
    authorizationUrl: 'https://auth.openai.com/oauth/authorize',
    tokenUrl: 'https://auth.openai.com/oauth/token',
    scopes: ['openid', 'profile', 'email', 'offline_access'],
    usePKCE: true,
    // Hardcoded public client_id from OpenClaw (same as Codex CLI)
    defaultClientId: 'app_EMoamEEZ73f0CkXaXp7hrann',
    clientIdEnv: 'OPENAI_CLIENT_ID',
    clientSecretEnv: 'OPENAI_CLIENT_SECRET',
    supportsRefresh: true,
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic (Claude)',
    description: 'Voer je Anthropic API key in',
    // Anthropic has NO public OAuth for third-party apps (same as OpenClaw: setup-token / API key)
    authMethod: 'api_key',
    keyPlaceholder: 'sk-ant-api03-...',
    keyHelpUrl: 'https://console.anthropic.com/settings/keys',
    keyPrefix: 'sk-ant-',
    clientIdEnv: 'ANTHROPIC_CLIENT_ID',
    clientSecretEnv: 'ANTHROPIC_CLIENT_SECRET',
    supportsRefresh: false,
  },
  google: {
    id: 'google',
    name: 'Google (Gemini)',
    description: 'Verbind via je Google account',
    // Google OAuth: exact same endpoints and scopes as OpenClaw's Gemini auth
    authMethod: 'oauth',
    authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes: [
      'https://www.googleapis.com/auth/cloud-platform',
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/userinfo.profile',
    ],
    userinfoUrl: 'https://www.googleapis.com/oauth2/v1/userinfo?alt=json',
    usePKCE: true,
    clientIdEnv: 'GOOGLE_CLIENT_ID',
    clientSecretEnv: 'GOOGLE_CLIENT_SECRET',
    supportsRefresh: true,
  },
};

/**
 * Map a model ID (e.g. "anthropic/claude-opus-4.6") to its direct provider.
 * Returns null if the model should go through OpenRouter.
 */
export function getProviderForModel(modelId: string): ProviderId | null {
  if (modelId.startsWith('anthropic/')) return 'anthropic';
  if (modelId.startsWith('openai/')) return 'openai';
  if (modelId.startsWith('google/')) return 'google';
  return null;
}

/**
 * Strip the provider prefix from a model ID for direct API calls.
 * e.g. "openai/gpt-4o" → "gpt-4o"
 */
export function stripProviderPrefix(modelId: string): string {
  const slash = modelId.indexOf('/');
  return slash >= 0 ? modelId.slice(slash + 1) : modelId;
}

export function getProviderConfig(provider: ProviderId): ProviderAuthConfig {
  return PROVIDER_CONFIGS[provider];
}

export function getProviderClientCredentials(provider: ProviderId): {
  clientId: string;
  clientSecret: string;
} | null {
  const config = PROVIDER_CONFIGS[provider];
  const clientId = process.env[config.clientIdEnv] || config.defaultClientId;
  const clientSecret = process.env[config.clientSecretEnv] || '';
  if (!clientId) return null;
  // Public clients (like OpenAI Codex) use PKCE and don't need a client_secret
  return { clientId, clientSecret };
}
