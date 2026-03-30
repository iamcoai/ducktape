import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

interface ModelConfigInput {
  modelId: string;
  enabled?: boolean;
  isDefault?: boolean;
  displayName?: string | null;
  maxTokensLimit?: number | null;
  temperatureDefault?: number | null;
}

/**
 * POST /api/admin/openrouter/models/config
 * Save model configuration (enable/disable, set defaults).
 * Body: { models: ModelConfigInput[] } or single { modelId, enabled, isDefault, ... }
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const inputs: ModelConfigInput[] = body.models
      ? body.models
      : [body];

    const results = [];

    for (const input of inputs) {
      if (!input.modelId) continue;

      // If setting as default, clear other defaults first
      if (input.isDefault) {
        await prisma.modelConfig.updateMany({
          where: { isDefault: true },
          data: { isDefault: false },
        });
      }

      const config = await prisma.modelConfig.upsert({
        where: { modelId: input.modelId },
        update: {
          enabled: input.enabled,
          isDefault: input.isDefault,
          displayName: input.displayName,
          maxTokensLimit: input.maxTokensLimit,
          temperatureDefault: input.temperatureDefault,
        },
        create: {
          modelId: input.modelId,
          enabled: input.enabled ?? true,
          isDefault: input.isDefault ?? false,
          displayName: input.displayName,
          maxTokensLimit: input.maxTokensLimit,
          temperatureDefault: input.temperatureDefault,
        },
      });

      results.push(config);
    }

    // If a default was set, also update AppSettings for quick lookup
    const defaultModel = await prisma.modelConfig.findFirst({
      where: { isDefault: true },
    });
    if (defaultModel) {
      await prisma.appSettings.upsert({
        where: { key: 'openrouter_default_model' },
        update: { value: defaultModel.modelId },
        create: { key: 'openrouter_default_model', value: defaultModel.modelId },
      });
    }

    return NextResponse.json({ success: true, updated: results.length });
  } catch (error) {
    console.error('[Model Config]', error);
    return NextResponse.json(
      { error: 'Failed to save model config' },
      { status: 500 }
    );
  }
}
