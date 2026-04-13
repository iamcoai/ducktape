import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { z } from 'zod';
import { parseBody } from '@/lib/validate';

const ViewUpdateSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  type: z.enum(['table', 'kanban']).optional(),
  groupBy: z.string().optional().nullable(),
  visibleAttributeIds: z.array(z.string()).min(1).optional(),
  filters: z.unknown().optional().nullable(),
  sort: z
    .array(z.object({ attrId: z.string(), dir: z.enum(['asc', 'desc']) }))
    .optional()
    .nullable(),
  isDefault: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const view = await prisma.crmSavedView.findUnique({ where: { id } });
  if (!view || view.userId !== session.user.id) {
    return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });
  }

  const parsed = parseBody(ViewUpdateSchema, await req.json());
  if (!parsed.success) return parsed.response;
  const data = parsed.data;

  if (data.isDefault) {
    await prisma.crmSavedView.updateMany({
      where: {
        userId: session.user.id,
        objectType: view.objectType,
        isDefault: true,
        NOT: { id },
      },
      data: { isDefault: false },
    });
  }

  const updated = await prisma.crmSavedView.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.type !== undefined ? { type: data.type } : {}),
      ...(data.groupBy !== undefined ? { groupBy: data.groupBy } : {}),
      ...(data.visibleAttributeIds !== undefined
        ? { visibleAttributeIds: JSON.stringify(data.visibleAttributeIds) }
        : {}),
      ...(data.filters !== undefined
        ? { filters: data.filters ? JSON.stringify(data.filters) : null }
        : {}),
      ...(data.sort !== undefined
        ? { sort: data.sort ? JSON.stringify(data.sort) : null }
        : {}),
      ...(data.isDefault !== undefined ? { isDefault: data.isDefault } : {}),
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const view = await prisma.crmSavedView.findUnique({ where: { id } });
  if (!view || view.userId !== session.user.id) {
    return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });
  }

  await prisma.crmSavedView.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
