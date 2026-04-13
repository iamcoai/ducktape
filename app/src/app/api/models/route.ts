import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAllProviders } from '@/lib/providers/registry';

/**
 * GET /api/models
 * Returns available models for the chat model selector.
 * Uses: DB-enabled models + static catalog from registry.
 */
export async function GET() {
  try {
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

    // Add popular static models from registry if not already in DB configs
    const dbModelIds = new Set(dbModels.map((m) => m.value));
    const providers = getAllProviders();
    for (const p of providers) {
      if (!p.models) continue;
      for (const m of p.models) {
        const fullId = `${p.id}/${m.id}`;
        if (!dbModelIds.has(fullId)) {
          dbModels.push({
            value: fullId,
            label: `${m.name} (${p.name})`,
            isDefault: false,
            maxTokensLimit: m.maxTokens ?? null,
            temperatureDefault: 0.7,
            source: 'catalog',
          });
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
