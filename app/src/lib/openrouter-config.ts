import { prisma } from '@/lib/prisma';
import { decrypt } from '@/lib/encryption';
import { resolveProviderCredentialOrder, getDecryptedCredential } from '@/lib/providers/auth-profiles';

/**
 * Get the global OpenRouter API key (from AppSettings or env).
 * This is the team/admin fallback — for per-user BYOK use
 * getOpenRouterApiKeyForUser(userId) instead.
 */
export async function getOpenRouterApiKey(): Promise<string> {
  const stored = await prisma.appSettings.findUnique({
    where: { key: 'openrouter_api_key' },
  });

  if (stored) {
    try {
      return decrypt(stored.value);
    } catch {
      // fallback
    }
  }

  return process.env.OPENROUTER_API_KEY || '';
}

/**
 * Get the OpenRouter API key for a specific user (BYOK first, then fallback).
 * Resolution order:
 *   1. User's own ProviderConnection (provider='openrouter') — BYOK default
 *   2. Global AppSettings `openrouter_api_key` — admin/team fallback
 *   3. process.env.OPENROUTER_API_KEY — server-level fallback
 * Returns an empty string if none are configured.
 */
export async function getOpenRouterApiKeyForUser(userId: string | null | undefined): Promise<string> {
  if (userId) {
    const credentials = await resolveProviderCredentialOrder(userId, 'openrouter');
    for (const credential of credentials) {
      const decrypted = await getDecryptedCredential(credential.id);
      if (decrypted?.apiKey) return decrypted.apiKey;
    }
  }
  return getOpenRouterApiKey();
}

/**
 * Get the default model from admin config.
 */
export async function getDefaultModel(): Promise<string> {
  const setting = await prisma.appSettings.findUnique({
    where: { key: 'openrouter_default_model' },
  });
  return setting?.value || 'openai/gpt-4o';
}

/**
 * Get routing config for OpenRouter provider parameter.
 */
export async function getRoutingConfig() {
  const setting = await prisma.appSettings.findUnique({
    where: { key: 'openrouter_routing_config' },
  });

  if (!setting) return null;

  try {
    const config = JSON.parse(setting.value);
    // Build the provider parameter for OpenRouter
    const provider: Record<string, unknown> = {};

    if (config.sort) provider.sort = config.sort;
    if (config.providerOrder?.length) provider.order = config.providerOrder;
    if (config.providerAllow?.length) provider.only = config.providerAllow;
    if (config.providerIgnore?.length) provider.ignore = config.providerIgnore;
    if (config.dataCollection) provider.data_collection = config.dataCollection;
    if (config.maxPrice) provider.max_price = config.maxPrice;

    return {
      provider: Object.keys(provider).length > 0 ? provider : undefined,
      fallbackModels: config.fallbackModels || [],
    };
  } catch {
    return null;
  }
}

/**
 * Get list of enabled model IDs from admin config.
 */
export async function getEnabledModels(): Promise<string[]> {
  const configs = await prisma.modelConfig.findMany({
    where: { enabled: true },
    select: { modelId: true },
  });
  return configs.map((c) => c.modelId);
}

/**
 * Check guardrails for a user before allowing an AI call.
 * Returns { allowed: true } or { allowed: false, reason: string }.
 */
export async function checkGuardrails(
  userId: string,
  model: string
): Promise<{ allowed: boolean; reason?: string }> {
  // Load guardrails config
  const setting = await prisma.appSettings.findUnique({
    where: { key: 'openrouter_guardrails' },
  });

  if (!setting) return { allowed: true };

  let config;
  try {
    config = JSON.parse(setting.value);
  } catch {
    return { allowed: true };
  }

  // Load user info
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      aiEnabled: true,
      aiModelAllowlist: true,
      aiBudgetOverride: true,
    },
  });

  if (!user) return { allowed: false, reason: 'User not found' };
  if (!user.aiEnabled) return { allowed: false, reason: 'AI access disabled for your account' };

  // Check model allowlist
  const isAdmin = user.role === 'ADMIN';
  const allowlist = isAdmin ? config.modelAllowlistAdmin : config.modelAllowlistUser;

  if (allowlist && allowlist.length > 0 && !allowlist.includes('*')) {
    if (!allowlist.includes(model)) {
      return { allowed: false, reason: `Model ${model} is not available for your role` };
    }
  }

  // Check per-user model allowlist
  if (user.aiModelAllowlist) {
    const userModels = user.aiModelAllowlist.split(',').filter(Boolean);
    if (userModels.length > 0 && !userModels.includes(model)) {
      return { allowed: false, reason: `Model ${model} is not in your allowed models` };
    }
  }

  // Check global monthly budget
  if (config.globalMonthlyBudget) {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const monthSpend = await prisma.usageLog.aggregate({
      where: { createdAt: { gte: monthStart } },
      _sum: { cost: true },
    });

    if ((monthSpend._sum.cost ?? 0) >= config.globalMonthlyBudget) {
      return { allowed: false, reason: 'Global monthly budget exceeded' };
    }
  }

  // Check per-user monthly budget
  const userBudget = user.aiBudgetOverride ?? config.perUserMonthlyBudget;
  if (userBudget) {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const userMonthSpend = await prisma.usageLog.aggregate({
      where: { userId, createdAt: { gte: monthStart } },
      _sum: { cost: true },
    });

    if ((userMonthSpend._sum.cost ?? 0) >= userBudget) {
      return { allowed: false, reason: 'Your monthly AI budget has been exceeded' };
    }
  }

  // Check per-user daily request limit
  if (config.perUserDailyRequests) {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayCount = await prisma.usageLog.count({
      where: { userId, createdAt: { gte: todayStart } },
    });

    if (todayCount >= config.perUserDailyRequests) {
      return { allowed: false, reason: 'Daily request limit reached' };
    }
  }

  return { allowed: true };
}
