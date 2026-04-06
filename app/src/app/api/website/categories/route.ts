import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const categories = await prisma.webCategory.findMany({
      include: {
        parent: { select: { id: true, name: true } },
        children: { select: { id: true, name: true, slug: true } },
        _count: { select: { products: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    return NextResponse.json(categories);
  } catch (error) {
    console.error('[website/categories] GET error:', error);
    return NextResponse.json({ error: 'Fout bij ophalen categorieen' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { name, slug, description, parentId, sortOrder } = body;

    if (!name || !slug) {
      return NextResponse.json({ error: 'Naam en slug zijn verplicht' }, { status: 400 });
    }

    // Check slug uniqueness
    const existing = await prisma.webCategory.findUnique({ where: { slug } });
    if (existing) {
      return NextResponse.json({ error: 'Deze slug is al in gebruik' }, { status: 409 });
    }

    const category = await prisma.webCategory.create({
      data: {
        name,
        slug,
        description: description || null,
        parentId: parentId || null,
        sortOrder: sortOrder ?? 0,
      },
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { products: true } },
      },
    });

    return NextResponse.json(category, { status: 201 });
  } catch (error) {
    console.error('[website/categories] POST error:', error);
    return NextResponse.json({ error: 'Fout bij aanmaken categorie' }, { status: 500 });
  }
}
