import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

async function getNextMONumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = 'MO';

  const seq = await prisma.manufacturingOrderSequence.upsert({
    where: { prefix_year: { prefix, year } },
    create: { prefix, year, nextNumber: 2 },
    update: { nextNumber: { increment: 1 } },
  });

  const num = seq.nextNumber - 1; // upsert returns after increment
  return `${prefix}-${year}-${String(num).padStart(4, '0')}`;
}

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');

    const orders = await prisma.manufacturingOrder.findMany({
      where: {
        userId: session.user.id,
        ...(status && { status }),
      },
      include: {
        bom: { select: { id: true, name: true, productName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(orders);
  } catch (error) {
    console.error('[manufacturing/orders] GET error:', error);
    return NextResponse.json({ error: 'Ophalen mislukt' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { bomId, productName, quantity, priority, plannedStart, plannedEnd, notes } = body;

    let product = productName;
    if (bomId && !product) {
      const bom = await prisma.billOfMaterials.findUnique({ where: { id: bomId } });
      if (bom) product = bom.productName;
    }

    if (!product) {
      return NextResponse.json({ error: 'Productnaam is verplicht' }, { status: 400 });
    }

    const number = await getNextMONumber();

    const order = await prisma.manufacturingOrder.create({
      data: {
        number,
        bomId: bomId || null,
        productName: product,
        quantity: quantity || 1,
        priority: priority || '0',
        plannedStart: plannedStart ? new Date(plannedStart) : null,
        plannedEnd: plannedEnd ? new Date(plannedEnd) : null,
        notes: notes || null,
        userId: session.user.id,
      },
      include: {
        bom: { select: { id: true, name: true, productName: true } },
      },
    });

    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    console.error('[manufacturing/orders] POST error:', error);
    return NextResponse.json({ error: 'Aanmaken mislukt' }, { status: 500 });
  }
}
