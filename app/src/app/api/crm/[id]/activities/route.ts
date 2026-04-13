import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseBody, CrmActivityCreateSchema } from '@/lib/validate';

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
    const activities = await prisma.crmActivity.findMany({
      where: { leadId: id },
      orderBy: [{ done: 'asc' }, { dueDate: 'asc' }],
    });
    return NextResponse.json(activities);
  } catch (error) {
    console.error('[CRM_ACTIVITIES_GET]', error);
    return NextResponse.json({ error: 'Fout bij ophalen activiteiten' }, { status: 500 });
  }
}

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
    const parsed = parseBody(CrmActivityCreateSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const lead = await prisma.crmLead.findUnique({ where: { id } });
    if (!lead) {
      return NextResponse.json({ error: 'Lead niet gevonden' }, { status: 404 });
    }

    const activity = await prisma.$transaction(async (tx) => {
      const created = await tx.crmActivity.create({
        data: {
          leadId: id,
          userId: parsed.data.userId ?? lead.userId,
          type: parsed.data.type ?? 'todo',
          summary: parsed.data.summary,
          note: parsed.data.note ?? null,
          dueDate: new Date(parsed.data.dueDate),
        },
      });

      await tx.crmLead.update({
        where: { id },
        data: { dateLastActivity: new Date(), active: true },
      });

      return created;
    });

    return NextResponse.json(activity, { status: 201 });
  } catch (error) {
    console.error('[CRM_ACTIVITIES_POST]', error);
    return NextResponse.json({ error: 'Fout bij aanmaken activiteit' }, { status: 500 });
  }
}
