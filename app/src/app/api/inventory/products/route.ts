import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

/* ------------------------------------------------------------------ */
/*  GET  /api/inventory/products — list all products                  */
/* ------------------------------------------------------------------ */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const search = searchParams.get('search');
    const category = searchParams.get('category');
    const lowStock = searchParams.get('lowStock');

    const where: Record<string, unknown> = { isActive: true };

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { sku: { contains: search } },
        { description: { contains: search } },
      ];
    }
    if (category) where.category = category;

    const products = await prisma.inventoryProduct.findMany({
      where,
      orderBy: { name: 'asc' },
    });

    // Filter low stock in JS (SQLite doesn't support column-to-column comparison in where)
    const result = lowStock === 'true'
      ? products.filter((p) => p.quantity <= p.minStock && p.minStock > 0)
      : products;

    return NextResponse.json(result);
  } catch (error) {
    console.error('GET /api/inventory/products error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/* ------------------------------------------------------------------ */
/*  POST  /api/inventory/products — create product                    */
/* ------------------------------------------------------------------ */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { name, sku, description, category, unitPrice, costPrice, quantity, minStock, unit, weight, imageUrl } = body;

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return NextResponse.json({ error: 'Productnaam is verplicht' }, { status: 400 });
    }

    // Check unique SKU if provided
    if (sku) {
      const existing = await prisma.inventoryProduct.findUnique({ where: { sku } });
      if (existing) {
        return NextResponse.json({ error: 'SKU bestaat al' }, { status: 400 });
      }
    }

    const product = await prisma.inventoryProduct.create({
      data: {
        name: name.trim(),
        sku: sku?.trim() || null,
        description: description?.trim() || null,
        category: category?.trim() || 'Algemeen',
        unitPrice: unitPrice ? parseFloat(unitPrice) : 0,
        costPrice: costPrice ? parseFloat(costPrice) : 0,
        quantity: quantity ? parseInt(quantity, 10) : 0,
        minStock: minStock ? parseInt(minStock, 10) : 0,
        unit: unit?.trim() || 'stuks',
        weight: weight ? parseFloat(weight) : null,
        imageUrl: imageUrl?.trim() || null,
        userId: session.user.id,
      },
    });

    return NextResponse.json(product, { status: 201 });
  } catch (error) {
    console.error('POST /api/inventory/products error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
