import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseBody, CrmLeadConvertSchema } from '@/lib/validate';
import {
  deriveCrmWonStatus,
  findDuplicateLeads,
  maybeResolveCrmContact,
  normalizeCrmEmail,
} from '@/lib/crm';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const parsed = parseBody(CrmLeadConvertSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const lead = await prisma.crmLead.findUnique({
      where: { id },
    });
    if (!lead) {
      return NextResponse.json({ error: 'Lead niet gevonden' }, { status: 404 });
    }
    if (lead.wonStatus === 'won') {
      return NextResponse.json({ error: 'Gewonnen leads kunnen niet opnieuw geconverteerd worden' }, { status: 400 });
    }

    const data = parsed.data;
    const requestedAction = data.partnerAction ?? 'none';
    let contactId = lead.contactId;

    if (requestedAction !== 'none') {
      contactId = await maybeResolveCrmContact({
        userId: session.user.id,
        contactName: data.contactName ?? lead.contactName,
        partnerName: data.partnerName ?? lead.partnerName,
        email: data.email ?? lead.email,
        phone: data.phone ?? lead.phone,
      });
    }

    const duplicates = await findDuplicateLeads({
      leadId: lead.id,
      contactId,
      email: data.email ?? lead.email,
      partnerName: data.partnerName ?? lead.partnerName,
      includeLost: true,
    });

    const converted = await prisma.crmLead.update({
      where: { id },
      data: {
        type: 'opportunity',
        contactId: contactId ?? lead.contactId,
        contactName: data.contactName ?? lead.contactName,
        partnerName: data.partnerName ?? lead.partnerName,
        email: data.email ?? lead.email,
        emailNormalized: normalizeCrmEmail(data.email ?? lead.email),
        phone: data.phone ?? lead.phone,
        userId: data.assigneeUserId ?? lead.userId,
        teamId: data.teamId ?? lead.teamId,
        dateOpen: lead.dateOpen ?? new Date(),
        dateConversion: lead.dateConversion ?? new Date(),
        dateLastActivity: new Date(),
        dateLastStageUpdate: new Date(),
        active: true,
        wonStatus: deriveCrmWonStatus({
          active: true,
          probability: lead.probability,
          isWonStage: lead.wonStatus === 'won',
        }),
      },
      include: {
        stage: true,
        lostReason: true,
        activities: { orderBy: { dueDate: 'asc' } },
        _count: { select: { activities: true } },
      },
    });

    return NextResponse.json({
      ...converted,
      duplicates,
      conversionAction:
        duplicates.length >= 2 ? 'merge' : 'convert',
      partnerAction:
        requestedAction === 'none'
          ? contactId ? 'exist' : 'create'
          : requestedAction,
    });
  } catch (error) {
    console.error('[CRM_CONVERT_POST]', error);
    return NextResponse.json({ error: 'Fout bij converteren lead' }, { status: 500 });
  }
}
