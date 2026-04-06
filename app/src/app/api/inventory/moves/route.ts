import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

/* ------------------------------------------------------------------ */
/*  Helper: generate move reference (WH/IN/00001, WH/OUT/00001, etc) */
/* ------------------------------------------------------------------ */
async function generateReference(type: string): Promise<string> {
  const prefixMap: Record<string, string> = {
    in: 'WH/IN',
    out: 'WH/OUT',
    transfer: 'WH/INT',
  };
  const prefix = prefixMap[type] || 'WH/MISC';

  const count = await prisma.stockMove.count({
    where: { type },
  });

  return `${prefix}/${String(count + 1).padStart(5, '0')}`;
}

/* ------------------------------------------------------------------ */
/*  GET  /api/inventory/moves — list all stock moves                  */
/* ------------------------------------------------------------------ */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const type = searchParams.get('type');
    const status = searchParams.get('status');
    const productId = searchParams.get('productId');

    const where: Record<string, unknown> = {};
    if (type) where.type = type;
    if (status) where.status = status;
    if (productId) where.productId = productId;

    const moves = await prisma.stockMove.findMany({
      where,
      include: {
        product: { select: { id: true, name: true, sku: true, unit: true } },
        fromLocation: { select: { id: true, name: true, type: true } },
        toLocation: { select: { id: true, name: true, type: true } },
      },
      orderBy: { date: 'desc' },
    });

    return NextResponse.json(moves);
  } catch (error) {
    console.error('GET /api/inventory/moves error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/* ------------------------------------------------------------------ */
/*  POST  /api/inventory/moves — create stock move (draft)            */
/* ------------------------------------------------------------------ */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { productId, type, quantity, fromLocationId, toLocationId, notes } = body;

    if (!productId) {
      return NextResponse.json({ error: 'Product is verplicht' }, { status: 400 });
    }
    if (!type || !['in', 'out', 'transfer'].includes(type)) {
      return NextResponse.json({ error: 'Type moet "in", "out", of "transfer" zijn' }, { status: 400 });
    }
    if (!quantity || parseInt(quantity, 10) <= 0) {
      return NextResponse.json({ error: 'Aantal moet groter dan 0 zijn' }, { status: 400 });
    }

    const product = await prisma.inventoryProduct.findUnique({ where: { id: productId } });
    if (!product) {
      return NextResponse.json({ error: 'Product niet gevonden' }, { status: 404 });
    }

    const reference = await generateReference(type);

    const move = await prisma.stockMove.create({
      data: {
        productId,
        type,
        quantity: parseInt(quantity, 10),
        fromLocationId: fromLocationId || null,
        toLocationId: toLocationId || null,
        reference,
        notes: notes?.trim() || null,
        status: 'draft',
        userId: session.user.id,
      },
      include: {
        product: { select: { id: true, name: true, sku: true, unit: true } },
        fromLocation: { select: { id: true, name: true, type: true } },
        toLocation: { select: { id: true, name: true, type: true } },
      },
    });

    return NextResponse.json(move, { status: 201 });
  } catch (error) {
    console.error('POST /api/inventory/moves error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
