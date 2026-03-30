import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/admin/openrouter/usage/export
 * Export usage data as CSV.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const fromParam = searchParams.get('from');
    const toParam = searchParams.get('to');

    const now = new Date();
    const from = fromParam
      ? new Date(fromParam)
      : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const to = toParam ? new Date(toParam) : now;
    to.setHours(23, 59, 59, 999);

    const logs = await prisma.usageLog.findMany({
      where: { createdAt: { gte: from, lte: to } },
      orderBy: { createdAt: 'desc' },
      take: 10000,
    });

    // Resolve user names
    const userIds = [...new Set(logs.map((l) => l.userId))];
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, email: true },
    });
    const userMap = new Map(users.map((u) => [u.id, u]));

    // Build CSV
    const header = 'Date,User,Email,Model,Tokens,Prompt Tokens,Completion Tokens,Cost (USD),Latency (ms),Status,Endpoint';
    const rows = logs.map((log) => {
      const user = userMap.get(log.userId);
      return [
        log.createdAt.toISOString(),
        `"${user?.name || 'Unknown'}"`,
        `"${user?.email || ''}"`,
        `"${log.model}"`,
        log.tokens,
        log.promptTokens,
        log.completionTokens,
        log.cost.toFixed(6),
        log.latencyMs ?? '',
        log.status,
        `"${log.endpoint}"`,
      ].join(',');
    });

    const csv = [header, ...rows].join('\n');

    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="openrouter-usage-${from.toISOString().slice(0, 10)}-to-${to.toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    console.error('[Usage Export]', error);
    return NextResponse.json(
      { error: 'Failed to export usage data' },
      { status: 500 }
    );
  }
}
