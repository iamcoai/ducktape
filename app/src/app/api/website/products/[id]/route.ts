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
    const product = await prisma.webProduct.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });

    if (!product) {
      return NextResponse.json({ error: 'Product niet gevonden' }, { status: 404 });
    }

    return NextResponse.json(product);
  } catch (error) {
    console.error('[website/products/[id]] GET error:', error);
    return NextResponse.json({ error: 'Fout bij ophalen product' }, { status: 500 });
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
    const { name, slug, description, price, comparePrice, images, categoryId, isPublished, isFeatured, stock } = body;

    const existing = await prisma.webProduct.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Product niet gevonden' }, { status: 404 });
    }

    // Check slug uniqueness if changed
    if (slug && slug !== existing.slug) {
      const slugTaken = await prisma.webProduct.findUnique({ where: { slug } });
      if (slugTaken) {
        return NextResponse.json({ error: 'Deze slug is al in gebruik' }, { status: 409 });
      }
    }

    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = name;
    if (slug !== undefined) data.slug = slug;
    if (description !== undefined) data.description = description;
    if (price !== undefined) data.price = price;
    if (comparePrice !== undefined) data.comparePrice = comparePrice;
    if (images !== undefined) data.images = JSON.stringify(images);
    if (categoryId !== undefined) data.categoryId = categoryId || null;
    if (isPublished !== undefined) data.isPublished = isPublished;
    if (isFeatured !== undefined) data.isFeatured = isFeatured;
    if (stock !== undefined) data.stock = stock;

    const updated = await prisma.webProduct.update({
      where: { id },
      data,
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('[website/products/[id]] PATCH error:', error);
    return NextResponse.json({ error: 'Fout bij bijwerken product' }, { status: 500 });
  }
}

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
    const existing = await prisma.webProduct.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Product niet gevonden' }, { status: 404 });
    }

    await prisma.webProduct.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[website/products/[id]] DELETE error:', error);
    return NextResponse.json({ error: 'Fout bij verwijderen product' }, { status: 500 });
  }
}
