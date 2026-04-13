import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseBody, CrmActivityUpdateSchema } from '@/lib/validate';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ activityId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { activityId } = await params;
    const parsed = parseBody(CrmActivityUpdateSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const existing = await prisma.crmActivity.findUnique({ where: { id: activityId } });
    if (!existing) {
      return NextResponse.json({ error: 'Activiteit niet gevonden' }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const activity = await tx.crmActivity.update({
        where: { id: activityId },
        data: {
          ...(parsed.data.type !== undefined ? { type: parsed.data.type } : {}),
          ...(parsed.data.summary !== undefined ? { summary: parsed.data.summary } : {}),
          ...(parsed.data.note !== undefined ? { note: parsed.data.note ?? null } : {}),
          ...(parsed.data.userId !== undefined ? { userId: parsed.data.userId ?? existing.userId } : {}),
          ...(parsed.data.dueDate !== undefined ? { dueDate: new Date(parsed.data.dueDate) } : {}),
          ...(parsed.data.done !== undefined
            ? { done: parsed.data.done, doneAt: parsed.data.done ? new Date() : null }
            : {}),
        },
      });

      await tx.crmLead.update({
        where: { id: existing.leadId },
        data: { dateLastActivity: new Date(), active: true },
      });

      return activity;
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('[CRM_ACTIVITY_PATCH]', error);
    return NextResponse.json({ error: 'Fout bij updaten activiteit' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ activityId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { activityId } = await params;
    const existing = await prisma.crmActivity.findUnique({ where: { id: activityId } });
    if (!existing) {
      return NextResponse.json({ error: 'Activiteit niet gevonden' }, { status: 404 });
    }

    await prisma.crmActivity.delete({ where: { id: activityId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[CRM_ACTIVITY_DELETE]', error);
    return NextResponse.json({ error: 'Fout bij verwijderen activiteit' }, { status: 500 });
  }
}
