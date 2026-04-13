import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const months = Math.min(
      Math.max(Number.parseInt(req.nextUrl.searchParams.get('months') || '4', 10) || 4, 1),
      12
    );

    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + months, 1);

    const [leads, users] = await Promise.all([
      prisma.crmLead.findMany({
        where: {
          active: true,
          wonStatus: 'pending',
          type: 'opportunity',
          OR: [
            { dateDeadline: { gte: start, lt: end } },
            { dateDeadline: null },
          ],
        },
        include: {
          stage: { select: { id: true, name: true, sequence: true, color: true } },
        },
        orderBy: [{ dateDeadline: 'asc' }, { probability: 'desc' }],
      }),
      prisma.user.findMany({
        select: { id: true, name: true, email: true },
      }),
    ]);
    const userMap = new Map(users.map((user) => [user.id, user]));

    const buckets: Array<{ key: string; label: string; pipeline: number; weighted: number; count: number }> = [];
    for (let i = 0; i < months; i += 1) {
      const date = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const key = monthKey(date);
      buckets.push({
        key,
        label: date.toLocaleDateString('nl-NL', { month: 'short', year: 'numeric' }),
        pipeline: 0,
        weighted: 0,
        count: 0,
      });
    }

    const bucketMap = new Map(buckets.map((bucket) => [bucket.key, bucket]));
    const assigneeMap = new Map<
      string,
      {
        userId: string;
        name: string;
        email: string;
        openOpportunities: number;
        pipelineRevenue: number;
        weightedRevenue: number;
      }
    >();

    for (const lead of leads) {
      const bucketKey = monthKey(lead.dateDeadline ?? now);
      const bucket = bucketMap.get(bucketKey);
      const weighted = Math.round(lead.expectedRevenue * (lead.probability / 100));

      if (bucket) {
        bucket.pipeline += lead.expectedRevenue;
        bucket.weighted += weighted;
        bucket.count += 1;
      }

      const existing =
        assigneeMap.get(lead.userId) ??
        {
          userId: lead.userId,
          name: userMap.get(lead.userId)?.name ?? 'Onbekend',
          email: userMap.get(lead.userId)?.email ?? '',
          openOpportunities: 0,
          pipelineRevenue: 0,
          weightedRevenue: 0,
        };

      existing.openOpportunities += 1;
      existing.pipelineRevenue += lead.expectedRevenue;
      existing.weightedRevenue += weighted;
      assigneeMap.set(lead.userId, existing);
    }

    return NextResponse.json({
      horizonMonths: months,
      buckets,
      assignees: Array.from(assigneeMap.values()).sort(
        (a, b) => b.weightedRevenue - a.weightedRevenue
      ),
      topOpportunities: leads.slice(0, 12).map((lead) => ({
        id: lead.id,
        name: lead.name,
        partnerName: lead.partnerName,
        expectedRevenue: lead.expectedRevenue,
        probability: lead.probability,
        weightedRevenue: Math.round(lead.expectedRevenue * (lead.probability / 100)),
        deadline: lead.dateDeadline,
        stage: lead.stage,
      })),
    });
  } catch (error) {
    console.error('[CRM_FORECAST_GET]', error);
    return NextResponse.json({ error: 'Fout bij ophalen CRM forecast' }, { status: 500 });
  }
}
