import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { z } from 'zod';
import { parseBody } from '@/lib/validate';

/**
 * User-scoped saved views for the CRM spreadsheet. Each view pins the
 * visible column order, sort, and filters for one objectType. One view
 * per (user, objectType) may be marked as the default.
 */

const ViewCreateSchema = z.object({
  objectType: z.enum(['company', 'person', 'deal']),
  name: z.string().trim().min(1).max(60),
  type: z.enum(['table', 'kanban']).optional(),
  groupBy: z.string().optional().nullable(),
  visibleAttributeIds: z.array(z.string()).min(1),
  filters: z.unknown().optional().nullable(),
  sort: z
    .array(z.object({ attrId: z.string(), dir: z.enum(['asc', 'desc']) }))
    .optional()
    .nullable(),
  isDefault: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const objectType = req.nextUrl.searchParams.get('object') ?? undefined;

  const views = await prisma.crmSavedView.findMany({
    where: {
      userId: session.user.id,
      ...(objectType ? { objectType } : {}),
    },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  });

  return NextResponse.json({ views });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const parsed = parseBody(ViewCreateSchema, await req.json());
  if (!parsed.success) return parsed.response;
  const data = parsed.data;

  // If marking as default, clear the flag from other views of the same object
  if (data.isDefault) {
    await prisma.crmSavedView.updateMany({
      where: {
        userId: session.user.id,
        objectType: data.objectType,
        isDefault: true,
      },
      data: { isDefault: false },
    });
  }

  const view = await prisma.crmSavedView.create({
    data: {
      userId: session.user.id,
      objectType: data.objectType,
      name: data.name,
      type: data.type ?? 'table',
      groupBy: data.groupBy ?? null,
      isDefault: data.isDefault ?? false,
      visibleAttributeIds: JSON.stringify(data.visibleAttributeIds),
      filters: data.filters ? JSON.stringify(data.filters) : null,
      sort: data.sort ? JSON.stringify(data.sort) : null,
    },
  });

  return NextResponse.json(view, { status: 201 });
}
