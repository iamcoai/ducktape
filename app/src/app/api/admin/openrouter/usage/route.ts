import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/admin/openrouter/usage
 * Comprehensive usage analytics for admin dashboard.
 * Query params: from, to, userId, model
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const fromParam = searchParams.get('from');
    const toParam = searchParams.get('to');
    const userIdFilter = searchParams.get('userId');
    const modelFilter = searchParams.get('model');

    const now = new Date();
    const from = fromParam
      ? new Date(fromParam)
      : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const to = toParam ? new Date(toParam) : now;
    to.setHours(23, 59, 59, 999);

    // Build where clause
    const whereClause: Record<string, unknown> = {
      createdAt: { gte: from, lte: to },
    };
    if (userIdFilter) whereClause.userId = userIdFilter;
    if (modelFilter) whereClause.model = modelFilter;

    // Aggregated totals
    const totals = await prisma.usageLog.aggregate({
      where: whereClause,
      _sum: { tokens: true, cost: true, promptTokens: true, completionTokens: true },
      _count: { id: true },
      _avg: { latencyMs: true },
    });

    // Active users count
    const activeUsers = await prisma.usageLog.groupBy({
      by: ['userId'],
      where: whereClause,
    });

    // Usage by date
    const rawByDate = await prisma.usageLog.groupBy({
      by: ['createdAt'],
      where: whereClause,
      _sum: { tokens: true, cost: true, promptTokens: true, completionTokens: true },
      _count: { id: true },
      orderBy: { createdAt: 'asc' },
    });

    const byDateMap = new Map<string, {
      date: string; tokens: number; cost: number; requests: number;
      promptTokens: number; completionTokens: number;
    }>();
    for (const row of rawByDate) {
      const dateKey = row.createdAt.toISOString().slice(0, 10);
      const existing = byDateMap.get(dateKey) ?? {
        date: dateKey, tokens: 0, cost: 0, requests: 0,
        promptTokens: 0, completionTokens: 0,
      };
      existing.tokens += row._sum.tokens ?? 0;
      existing.cost += row._sum.cost ?? 0;
      existing.requests += row._count.id;
      existing.promptTokens += row._sum.promptTokens ?? 0;
      existing.completionTokens += row._sum.completionTokens ?? 0;
      byDateMap.set(dateKey, existing);
    }

    // Cost by model
    const byModel = await prisma.usageLog.groupBy({
      by: ['model'],
      where: whereClause,
      _sum: { tokens: true, cost: true },
      _count: { id: true },
      _avg: { latencyMs: true },
      orderBy: { _sum: { cost: 'desc' } },
    });

    // Usage by user
    const byUser = await prisma.usageLog.groupBy({
      by: ['userId'],
      where: whereClause,
      _sum: { tokens: true, cost: true },
      _count: { id: true },
      orderBy: { _sum: { cost: 'desc' } },
    });

    // Resolve user names
    const userIds = byUser.map((r) => r.userId);
    const users = userIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, name: true, email: true },
        })
      : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    const usageByUser = byUser.map((row) => {
      const user = userMap.get(row.userId);
      return {
        userId: row.userId,
        userName: user?.name || 'Unknown',
        userEmail: user?.email || '',
        requests: row._count.id,
        tokens: row._sum.tokens ?? 0,
        cost: row._sum.cost ?? 0,
      };
    });

    // Today's stats
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayStats = await prisma.usageLog.aggregate({
      where: { createdAt: { gte: todayStart } },
      _sum: { tokens: true, cost: true },
      _count: { id: true },
    });

    // Current month stats (for guardrail comparison)
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthStats = await prisma.usageLog.aggregate({
      where: { createdAt: { gte: monthStart } },
      _sum: { cost: true },
      _count: { id: true },
    });

    return NextResponse.json({
      period: { from: from.toISOString(), to: to.toISOString() },
      summary: {
        totalTokens: totals._sum.tokens ?? 0,
        totalPromptTokens: totals._sum.promptTokens ?? 0,
        totalCompletionTokens: totals._sum.completionTokens ?? 0,
        totalCost: totals._sum.cost ?? 0,
        totalRequests: totals._count.id,
        activeUsers: activeUsers.length,
        avgLatencyMs: Math.round(totals._avg.latencyMs ?? 0),
      },
      today: {
        tokens: todayStats._sum.tokens ?? 0,
        cost: todayStats._sum.cost ?? 0,
        requests: todayStats._count.id,
      },
      currentMonth: {
        cost: monthStats._sum.cost ?? 0,
        requests: monthStats._count.id,
      },
      byDate: Array.from(byDateMap.values()),
      byModel: byModel.map((row) => ({
        model: row.model,
        tokens: row._sum.tokens ?? 0,
        cost: row._sum.cost ?? 0,
        requests: row._count.id,
        avgLatencyMs: Math.round(row._avg.latencyMs ?? 0),
      })),
      byUser: usageByUser,
    });
  } catch (error) {
    console.error('[OpenRouter Usage]', error);
    return NextResponse.json(
      { error: 'Failed to fetch usage data' },
      { status: 500 }
    );
  }
}
