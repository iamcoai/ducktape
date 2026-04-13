// app/src/lib/provider-routing.ts
// Rewritten: uses OpenClaw credential chain pattern instead of single-connection lookup
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { getProvider, parseModelId } from './providers/registry';
import {
  resolveProviderCredentialOrder,
  getDecryptedCredential,
} from './providers/auth-profiles';
import { getOpenRouterApiKeyForUser } from '@/lib/openrouter-config';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyLanguageModel = any;

interface RouteResult {
  model: AnyLanguageModel;
  isDirect: boolean;
  provider?: string;
  credentialId?: string;
}

/**
 * Get the appropriate AI SDK model for a given user and model ID.
 *
 * Resolution order (BYOK-first):
 *   1. Direct credential matching the model's provider prefix
 *      (e.g. openai/gpt-4o → user's OpenAI OAuth or API key)
 *   2. User's own OpenRouter credential — BYOK default catch-all
 *   3. Global OpenRouter key from AppSettings / env — team fallback
 */
export async function getModelForUser(
  userId: string,
  modelId: string
): Promise<RouteResult> {
  const { providerId, modelName } = parseModelId(modelId);

  // Try direct credentials for the model's native provider first
  // (explicit user intent: if they connected OpenAI OAuth, route OpenAI models there)
  if (providerId !== 'openrouter') {
    const credentials = await resolveProviderCredentialOrder(userId, providerId);

    for (const credential of credentials) {
      const decrypted = await getDecryptedCredential(credential.id);
      if (!decrypted) continue;

      const provider = getProvider(providerId);
      if (!provider) continue;

      // Parse custom baseUrl from metadata if present
      let customBaseUrl: string | undefined;
      if (credential.metadata) {
        try {
          const meta = JSON.parse(credential.metadata);
          if (meta.baseUrl) customBaseUrl = meta.baseUrl;
        } catch { /* ignore */ }
      }

      const baseUrl = customBaseUrl || provider.baseUrl;

      try {
        let model: AnyLanguageModel;

        // OpenAI special case: OAuth tokens (JWT) go to chatgpt.com, API keys go to api.openai.com
        // From OpenClaw: openai-codex-provider.ts uses chatgpt.com/backend-api for OAuth
        let effectiveBaseUrl = baseUrl;
        if (providerId === 'openai' && credential.authType === 'api_key' && !customBaseUrl) {
          effectiveBaseUrl = 'https://api.openai.com/v1';
        }

        switch (provider.apiType) {
          case 'openai-completions':
          case 'openai-responses':
            model = createOpenAI({ apiKey: decrypted.apiKey, baseURL: effectiveBaseUrl })(modelName);
            break;
          case 'anthropic-messages':
            // Don't pass baseURL — the SDK handles the correct endpoint internally
            model = createAnthropic({ apiKey: decrypted.apiKey })(modelName);
            break;
          case 'google-generative-ai':
            model = createGoogleGenerativeAI({ apiKey: decrypted.apiKey })(modelName);
            break;
          default:
            continue;
        }

        return {
          model,
          isDirect: true,
          provider: providerId,
          credentialId: credential.id,
        };
      } catch (err) {
        console.error(`[provider-routing] Direct ${providerId} credential failed:`, err);
        continue;
      }
    }
  }

  // Fallback chain: user's OpenRouter BYOK → global OpenRouter → env
  return await getOpenRouterModel(userId, modelId);
}

async function getOpenRouterModel(userId: string | null | undefined, modelId: string): Promise<RouteResult> {
  const apiKey = await getOpenRouterApiKeyForUser(userId);
  const openrouter = createOpenRouter({
    apiKey: apiKey || process.env.OPENROUTER_API_KEY,
  });
  return {
    model: openrouter(modelId),
    isDirect: false,
  };
}

