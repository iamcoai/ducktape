import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const order = await prisma.manufacturingOrder.findUnique({ where: { id } });

    if (!order) return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });

    if (order.status !== 'draft' && order.status !== 'confirmed') {
      return NextResponse.json(
        { error: 'Order kan alleen gestart worden vanuit concept of bevestigd' },
        { status: 400 }
      );
    }

    const updated = await prisma.manufacturingOrder.update({
      where: { id },
      data: {
        status: 'in_progress',
        actualStart: new Date(),
      },
      include: {
        bom: { select: { id: true, name: true, productName: true } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('[manufacturing/orders/[id]/start] POST error:', error);
    return NextResponse.json({ error: 'Starten mislukt' }, { status: 500 });
  }
}
