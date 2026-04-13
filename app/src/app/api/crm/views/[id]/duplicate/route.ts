import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

/**
 * POST /api/crm/views/[id]/duplicate
 *
 * Clone an existing CrmSavedView for the same user. The clone:
 *  - keeps type, groupBy, visibleAttributeIds, filters, sort
 *  - gets a new name with " (kopie)" suffix
 *  - is never the default (avoids stealing the default flag)
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const source = await prisma.crmSavedView.findUnique({ where: { id } });
  if (!source || source.userId !== session.user.id) {
    return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });
  }

  const clone = await prisma.crmSavedView.create({
    data: {
      userId: session.user.id,
      objectType: source.objectType,
      name: `${source.name} (kopie)`,
      type: source.type,
      groupBy: source.groupBy,
      isDefault: false,
      visibleAttributeIds: source.visibleAttributeIds,
      filters: source.filters,
      sort: source.sort,
    },
  });

  return NextResponse.json(clone, { status: 201 });
}
