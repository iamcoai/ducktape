import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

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
    const order = await prisma.posOrder.findUnique({ where: { id } });

    if (!order) return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });

    if (order.status === 'paid') {
      return NextResponse.json({ error: 'Order is al betaald' }, { status: 400 });
    }

    if (order.status === 'cancelled') {
      return NextResponse.json({ error: 'Geannuleerde order kan niet betaald worden' }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const { paymentMethod, amountPaid } = body;

    const updated = await prisma.posOrder.update({
      where: { id },
      data: {
        status: 'paid',
        paymentMethod: paymentMethod || 'cash',
        amountPaid: amountPaid ?? order.amountTotal,
      },
      include: {
        lines: true,
        session: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('[pos/orders/[id]/pay] POST error:', error);
    return NextResponse.json({ error: 'Betaling mislukt' }, { status: 500 });
  }
}
