import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const ROUTING_KEY = 'openrouter_routing_config';

export interface RoutingConfig {
  sort: 'price' | 'throughput' | 'latency';
  providerOrder: string[];
  providerAllow: string[];
  providerIgnore: string[];
  fallbackModels: string[];
  dataCollection: 'allow' | 'deny';
  maxPrice: number | null;
}

const DEFAULT_ROUTING: RoutingConfig = {
  sort: 'price',
  providerOrder: [],
  providerAllow: [],
  providerIgnore: [],
  fallbackModels: [],
  dataCollection: 'deny',
  maxPrice: null,
};

/**
 * GET /api/admin/openrouter/routing
 * Returns current routing configuration.
 */
export async function GET() {
  try {
    const setting = await prisma.appSettings.findUnique({
      where: { key: ROUTING_KEY },
    });

    const config: RoutingConfig = setting
      ? JSON.parse(setting.value)
      : DEFAULT_ROUTING;

    return NextResponse.json(config);
  } catch (error) {
    console.error('[Routing GET]', error);
    return NextResponse.json(DEFAULT_ROUTING);
  }
}

/**
 * POST /api/admin/openrouter/routing
 * Saves routing configuration.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();

    const config: RoutingConfig = {
      sort: body.sort || 'price',
      providerOrder: body.providerOrder || [],
      providerAllow: body.providerAllow || [],
      providerIgnore: body.providerIgnore || [],
      fallbackModels: body.fallbackModels || [],
      dataCollection: body.dataCollection || 'deny',
      maxPrice: body.maxPrice ?? null,
    };

    await prisma.appSettings.upsert({
      where: { key: ROUTING_KEY },
      update: { value: JSON.stringify(config) },
      create: { key: ROUTING_KEY, value: JSON.stringify(config) },
    });

    return NextResponse.json({ success: true, config });
  } catch (error) {
    console.error('[Routing POST]', error);
    return NextResponse.json(
      { error: 'Failed to save routing config' },
      { status: 500 }
    );
  }
}
