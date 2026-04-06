import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const categoryId = searchParams.get('categoryId');
    const featured = searchParams.get('featured');
    const published = searchParams.get('published');

    const where: Record<string, unknown> = {};
    if (categoryId) where.categoryId = categoryId;
    if (featured === 'true') where.isFeatured = true;
    if (published === 'true') where.isPublished = true;

    const products = await prisma.webProduct.findMany({
      where,
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(products);
  } catch (error) {
    console.error('[website/products] GET error:', error);
    return NextResponse.json({ error: 'Fout bij ophalen producten' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { name, slug, description, price, comparePrice, images, categoryId, isPublished, isFeatured, stock } = body;

    if (!name || !slug) {
      return NextResponse.json({ error: 'Naam en slug zijn verplicht' }, { status: 400 });
    }

    // Check slug uniqueness
    const existing = await prisma.webProduct.findUnique({ where: { slug } });
    if (existing) {
      return NextResponse.json({ error: 'Deze slug is al in gebruik' }, { status: 409 });
    }

    const product = await prisma.webProduct.create({
      data: {
        name,
        slug,
        description: description || '',
        price: price ?? 0,
        comparePrice: comparePrice || null,
        images: images ? JSON.stringify(images) : '[]',
        categoryId: categoryId || null,
        isPublished: isPublished ?? false,
        isFeatured: isFeatured ?? false,
        stock: stock ?? 0,
        userId: session.user.id,
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });

    return NextResponse.json(product, { status: 201 });
  } catch (error) {
    console.error('[website/products] POST error:', error);
    return NextResponse.json({ error: 'Fout bij aanmaken product' }, { status: 500 });
  }
}
