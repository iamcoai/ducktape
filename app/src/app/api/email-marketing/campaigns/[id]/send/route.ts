import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function POST(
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
      include: {
        contactList: {
          include: {
            contacts: { where: { status: 'subscribed' } },
          },
        },
      },
    });

    if (!campaign) {
      return NextResponse.json({ error: 'Campagne niet gevonden' }, { status: 404 });
    }

    if (campaign.status !== 'draft') {
      return NextResponse.json(
        { error: 'Alleen concept-campagnes kunnen worden verzonden' },
        { status: 400 }
      );
    }

    if (!campaign.contactList) {
      return NextResponse.json(
        { error: 'Selecteer eerst een contactlijst' },
        { status: 400 }
      );
    }

    if (campaign.contactList.contacts.length === 0) {
      return NextResponse.json(
        { error: 'De contactlijst bevat geen actieve abonnees' },
        { status: 400 }
      );
    }

    // Mark as sending
    await prisma.emailCampaign.update({
      where: { id },
      data: { status: 'sending' },
    });

    // Create trace records for each subscribed contact
    // In production, this would trigger actual email sending via SMTP/SendGrid/etc.
    const traceData = campaign.contactList.contacts.map((contact) => ({
      campaignId: id,
      contactId: contact.id,
      status: 'sent' as const,
      sentAt: new Date(),
    }));

    await prisma.emailTrace.createMany({ data: traceData });

    // Mark as sent
    const updated = await prisma.emailCampaign.update({
      where: { id },
      data: {
        status: 'sent',
        sentDate: new Date(),
      },
      include: {
        contactList: { select: { id: true, name: true } },
        _count: { select: { traces: true } },
      },
    });

    return NextResponse.json({
      ...updated,
      sentCount: traceData.length,
      message: `Campagne verzonden naar ${traceData.length} contacten`,
    });
  } catch (error) {
    console.error('[EMAIL_CAMPAIGN_SEND]', error);
    return NextResponse.json(
      { error: 'Fout bij verzenden campagne' },
      { status: 500 }
    );
  }
}
