import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

/* ------------------------------------------------------------------ */
/*  GET  /api/inventory/products/[id]                                 */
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

    const product = await prisma.inventoryProduct.findUnique({
      where: { id },
      include: {
        stockMoves: {
          orderBy: { date: 'desc' },
          take: 20,
        },
      },
    });

    if (!product) {
      return NextResponse.json({ error: 'Product niet gevonden' }, { status: 404 });
    }

    return NextResponse.json(product);
  } catch (error) {
    console.error('GET /api/inventory/products/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/* ------------------------------------------------------------------ */
/*  PATCH  /api/inventory/products/[id]                               */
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

    const existing = await prisma.inventoryProduct.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Product niet gevonden' }, { status: 404 });
    }

    // Check unique SKU if changed
    if (body.sku && body.sku !== existing.sku) {
      const skuExists = await prisma.inventoryProduct.findUnique({ where: { sku: body.sku } });
      if (skuExists) {
        return NextResponse.json({ error: 'SKU bestaat al' }, { status: 400 });
      }
    }

    const data: Record<string, unknown> = {};
    if (body.name !== undefined) data.name = body.name.trim();
    if (body.sku !== undefined) data.sku = body.sku?.trim() || null;
    if (body.description !== undefined) data.description = body.description?.trim() || null;
    if (body.category !== undefined) data.category = body.category?.trim() || 'Algemeen';
    if (body.unitPrice !== undefined) data.unitPrice = parseFloat(body.unitPrice);
    if (body.costPrice !== undefined) data.costPrice = parseFloat(body.costPrice);
    if (body.quantity !== undefined) data.quantity = parseInt(body.quantity, 10);
    if (body.minStock !== undefined) data.minStock = parseInt(body.minStock, 10);
    if (body.unit !== undefined) data.unit = body.unit?.trim() || 'stuks';
    if (body.weight !== undefined) data.weight = body.weight ? parseFloat(body.weight) : null;
    if (body.imageUrl !== undefined) data.imageUrl = body.imageUrl?.trim() || null;
    if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);

    const product = await prisma.inventoryProduct.update({
      where: { id },
      data,
    });

    return NextResponse.json(product);
  } catch (error) {
    console.error('PATCH /api/inventory/products/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/* ------------------------------------------------------------------ */
/*  DELETE  /api/inventory/products/[id]                              */
/* ------------------------------------------------------------------ */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const existing = await prisma.inventoryProduct.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Product niet gevonden' }, { status: 404 });
    }

    await prisma.inventoryProduct.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/inventory/products/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
