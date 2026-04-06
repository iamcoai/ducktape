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
    const order = await prisma.webOrder.findUnique({
      where: { id },
      include: {
        cart: {
          include: {
            items: {
              include: {
                product: {
                  select: { id: true, name: true, slug: true, price: true, images: true },
                },
              },
            },
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Bestelling niet gevonden' }, { status: 404 });
    }

    return NextResponse.json(order);
  } catch (error) {
    console.error('[website/orders/[id]] GET error:', error);
    return NextResponse.json({ error: 'Fout bij ophalen bestelling' }, { status: 500 });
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
    const { status, notes } = body;

    const existing = await prisma.webOrder.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Bestelling niet gevonden' }, { status: 404 });
    }

    // Validate status transition
    const validStatuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
    if (status && !validStatuses.includes(status)) {
      return NextResponse.json({ error: 'Ongeldige status' }, { status: 400 });
    }

    const data: Record<string, unknown> = {};
    if (status !== undefined) data.status = status;
    if (notes !== undefined) data.notes = notes;

    const updated = await prisma.webOrder.update({ where: { id }, data });
    return NextResponse.json(updated);
  } catch (error) {
    console.error('[website/orders/[id]] PATCH error:', error);
    return NextResponse.json({ error: 'Fout bij bijwerken bestelling' }, { status: 500 });
  }
}
