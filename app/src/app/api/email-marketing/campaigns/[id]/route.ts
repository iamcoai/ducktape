import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, EmailCampaignUpdateSchema } from '@/lib/validate';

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
      include: {
        contactList: {
          select: { id: true, name: true, _count: { select: { contacts: true } } },
        },
        traces: {
          select: { id: true, status: true, sentAt: true, openedAt: true, clickedAt: true },
        },
      },
    });

    if (!campaign) {
      return NextResponse.json({ error: 'Campagne niet gevonden' }, { status: 404 });
    }

    return NextResponse.json(campaign);
  } catch (error) {
    console.error('[EMAIL_CAMPAIGN_GET]', error);
    return NextResponse.json(
      { error: 'Fout bij ophalen campagne' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const existing = await prisma.emailCampaign.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Campagne niet gevonden' }, { status: 404 });
    }

    // Only drafts can be edited
    if (existing.status !== 'draft' && existing.status !== 'cancelled') {
      return NextResponse.json(
        { error: 'Alleen concept-campagnes kunnen worden bewerkt' },
        { status: 400 }
      );
    }

    const parsed = parseBody(EmailCampaignUpdateSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const { name, subject, bodyHtml, contactListId, replyTo, senderName, scheduledDate, status } = parsed.data;

    // Validate contact list if changing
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

    const campaign = await prisma.emailCampaign.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(subject !== undefined && { subject }),
        ...(bodyHtml !== undefined && { bodyHtml }),
        ...(contactListId !== undefined && { contactListId }),
        ...(replyTo !== undefined && { replyTo: replyTo || null }),
        ...(senderName !== undefined && { senderName: senderName || null }),
        ...(scheduledDate !== undefined && { scheduledDate: scheduledDate ? new Date(scheduledDate) : null }),
        ...(status !== undefined && { status }),
      },
      include: {
        contactList: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(campaign);
  } catch (error) {
    console.error('[EMAIL_CAMPAIGN_PATCH]', error);
    return NextResponse.json(
      { error: 'Fout bij bijwerken campagne' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const existing = await prisma.emailCampaign.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Campagne niet gevonden' }, { status: 404 });
    }

    await prisma.emailCampaign.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[EMAIL_CAMPAIGN_DELETE]', error);
    return NextResponse.json(
      { error: 'Fout bij verwijderen campagne' },
      { status: 500 }
    );
  }
}
