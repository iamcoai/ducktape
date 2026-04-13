import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  assignCrmLeadByTeam,
  enrichCrmLeadProbability,
  pickBestCrmAssignee,
} from '@/lib/crm';
import { parseBody, CrmLeadAssignSchema } from '@/lib/validate';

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
    const parsed = parseBody(CrmLeadAssignSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const lead = await prisma.crmLead.findUnique({
      where: { id },
      include: { stage: true },
    });
    if (!lead) {
      return NextResponse.json({ error: 'Lead niet gevonden' }, { status: 404 });
    }

    if (parsed.data.auto) {
      const autoAssigned = await assignCrmLeadByTeam(lead.id);
      if (autoAssigned) {
        return NextResponse.json({
          ...autoAssigned,
          owner: autoAssigned.user,
        });
      }
    }

    const targetUser = parsed.data.auto
      ? await pickBestCrmAssignee()
      : await prisma.user.findUnique({
          where: { id: parsed.data.userId ?? '' },
          select: { id: true, name: true, email: true, role: true },
        });

    if (!targetUser) {
      return NextResponse.json({ error: 'Gebruiker niet gevonden' }, { status: 404 });
    }

    const updated = await enrichCrmLeadProbability({
      leadId: lead.id,
      stageId: lead.stageId,
      userId: targetUser.id,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('[CRM_ASSIGN_POST]', error);
    return NextResponse.json({ error: 'Fout bij toewijzen lead' }, { status: 500 });
  }
}
