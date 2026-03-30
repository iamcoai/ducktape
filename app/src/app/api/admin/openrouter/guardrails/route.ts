import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const GUARDRAILS_KEY = 'openrouter_guardrails';

export interface GuardrailsConfig {
  globalMonthlyBudget: number | null;
  perUserMonthlyBudget: number | null;
  perUserDailyRequests: number | null;
  alertThresholds: number[];
  modelAllowlistUser: string[];
  modelAllowlistAdmin: string[];
}

const DEFAULT_GUARDRAILS: GuardrailsConfig = {
  globalMonthlyBudget: null,
  perUserMonthlyBudget: null,
  perUserDailyRequests: null,
  alertThresholds: [50, 75, 90, 100],
  modelAllowlistUser: [],
  modelAllowlistAdmin: [],
};

/**
 * GET /api/admin/openrouter/guardrails
 */
export async function GET() {
  try {
    const setting = await prisma.appSettings.findUnique({
      where: { key: GUARDRAILS_KEY },
    });

    const config: GuardrailsConfig = setting
      ? JSON.parse(setting.value)
      : DEFAULT_GUARDRAILS;

    // Get current month spend for context
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const monthSpend = await prisma.usageLog.aggregate({
      where: { createdAt: { gte: monthStart } },
      _sum: { cost: true },
    });

    return NextResponse.json({
      config,
      currentMonthSpend: monthSpend._sum.cost ?? 0,
    });
  } catch (error) {
    console.error('[Guardrails GET]', error);
    return NextResponse.json({
      config: DEFAULT_GUARDRAILS,
      currentMonthSpend: 0,
    });
  }
}

/**
 * POST /api/admin/openrouter/guardrails
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();

    const config: GuardrailsConfig = {
      globalMonthlyBudget: body.globalMonthlyBudget ?? null,
      perUserMonthlyBudget: body.perUserMonthlyBudget ?? null,
      perUserDailyRequests: body.perUserDailyRequests ?? null,
      alertThresholds: body.alertThresholds || [50, 75, 90, 100],
      modelAllowlistUser: body.modelAllowlistUser || [],
      modelAllowlistAdmin: body.modelAllowlistAdmin || [],
    };

    await prisma.appSettings.upsert({
      where: { key: GUARDRAILS_KEY },
      update: { value: JSON.stringify(config) },
      create: { key: GUARDRAILS_KEY, value: JSON.stringify(config) },
    });

    return NextResponse.json({ success: true, config });
  } catch (error) {
    console.error('[Guardrails POST]', error);
    return NextResponse.json(
      { error: 'Failed to save guardrails' },
      { status: 500 }
    );
  }
}
