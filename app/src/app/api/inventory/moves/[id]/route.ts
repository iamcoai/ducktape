import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

/* ------------------------------------------------------------------ */
/*  GET  /api/inventory/moves/[id]                                    */
/* ------------------------------------------------------------------ */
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

    const move = await prisma.stockMove.findUnique({
      where: { id },
      include: {
        product: true,
        fromLocation: true,
        toLocation: true,
      },
    });

    if (!move) {
      return NextResponse.json({ error: 'Beweging niet gevonden' }, { status: 404 });
    }

    return NextResponse.json(move);
  } catch (error) {
    console.error('GET /api/inventory/moves/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/* ------------------------------------------------------------------ */
/*  PATCH  /api/inventory/moves/[id] — update draft move              */
/* ------------------------------------------------------------------ */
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

    const existing = await prisma.stockMove.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Beweging niet gevonden' }, { status: 404 });
    }

    // Allow cancellation from draft or confirmed (not done)
    // Odoo pattern: state-based field locking
    if (body.status === 'cancelled') {
      if (existing.status === 'done') {
        return NextResponse.json({ error: 'Verwerkte bewegingen kunnen niet geannuleerd worden' }, { status: 400 });
      }
      const cancelled = await prisma.stockMove.update({
        where: { id },
        data: { status: 'cancelled' },
        include: {
          product: { select: { id: true, name: true, sku: true, unit: true } },
          fromLocation: { select: { id: true, name: true, type: true } },
          toLocation: { select: { id: true, name: true, type: true } },
        },
      });
      return NextResponse.json(cancelled);
    }

    // Only draft moves can be edited
    if (existing.status !== 'draft') {
      return NextResponse.json({ error: 'Alleen concept bewegingen kunnen worden bewerkt' }, { status: 400 });
    }

    const data: Record<string, unknown> = {};
    if (body.quantity !== undefined) data.quantity = parseInt(body.quantity, 10);
    if (body.fromLocationId !== undefined) data.fromLocationId = body.fromLocationId || null;
    if (body.toLocationId !== undefined) data.toLocationId = body.toLocationId || null;
    if (body.notes !== undefined) data.notes = body.notes?.trim() || null;

    const move = await prisma.stockMove.update({
      where: { id },
      data,
      include: {
        product: { select: { id: true, name: true, sku: true, unit: true } },
        fromLocation: { select: { id: true, name: true, type: true } },
        toLocation: { select: { id: true, name: true, type: true } },
      },
    });

    return NextResponse.json(move);
  } catch (error) {
    console.error('PATCH /api/inventory/moves/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
