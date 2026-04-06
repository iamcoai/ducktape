import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

/**
 * GET /api/crm/stats — Pipeline statistics
 * Returns count per stage, total revenue, win rate, etc.
 */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get all stages with lead counts
    const stages = await prisma.crmStage.findMany({
      orderBy: { sequence: 'asc' },
      include: {
        _count: { select: { leads: true } },
      },
    });

    // Overall stats
    const [
      totalLeads,
      activeLeads,
      wonLeads,
      lostLeads,
    ] = await Promise.all([
      prisma.crmLead.count(),
      prisma.crmLead.count({ where: { active: true, wonStatus: 'pending' } }),
      prisma.crmLead.count({ where: { wonStatus: 'won' } }),
      prisma.crmLead.count({ where: { wonStatus: 'lost' } }),
    ]);

    // Revenue aggregation
    const revenueData = await prisma.crmLead.aggregate({
      where: { active: true, wonStatus: 'pending' },
      _sum: { expectedRevenue: true },
    });

    const wonRevenueData = await prisma.crmLead.aggregate({
      where: { wonStatus: 'won' },
      _sum: { expectedRevenue: true },
    });

    // Per-stage breakdown
    const stageStats = stages.map(stage => ({
      id: stage.id,
      name: stage.name,
      color: stage.color,
      sequence: stage.sequence,
      isWon: stage.isWon,
      count: stage._count.leads,
    }));

    // Win rate
    const closedTotal = wonLeads + lostLeads;
    const winRate = closedTotal > 0 ? Math.round((wonLeads / closedTotal) * 100) : 0;

    return NextResponse.json({
      totalLeads,
      activeLeads,
      wonLeads,
      lostLeads,
      winRate,
      pipelineRevenue: revenueData._sum.expectedRevenue ?? 0,
      wonRevenue: wonRevenueData._sum.expectedRevenue ?? 0,
      stageStats,
    });
  } catch (error) {
    console.error('[CRM_STATS_GET]', error);
    return NextResponse.json({ error: 'Fout bij ophalen statistieken' }, { status: 500 });
  }
}
