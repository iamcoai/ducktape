/**
 * GET /api/projects/[id]/sales — list sale orders linked to a project
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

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
    const orders = await prisma.saleOrder.findMany({
      where: { projectId: id },
      orderBy: [{ dateOrder: 'desc' }],
      include: {
        contact: { select: { id: true, name: true, email: true } },
        lines: {
          select: {
            id: true,
            productName: true,
            quantity: true,
            unitPrice: true,
            subtotal: true,
          },
        },
      },
    });
    const totals = orders.reduce(
      (acc, o) => {
        acc.total += o.amountTotal;
        if (o.status === 'confirmed' || o.status === 'done') acc.confirmed += o.amountTotal;
        return acc;
      },
      { total: 0, confirmed: 0 }
    );
    return NextResponse.json({ orders, totals });
  } catch (err) {
    console.error('[projects/sales GET]', err);
    return NextResponse.json(
      { error: 'Failed to load project sale orders' },
      { status: 500 }
    );
  }
}
