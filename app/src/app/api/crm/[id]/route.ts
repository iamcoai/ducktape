import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, CrmLeadUpdateSchema } from '@/lib/validate';
import {
  deriveCrmWonStatus,
  enrichCrmLeadProbability,
  findDuplicateLeads,
  maybeResolveCrmContact,
  normalizeCrmEmail,
} from '@/lib/crm';

/**
 * GET /api/crm/[id] — Get lead detail
 */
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

    const lead = await prisma.crmLead.findUnique({
      where: { id },
      include: {
        stage: true,
        lostReason: true,
        projects: {
          select: { id: true, name: true, prefix: true, status: true },
          orderBy: { createdAt: 'desc' },
        },
        activities: {
          orderBy: { dueDate: 'asc' },
        },
        _count: { select: { activities: true } },
      },
    });

    if (!lead) {
      return NextResponse.json({ error: 'Lead niet gevonden' }, { status: 404 });
    }

    const duplicates = await findDuplicateLeads({
      leadId: lead.id,
      contactId: lead.contactId,
      email: lead.email,
      partnerName: lead.partnerName,
    });
    const owner = await prisma.user.findUnique({
      where: { id: lead.userId },
      select: { id: true, name: true, email: true, role: true },
    });

    return NextResponse.json({
      ...lead,
      duplicates,
      owner,
    });
  } catch (error) {
    console.error('[CRM_ID_GET]', error);
    return NextResponse.json({ error: 'Fout bij ophalen lead' }, { status: 500 });
  }
}

