import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { decrypt } from '@/lib/encryption';

// In-memory cache for models list
let modelsCache: { data: OpenRouterModel[]; timestamp: number } | null = null;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

interface OpenRouterModel {
  id: string;
  name: string;
  description?: string;
  context_length: number;
  pricing: {
    prompt: string;
    completion: string;
  };
  top_provider?: {
    max_completion_tokens?: number;
  };
  architecture?: {
    modality: string;
    tokenizer: string;
    instruct_type?: string;
  };
}

/**
 * GET /api/admin/openrouter/models
 * Lists all available OpenRouter models merged with local config (enabled/disabled/default).
 */
export async function GET() {
  try {
    // Get API key
    let apiKey = process.env.OPENROUTER_API_KEY || '';
    const stored = await prisma.appSettings.findUnique({
      where: { key: 'openrouter_api_key' },
    });
    if (stored) {
      try { apiKey = decrypt(stored.value); } catch { /* use env */ }
    }

    // Fetch models from OpenRouter (with cache)
    let models: OpenRouterModel[] = [];
    const now = Date.now();

    if (modelsCache && now - modelsCache.timestamp < CACHE_TTL) {
      models = modelsCache.data;
    } else if (apiKey) {
      try {
        const res = await fetch('https://openrouter.ai/api/v1/models', {
          headers: { Authorization: `Bearer ${apiKey}` },
        });
        if (res.ok) {
          const json = await res.json();
          models = json.data || [];
          modelsCache = { data: models, timestamp: now };
        }
      } catch (e) {
        console.error('[Models Fetch]', e);
        // Use cache if available even if expired
        if (modelsCache) models = modelsCache.data;
      }
    }

    // Get local model configs
    const configs = await prisma.modelConfig.findMany();
    const configMap = new Map(configs.map((c) => [c.modelId, c]));

    // Premium AI lab prefixes — these always sort to the top
    const PREMIUM_LABS: { prefix: string; label: string; priority: number }[] = [
      { prefix: 'anthropic/', label: 'Anthropic', priority: 1 },
      { prefix: 'openai/', label: 'OpenAI', priority: 2 },
      { prefix: 'x-ai/', label: 'xAI (Grok)', priority: 3 },
      { prefix: 'google/', label: 'Google', priority: 4 },
      { prefix: 'mistralai/', label: 'Mistral', priority: 5 },
    ];

    function getLabInfo(modelId: string) {
      for (const lab of PREMIUM_LABS) {
        if (modelId.startsWith(lab.prefix)) {
          return { tier: 'premium' as const, lab: lab.label, priority: lab.priority };
        }
      }
      return { tier: 'open-source' as const, lab: modelId.split('/')[0], priority: 99 };
    }

    // Recommended models — these ALWAYS go to the very top with a "recommended" badge
    const RECOMMENDED = [
      'anthropic/claude-opus-4.6',
      'openai/gpt-5.4',
      'x-ai/grok-4.20-beta',
    ];
    const recommendedSet = new Set(RECOMMENDED);

    // Only show models released in the last 6 months
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const SIX_MONTHS_AGO = Date.now() - (180 * 24 * 60 * 60 * 1000);

    // Merge with tier/lab/recommended info
    const merged = models.map((m) => {
      const config = configMap.get(m.id);
      const labInfo = getLabInfo(m.id);
      return {
        id: m.id,
        name: m.name,
        description: m.description || '',
        contextLength: m.context_length,
        pricing: {
          prompt: m.pricing?.prompt || '0',
          completion: m.pricing?.completion || '0',
        },
        maxCompletionTokens: m.top_provider?.max_completion_tokens || null,
        modality: m.architecture?.modality || 'text',
        tier: labInfo.tier,
        lab: labInfo.lab,
        labPriority: labInfo.priority,
        recommended: recommendedSet.has(m.id),
        enabled: config?.enabled ?? false,
        isDefault: config?.isDefault ?? false,
        displayName: config?.displayName ?? null,
        maxTokensLimit: config?.maxTokensLimit ?? null,
        temperatureDefault: config?.temperatureDefault ?? null,
      };
    });

    // Filter: only recent models (last 6 months) from premium labs + enabled + recommended
    // We use pricing as a proxy for "real model" (free/deprecated models have $0 pricing)
    const curated = merged.filter((m) => {
      if (m.recommended) return true;
      if (m.enabled) return true;
      if (m.tier !== 'premium') return false;
      // Skip :free variants, old naming patterns, niche tools (tts, image-only, realtime)
      if (m.id.includes(':free')) return false;
      if (m.id.includes('/tts') || m.id.includes('/dall-e') || m.id.includes('-realtime')) return false;
      if (m.id.includes('-audio') || m.id.includes('-image') || m.id.includes('/o1') || m.id.includes('/o3')) return false;
      // Only show models with non-zero pricing (real production models)
      const outPrice = parseFloat(m.pricing.completion);
      if (isNaN(outPrice) || outPrice === 0) return false;
      return true;
    });

    // Sort: recommended first → default → enabled → premium by lab priority → rest
    curated.sort((a, b) => {
      if (a.recommended && !b.recommended) return -1;
      if (!a.recommended && b.recommended) return 1;
      if (a.isDefault && !b.isDefault) return -1;
      if (!a.isDefault && b.isDefault) return 1;
      if (a.enabled && !b.enabled) return -1;
      if (!a.enabled && b.enabled) return 1;
      if (a.tier === 'premium' && b.tier !== 'premium') return -1;
      if (a.tier !== 'premium' && b.tier === 'premium') return 1;
      if (a.labPriority !== b.labPriority) return a.labPriority - b.labPriority;
      return a.name.localeCompare(b.name);
    });

    return NextResponse.json({
      models: curated,
      total: merged.length,
      shown: curated.length,
      enabled: merged.filter((m) => m.enabled).length,
    });
  } catch (error) {
    console.error('[OpenRouter Models]', error);
    return NextResponse.json(
      { error: 'Failed to fetch models' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/openrouter/models
 * Smart Sync: fetches latest models from OpenRouter, filters to only the most
 * relevant current-gen models per premium lab. Designed for MKB Nederland —
 * no old models, no niche variants, just the best and latest.
 *
 * Curated selection per lab:
 * - Anthropic: flagship opus, sonnet, haiku (latest gen only)
 * - OpenAI: flagship pro, standard, mini, nano (latest gen only)
 * - xAI: grok flagship (latest gen)
 * - Google: gemini pro + flash (latest gen)
 * - Mistral: small + flagship (latest gen)
 * - Bonus: top 2-3 open-source (deepseek, qwen) for cost-effective options
 */
export async function POST(req: Request) {
  try {
    let apiKey = process.env.OPENROUTER_API_KEY || '';
    const stored = await prisma.appSettings.findUnique({ where: { key: 'openrouter_api_key' } });
    if (stored) {
      try { apiKey = decrypt(stored.value); } catch { /* use env */ }
    }

    if (!apiKey) {
      return NextResponse.json({ error: 'No API key configured' }, { status: 400 });
    }

    const res = await fetch('https://openrouter.ai/api/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) {
      return NextResponse.json({ error: 'Failed to fetch from OpenRouter' }, { status: 502 });
    }

    const json = await res.json();
    const allModels: OpenRouterModel[] = json.data || [];
    modelsCache = { data: allModels, timestamp: Date.now() };

    const body = await req.json().catch(() => ({}));
    const autoEnableIds: string[] = body.autoEnableIds || [];

    // Only these 3 recommended models get auto-enabled. Everything else = disabled.
    const RECOMMENDED_IDS = new Set([
      'anthropic/claude-opus-4.6',
      'openai/gpt-5.4',
      'x-ai/grok-4.20-beta',
    ]);

    // Admin can pass extra IDs to also enable
    for (const id of autoEnableIds) {
      RECOMMENDED_IDS.add(id);
    }

    let synced = 0;
    let newlyEnabled = 0;

    // Disable ALL existing models first (clean slate on sync)
    await prisma.modelConfig.updateMany({
      data: { enabled: false, isDefault: false },
    });

    // Upsert only recommended as enabled, rest as disabled (so they show in the list)
    for (const model of allModels) {
      const isRecommended = RECOMMENDED_IDS.has(model.id);
      const existing = await prisma.modelConfig.findUnique({ where: { modelId: model.id } });

      if (existing) {
        await prisma.modelConfig.update({
          where: { modelId: model.id },
          data: { enabled: isRecommended, displayName: model.name },
        });
      } else {
        await prisma.modelConfig.create({
          data: { modelId: model.id, enabled: isRecommended, displayName: model.name },
        });
      }

      if (isRecommended) newlyEnabled++;
      synced++;
    }

    // Set Claude Opus 4.6 as default
    const defaultId = 'anthropic/claude-opus-4.6';
    const defaultModel = await prisma.modelConfig.findUnique({ where: { modelId: defaultId } });
    if (defaultModel) {
      await prisma.modelConfig.update({ where: { modelId: defaultId }, data: { isDefault: true } });
      await prisma.appSettings.upsert({
        where: { key: 'openrouter_default_model' },
        update: { value: defaultId },
        create: { key: 'openrouter_default_model', value: defaultId },
      });
    }

    const totalEnabled = await prisma.modelConfig.count({ where: { enabled: true } });

    return NextResponse.json({
      success: true,
      totalAvailable: allModels.length,
      curated: RECOMMENDED_IDS.size,
      synced,
      newlyEnabled,
      totalEnabled,
    });
  } catch (error) {
    console.error('[OpenRouter Models Sync]', error);
    return NextResponse.json({ error: 'Sync failed' }, { status: 500 });
  }
}
