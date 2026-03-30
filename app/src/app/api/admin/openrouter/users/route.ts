import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/admin/openrouter/users
 * List all users with their AI access configuration and usage stats.
 */
export async function GET() {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        aiEnabled: true,
        aiModelAllowlist: true,
        aiBudgetOverride: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    // Get usage stats per user for current month
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const usageByUser = await prisma.usageLog.groupBy({
      by: ['userId'],
      where: { createdAt: { gte: monthStart } },
      _sum: { tokens: true, cost: true },
      _count: { id: true },
    });

    const usageMap = new Map(
      usageByUser.map((u) => [
        u.userId,
        {
          monthlyTokens: u._sum.tokens ?? 0,
          monthlyCost: u._sum.cost ?? 0,
          monthlyRequests: u._count.id,
        },
      ])
    );

    // Get today's request count per user
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayByUser = await prisma.usageLog.groupBy({
      by: ['userId'],
      where: { createdAt: { gte: todayStart } },
      _count: { id: true },
    });

    const todayMap = new Map(
      todayByUser.map((u) => [u.userId, u._count.id])
    );

    const result = users.map((user) => {
      const usage = usageMap.get(user.id) ?? {
        monthlyTokens: 0,
        monthlyCost: 0,
        monthlyRequests: 0,
      };
      return {
        ...user,
        aiModelAllowlist: user.aiModelAllowlist
          ? user.aiModelAllowlist.split(',').filter(Boolean)
          : [],
        usage: {
          ...usage,
          todayRequests: todayMap.get(user.id) ?? 0,
        },
      };
    });

    return NextResponse.json({ users: result });
  } catch (error) {
    console.error('[OpenRouter Users]', error);
    return NextResponse.json(
      { error: 'Failed to fetch users' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/admin/openrouter/users
 * Update a user's AI access configuration.
 * Body: { userId, aiEnabled?, aiModelAllowlist?, aiBudgetOverride? }
 */
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { userId, aiEnabled, aiModelAllowlist, aiBudgetOverride } = body;

    if (!userId) {
      return NextResponse.json(
        { error: 'userId is required' },
        { status: 400 }
      );
    }

    const updateData: Record<string, unknown> = {};
    if (typeof aiEnabled === 'boolean') updateData.aiEnabled = aiEnabled;
    if (Array.isArray(aiModelAllowlist)) {
      updateData.aiModelAllowlist = aiModelAllowlist.join(',');
    }
    if (aiBudgetOverride !== undefined) {
      updateData.aiBudgetOverride = aiBudgetOverride;
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        aiEnabled: true,
        aiModelAllowlist: true,
        aiBudgetOverride: true,
      },
    });

    return NextResponse.json({ success: true, user });
  } catch (error) {
    console.error('[OpenRouter Users PATCH]', error);
    return NextResponse.json(
      { error: 'Failed to update user' },
      { status: 500 }
    );
  }
}
