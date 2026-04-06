import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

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
    const order = await prisma.manufacturingOrder.findUnique({
      where: { id },
      include: {
        bom: {
          include: { lines: { orderBy: { createdAt: 'asc' } } },
        },
      },
    });

    if (!order) return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });

    return NextResponse.json(order);
  } catch (error) {
    console.error('[manufacturing/orders/[id]] GET error:', error);
    return NextResponse.json({ error: 'Ophalen mislukt' }, { status: 500 });
  }
}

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
    const body = await req.json();
    const { productName, quantity, status, priority, plannedStart, plannedEnd, notes, bomId } = body;

    const order = await prisma.manufacturingOrder.update({
      where: { id },
      data: {
        ...(productName !== undefined && { productName }),
        ...(quantity !== undefined && { quantity }),
        ...(status !== undefined && { status }),
        ...(priority !== undefined && { priority }),
        ...(plannedStart !== undefined && { plannedStart: plannedStart ? new Date(plannedStart) : null }),
        ...(plannedEnd !== undefined && { plannedEnd: plannedEnd ? new Date(plannedEnd) : null }),
        ...(notes !== undefined && { notes }),
        ...(bomId !== undefined && { bomId }),
      },
      include: {
        bom: { select: { id: true, name: true, productName: true } },
      },
    });

    return NextResponse.json(order);
  } catch (error) {
    console.error('[manufacturing/orders/[id]] PATCH error:', error);
    return NextResponse.json({ error: 'Bijwerken mislukt' }, { status: 500 });
  }
}
