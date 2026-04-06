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
    const order = await prisma.posOrder.findUnique({
      where: { id },
      include: {
        lines: { orderBy: { createdAt: 'asc' } },
        session: { select: { id: true, name: true, status: true } },
      },
    });

    if (!order) return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });

    return NextResponse.json(order);
  } catch (error) {
    console.error('[pos/orders/[id]] GET error:', error);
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
    const { customerName, status, lines } = body;

    // Update order fields
    const updateData: Record<string, unknown> = {};
    if (customerName !== undefined) updateData.customerName = customerName;
    if (status !== undefined) updateData.status = status;

    // Recalculate total if lines changed
    if (lines !== undefined) {
      await prisma.posOrderLine.deleteMany({ where: { orderId: id } });

      const orderLines = lines.map((l: { productName: string; quantity?: number; unitPrice?: number; discount?: number }) => {
        const qty = l.quantity || 1;
        const price = l.unitPrice || 0;
        const disc = l.discount || 0;
        const subtotal = qty * price * (1 - disc / 100);
        return {
          orderId: id,
          productName: l.productName,
          quantity: qty,
          unitPrice: price,
          discount: disc,
          subtotal: Math.round(subtotal * 100) / 100,
        };
      });

      if (orderLines.length > 0) {
        await prisma.posOrderLine.createMany({ data: orderLines });
      }

      const amountTotal = orderLines.reduce((sum: number, l: { subtotal: number }) => sum + l.subtotal, 0);
      updateData.amountTotal = Math.round(amountTotal * 100) / 100;
    }

    const order = await prisma.posOrder.update({
      where: { id },
      data: updateData,
      include: { lines: true },
    });

    return NextResponse.json(order);
  } catch (error) {
    console.error('[pos/orders/[id]] PATCH error:', error);
    return NextResponse.json({ error: 'Bijwerken mislukt' }, { status: 500 });
  }
}
