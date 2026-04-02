import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

/* ------------------------------------------------------------------ */
/*  GET /api/analytics  (admin only)                                   */
/*  Query params: from, to (ISO date strings, optional)                */
/* ------------------------------------------------------------------ */

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = request.nextUrl;
    const fromParam = searchParams.get('from');
    const toParam = searchParams.get('to');

    // Default range: last 30 days
    const now = new Date();
    const from = fromParam
      ? new Date(fromParam)
      : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const to = toParam ? new Date(toParam) : now;

    // Ensure "to" covers the full day
    to.setHours(23, 59, 59, 999);

    const whereClause = {
      createdAt: {
        gte: from,
        lte: to,
      },
    };

    // ---- Aggregated totals ----
    const totals = await prisma.usageLog.aggregate({
      where: whereClause,
      _sum: {
        tokens: true,
        cost: true,
      },
      _count: {
        id: true,
      },
    });

    // ---- Active users count ----
    const activeUsers = await prisma.usageLog.groupBy({
      by: ['userId'],
      where: whereClause,
    });

    // ---- Usage by date (for token consumption chart) ----
    const rawByDate = await prisma.usageLog.groupBy({
      by: ['createdAt'],
      where: whereClause,
      _sum: {
        tokens: true,
        cost: true,
      },
      _count: {
        id: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    // Bucket by day
    const byDateMap = new Map<
      string,
      { date: string; tokens: number; cost: number; count: number }
    >();
    for (const row of rawByDate) {
      const dateKey = row.createdAt.toISOString().slice(0, 10);
      const existing = byDateMap.get(dateKey) ?? {
        date: dateKey,
        tokens: 0,
        cost: 0,
        count: 0,
      };
      existing.tokens += row._sum.tokens ?? 0;
      existing.cost += row._sum.cost ?? 0;
      existing.count += row._count.id;
      byDateMap.set(dateKey, existing);
    }
    const byDate = Array.from(byDateMap.values());

    // ---- Usage by model (for cost breakdown) ----
    const byModel = await prisma.usageLog.groupBy({
      by: ['model'],
      where: whereClause,
      _sum: {
        tokens: true,
        cost: true,
      },
      _count: {
        id: true,
      },
      orderBy: {
        _sum: {
          cost: 'desc',
        },
      },
    });

    const costByModel = byModel.map((row) => ({
      model: row.model,
      tokens: row._sum.tokens ?? 0,
      cost: row._sum.cost ?? 0,
      requests: row._count.id,
    }));

    // ---- Usage by agent (for agent performance table) ----
    const byAgent = await prisma.usageLog.groupBy({
      by: ['agentId'],
      where: {
        ...whereClause,
        agentId: { not: null },
      },
      _sum: {
        tokens: true,
        cost: true,
      },
      _count: {
        id: true,
      },
      orderBy: {
        _count: {
          id: 'desc',
        },
      },
    });

    // Resolve agent names
    const agentIds = byAgent
      .map((row) => row.agentId)
      .filter((id): id is string => id !== null);

    const agents =
      agentIds.length > 0
        ? await prisma.agent.findMany({
            where: { id: { in: agentIds } },
            select: { id: true, name: true },
          })
        : [];

    const agentNameMap = new Map(agents.map((a) => [a.id, a.name]));

    const agentPerformance = byAgent.map((row) => ({
      agentId: row.agentId,
      agentName: row.agentId ? agentNameMap.get(row.agentId) ?? 'Unknown' : 'Unknown',
      executions: row._count.id,
      tokensUsed: row._sum.tokens ?? 0,
      cost: row._sum.cost ?? 0,
    }));

    // ---- Most active agent ----
    const mostActiveAgent = agentPerformance.length > 0 ? agentPerformance[0] : null;

    // ---- Build response ----
    return NextResponse.json({
      period: {
        from: from.toISOString(),
        to: to.toISOString(),
      },
      summary: {
        totalTokens: totals._sum.tokens ?? 0,
        totalCost: totals._sum.cost ?? 0,
        totalRequests: totals._count.id,
        activeUsers: activeUsers.length,
        mostActiveAgent: mostActiveAgent
          ? {
              name: mostActiveAgent.agentName,
              executions: mostActiveAgent.executions,
            }
          : null,
      },
      byDate,
      costByModel,
      agentPerformance,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('[Analytics API]', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
