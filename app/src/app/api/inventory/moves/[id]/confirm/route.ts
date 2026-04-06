import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

/* ------------------------------------------------------------------ */
/*  POST  /api/inventory/moves/[id]/confirm — confirm move + update   */
/*  stock quantity (Odoo: button_validate → action_done)              */
/* ------------------------------------------------------------------ */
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

    const move = await prisma.stockMove.findUnique({
      where: { id },
      include: { product: true },
    });

    if (!move) {
      return NextResponse.json({ error: 'Beweging niet gevonden' }, { status: 404 });
    }

    if (move.status === 'done') {
      return NextResponse.json({ error: 'Beweging is al bevestigd' }, { status: 400 });
    }

    if (move.status === 'cancelled') {
      return NextResponse.json({ error: 'Geannuleerde bewegingen kunnen niet bevestigd worden' }, { status: 400 });
    }

    // Calculate new quantity based on move type
    // Odoo: stock.move._action_done → stock.quant._update_available_quantity
    let quantityDelta = 0;
    if (move.type === 'in') {
      quantityDelta = move.quantity; // Incoming: add stock
    } else if (move.type === 'out') {
      quantityDelta = -move.quantity; // Outgoing: remove stock
      // Check sufficient stock
      if (move.product.quantity < move.quantity) {
        return NextResponse.json(
          { error: `Onvoldoende voorraad. Beschikbaar: ${move.product.quantity} ${move.product.unit}` },
          { status: 400 }
        );
      }
    }
    // transfer: no net change (moves between internal locations)

    // Update move status and product quantity in a transaction
    const [updatedMove] = await prisma.$transaction([
      prisma.stockMove.update({
        where: { id },
        data: { status: 'done' },
        include: {
          product: { select: { id: true, name: true, sku: true, unit: true, quantity: true } },
          fromLocation: { select: { id: true, name: true, type: true } },
          toLocation: { select: { id: true, name: true, type: true } },
        },
      }),
      ...(quantityDelta !== 0
        ? [
            prisma.inventoryProduct.update({
              where: { id: move.productId },
              data: { quantity: { increment: quantityDelta } },
            }),
          ]
        : []),
    ]);

    return NextResponse.json(updatedMove);
  } catch (error) {
    console.error('POST /api/inventory/moves/[id]/confirm error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
