import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getAvailableModelsForUser } from '@/lib/providers/model-discovery';

/**
 * GET /api/models
 * Returns available models for the chat model selector.
 * Combines: DB-enabled models + provider discovery for connected providers.
 */
export async function GET() {
  try {
    const session = await auth();

    // Get enabled models from DB (legacy behavior)
    const dbConfigs = await prisma.modelConfig.findMany({
      where: { enabled: true },
      orderBy: [{ isDefault: 'desc' }, { modelId: 'asc' }],
    });

    const dbModels = dbConfigs.map((c) => ({
      value: c.modelId,
      label: c.displayName || formatModelName(c.modelId),
      isDefault: c.isDefault,
      maxTokensLimit: c.maxTokensLimit,
      temperatureDefault: c.temperatureDefault,
      source: 'config',
    }));

    // If user is logged in, also get models from connected providers
    if (session?.user?.id) {
      const available = await getAvailableModelsForUser(session.user.id);
      const dbModelIds = new Set(dbModels.map((m) => m.value));

      for (const { provider, providerName, models } of available) {
        for (const m of models) {
          const fullId = `${provider}/${m.id}`;
          if (!dbModelIds.has(fullId)) {
            dbModels.push({
              value: fullId,
              label: `${m.name} (${providerName})`,
              isDefault: false,
              maxTokensLimit: m.maxTokens,
              temperatureDefault: 0.7,
              source: 'discovery',
            });
          }
        }
      }
    }

    return NextResponse.json(dbModels);
  } catch (error) {
    console.error('[GET /api/models]', error);
    return NextResponse.json([], { status: 200 });
  }
}

function formatModelName(modelId: string): string {
  const name = modelId.split('/').pop() || modelId;
  return name
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
