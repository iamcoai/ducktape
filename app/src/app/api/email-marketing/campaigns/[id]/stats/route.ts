import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const campaign = await prisma.emailCampaign.findFirst({
      where: { id, userId: session.user.id },
      select: { id: true, name: true, status: true },
    });

    if (!campaign) {
      return NextResponse.json({ error: 'Campagne niet gevonden' }, { status: 404 });
    }

    // Count traces by status (matching Odoo mailing_trace statuses)
    const [sent, opened, clicked, bounced, error] = await Promise.all([
      prisma.emailTrace.count({ where: { campaignId: id, status: 'sent' } }),
      prisma.emailTrace.count({ where: { campaignId: id, status: 'opened' } }),
      prisma.emailTrace.count({ where: { campaignId: id, status: 'clicked' } }),
      prisma.emailTrace.count({ where: { campaignId: id, status: 'bounced' } }),
      prisma.emailTrace.count({ where: { campaignId: id, status: 'error' } }),
    ]);

    const total = sent + opened + clicked + bounced + error;
    const delivered = sent + opened + clicked; // delivered = not bounced/error

    return NextResponse.json({
      campaignId: id,
      total,
      sent,
      opened,
      clicked,
      bounced,
      error,
      delivered,
      // Percentages (like Odoo's mailing_trace_report)
      openRate: total > 0 ? Math.round(((opened + clicked) / total) * 100) : 0,
      clickRate: total > 0 ? Math.round((clicked / total) * 100) : 0,
      bounceRate: total > 0 ? Math.round((bounced / total) * 100) : 0,
      errorRate: total > 0 ? Math.round((error / total) * 100) : 0,
      deliveryRate: total > 0 ? Math.round((delivered / total) * 100) : 0,
    });
  } catch (error) {
    console.error('[EMAIL_CAMPAIGN_STATS]', error);
    return NextResponse.json(
      { error: 'Fout bij ophalen statistieken' },
      { status: 500 }
    );
  }
}