/**
 * PATCH /api/crm/[id] — Update a lead
 */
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
    const parsed = parseBody(CrmLeadUpdateSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const data = parsed.data;

    // Check lead exists
    const existing = await prisma.crmLead.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Lead niet gevonden' }, { status: 404 });
    }

    // Build update data
    const updateData: Record<string, unknown> = {};

    // Copy scalar fields
    const fields = [
      'name', 'type', 'stageId', 'priority', 'tags',
      'expectedRevenue', 'probability', 'recurringRevenue', 'recurringPlanMonths',
      'contactName', 'partnerName', 'email', 'phone', 'mobile', 'website', 'function',
      'street', 'street2', 'city', 'zip', 'state', 'country',
      'source', 'medium', 'campaign', 'description', 'referred',
      'lostReasonId', 'active',
    ] as const;

    for (const field of fields) {
      if (field in data && data[field as keyof typeof data] !== undefined) {
        updateData[field] = data[field as keyof typeof data];
      }
    }

    if (data.dateDeadline !== undefined) {
      updateData.dateDeadline = data.dateDeadline ? new Date(data.dateDeadline) : null;
    }

    // Explicit Many2one link wins. Odoo pattern: when the user picks a
    // partner via the selector, we store that partnerId directly and also
    // backfill the denormalized contactName/partnerName/email/phone from
    // that partner so list views stay readable.
    if (data.contactId !== undefined) {
      if (data.contactId) {
        const partner = await prisma.contact.findUnique({
          where: { id: data.contactId },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            mobile: true,
            isCompany: true,
            parent: { select: { id: true, name: true } },
          },
        });
        if (!partner) {
          return NextResponse.json({ error: 'Contact niet gevonden' }, { status: 404 });
        }
        updateData.contactId = partner.id;
        // Only backfill fields the caller did not explicitly override.
        if (data.contactName === undefined) {
          updateData.contactName = partner.isCompany
            ? partner.parent?.name ?? null
            : partner.name;
        }
        if (data.partnerName === undefined) {
          updateData.partnerName = partner.isCompany
            ? partner.name
            : partner.parent?.name ?? null;
        }
        if (data.email === undefined && partner.email) updateData.email = partner.email;
        if (data.phone === undefined && partner.phone) updateData.phone = partner.phone;
        if (data.mobile === undefined && partner.mobile) updateData.mobile = partner.mobile;
      } else {
        // Unlink
        updateData.contactId = null;
      }
    } else if (
      data.contactName !== undefined ||
      data.partnerName !== undefined ||
      data.email !== undefined ||
      data.phone !== undefined
    ) {
      // Fallback: auto-resolve from text fields (legacy Odoo "partner_name" path).
      const contactId = await maybeResolveCrmContact({
        userId: existing.userId,
        contactName: (data.contactName ?? existing.contactName) as string | null | undefined,
        partnerName: (data.partnerName ?? existing.partnerName) as string | null | undefined,
        email: (data.email ?? existing.email) as string | null | undefined,
        phone: (data.phone ?? existing.phone) as string | null | undefined,
      });
      if (contactId) updateData.contactId = contactId;
    }

    if (data.email !== undefined) {
      updateData.emailNormalized = normalizeCrmEmail(data.email);
    }

    // Handle stage change: if new stage isWon, set probability to 100 and dateClosed
    if (data.stageId && data.stageId !== existing.stageId) {
      const newStage = await prisma.crmStage.findUnique({ where: { id: data.stageId } });
      if (!newStage) {
        return NextResponse.json({ error: 'Fase niet gevonden' }, { status: 404 });
      }
      if (newStage.isWon) {
        updateData.probability = 100;
        updateData.automatedProbability = 100;
        updateData.dateClosed = new Date();
        updateData.active = true;
      }
      updateData.dateLastActivity = new Date();
      updateData.dateLastStageUpdate = new Date();
    }

    // Handle won/lost status changes
    if (data.wonStatus === 'won') {
      const wonStage = await prisma.crmStage.findFirst({
        where: { isWon: true },
        orderBy: { sequence: 'asc' },
      });
      updateData.probability = 100;
      updateData.automatedProbability = 100;
      updateData.dateClosed = existing.dateClosed ?? new Date();
      updateData.active = true;
      if (wonStage) updateData.stageId = wonStage.id;
    } else if (data.wonStatus === 'lost') {
      updateData.probability = 0;
      updateData.automatedProbability = 0;
      updateData.dateClosed = existing.dateClosed ?? new Date();
      updateData.active = false;
    } else if (data.wonStatus === 'pending') {
      updateData.dateClosed = null;
      if (data.active === undefined) updateData.active = true;
    }

    const finalStageId = (updateData.stageId as string | undefined) ?? existing.stageId;
    const finalStage = await prisma.crmStage.findUnique({ where: { id: finalStageId } });
    if (finalStage) {
      const finalProbability =
        (updateData.probability as number | undefined) ?? existing.probability;
      const finalActive =
        (updateData.active as boolean | undefined) ?? existing.active;
      updateData.wonStatus = deriveCrmWonStatus({
        active: finalActive,
        probability: finalProbability,
        isWonStage: finalStage.isWon,
      });
    }

    await prisma.crmLead.update({
      where: { id },
      data: updateData,
    });

    const updated = await enrichCrmLeadProbability({
      leadId: id,
      stageId: (updateData.stageId as string | undefined) ?? existing.stageId,
      userId: (updateData.userId as string | undefined) ?? existing.userId,
    });
    const owner = await prisma.user.findUnique({
      where: { id: updated.userId },
      select: { id: true, name: true, email: true, role: true },
    });

    return NextResponse.json({
      ...updated,
      owner,
    });
  } catch (error) {
    console.error('[CRM_ID_PATCH]', error);
    return NextResponse.json({ error: 'Fout bij updaten lead' }, { status: 500 });
  }
}

/**
 * DELETE /api/crm/[id] — Delete (archive) a lead
 */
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

    const existing = await prisma.crmLead.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Lead niet gevonden' }, { status: 404 });
    }

    // Soft delete by marking the record inactive.
    await prisma.crmLead.update({
      where: { id },
      data: { active: false },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[CRM_ID_DELETE]', error);
    return NextResponse.json({ error: 'Fout bij verwijderen lead' }, { status: 500 });
  }
}
