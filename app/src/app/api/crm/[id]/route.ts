import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, CrmLeadUpdateSchema } from '@/lib/validate';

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
        activities: {
          orderBy: { dueDate: 'asc' },
        },
      },
    });

    if (!lead) {
      return NextResponse.json({ error: 'Lead niet gevonden' }, { status: 404 });
    }

    return NextResponse.json(lead);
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
      'wonStatus', 'lostReasonId', 'active',
    ] as const;

    for (const field of fields) {
      if (field in data && data[field as keyof typeof data] !== undefined) {
        updateData[field] = data[field as keyof typeof data];
      }
    }

    if (data.dateDeadline !== undefined) {
      updateData.dateDeadline = data.dateDeadline ? new Date(data.dateDeadline) : null;
    }

    // Handle stage change: if new stage isWon, set probability to 100 and dateClosed
    if (data.stageId && data.stageId !== existing.stageId) {
      const newStage = await prisma.crmStage.findUnique({ where: { id: data.stageId } });
      if (!newStage) {
        return NextResponse.json({ error: 'Fase niet gevonden' }, { status: 404 });
      }
      if (newStage.isWon) {
        updateData.probability = 100;
        updateData.wonStatus = 'won';
        updateData.dateClosed = new Date();
      }
      updateData.dateLastActivity = new Date();
    }

    // Handle won/lost status changes
    if (data.wonStatus === 'won') {
      updateData.probability = 100;
      updateData.dateClosed = existing.dateClosed ?? new Date();
    } else if (data.wonStatus === 'lost') {
      updateData.probability = 0;
      updateData.dateClosed = existing.dateClosed ?? new Date();
    } else if (data.wonStatus === 'pending') {
      updateData.dateClosed = null;
    }

    const updated = await prisma.crmLead.update({
      where: { id },
      data: updateData,
      include: { stage: true, lostReason: true },
    });

    return NextResponse.json(updated);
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

    // Soft delete — set active to false (Odoo pattern)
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
