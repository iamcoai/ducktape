import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, EmailCampaignCreateSchema } from '@/lib/validate';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const campaigns = await prisma.emailCampaign.findMany({
      where: { userId: session.user.id },
      include: {
        contactList: { select: { id: true, name: true } },
        _count: { select: { traces: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(campaigns);
  } catch (error) {
    console.error('[EMAIL_CAMPAIGNS_GET]', error);
    return NextResponse.json(
      { error: 'Fout bij ophalen campagnes' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = parseBody(EmailCampaignCreateSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const { name, subject, bodyHtml, contactListId, replyTo, senderName, scheduledDate } = parsed.data;

    // Validate contact list belongs to user if provided
    if (contactListId) {
      const list = await prisma.contactList.findFirst({
        where: { id: contactListId, userId: session.user.id },
      });
      if (!list) {
        return NextResponse.json(
          { error: 'Contactlijst niet gevonden' },
          { status: 404 }
        );
      }
    }

    const campaign = await prisma.emailCampaign.create({
      data: {
        name,
        subject,
        bodyHtml: bodyHtml ?? '',
        contactListId: contactListId ?? null,
        replyTo: replyTo ?? null,
        senderName: senderName ?? null,
        scheduledDate: scheduledDate ? new Date(scheduledDate) : null,
        userId: session.user.id,
      },
      include: {
        contactList: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(campaign, { status: 201 });
  } catch (error) {
    console.error('[EMAIL_CAMPAIGNS_POST]', error);
    return NextResponse.json(
      { error: 'Fout bij aanmaken campagne' },
      { status: 500 }
    );
  }
}
