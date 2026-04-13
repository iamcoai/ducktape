import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseBody, CrmLeadLostSchema } from '@/lib/validate';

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
    const parsed = parseBody(CrmLeadLostSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const lead = await prisma.crmLead.findUnique({ where: { id } });
    if (!lead) {
      return NextResponse.json({ error: 'Lead niet gevonden' }, { status: 404 });
    }

    const feedback = parsed.data.feedback?.trim();
    const mergedDescription = feedback
      ? [lead.description?.trim(), `Verliesnotitie:\n${feedback}`].filter(Boolean).join('\n\n---\n\n')
      : lead.description;

    const updated = await prisma.crmLead.update({
      where: { id },
      data: {
        probability: 0,
        automatedProbability: 0,
        active: false,
        dateClosed: new Date(),
        dateLastActivity: new Date(),
        lostReasonId: parsed.data.lostReasonId ?? null,
        description: mergedDescription || null,
        wonStatus: 'lost',
      },
      include: {
        stage: true,
        lostReason: true,
        activities: { orderBy: { dueDate: 'asc' } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('[CRM_LOST_POST]', error);
    return NextResponse.json({ error: 'Fout bij markeren als verloren' }, { status: 500 });
  }
}
