import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/models
 * Public endpoint — returns enabled models for the chat model selector.
 * No admin auth required (authenticated users can see enabled models).
 */
export async function GET() {
  try {
    const configs = await prisma.modelConfig.findMany({
      where: { enabled: true },
      orderBy: [{ isDefault: 'desc' }, { modelId: 'asc' }],
    });

    const models = configs.map((c) => ({
      value: c.modelId,
      label: c.displayName || formatModelName(c.modelId),
      isDefault: c.isDefault,
      maxTokensLimit: c.maxTokensLimit,
      temperatureDefault: c.temperatureDefault,
    }));

    return NextResponse.json(models);
  } catch (error) {
    console.error('[GET /api/models]', error);
    return NextResponse.json([], { status: 200 });
  }
}

function formatModelName(modelId: string): string {
  // "openai/gpt-4o" → "GPT-4o"
  // "anthropic/claude-sonnet-4" → "Claude Sonnet 4"
  const name = modelId.split('/').pop() || modelId;
  return name
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
