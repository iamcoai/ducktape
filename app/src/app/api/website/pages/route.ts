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
    const pageType = searchParams.get('pageType');

    const where: Record<string, unknown> = {};
    if (pageType) where.pageType = pageType;

    const pages = await prisma.webPage.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });

    return NextResponse.json(pages);
  } catch (error) {
    console.error('[website/pages] GET error:', error);
    return NextResponse.json({ error: 'Fout bij ophalen paginas' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { title, slug, content, isPublished, pageType, metaTitle, metaDescription, sortOrder } = body;

    if (!title || !slug) {
      return NextResponse.json({ error: 'Titel en slug zijn verplicht' }, { status: 400 });
    }

    // Check slug uniqueness
    const existing = await prisma.webPage.findUnique({ where: { slug } });
    if (existing) {
      return NextResponse.json({ error: 'Deze slug is al in gebruik' }, { status: 409 });
    }

    const page = await prisma.webPage.create({
      data: {
        title,
        slug,
        content: content || '',
        isPublished: isPublished ?? false,
        pageType: pageType || 'page',
        metaTitle: metaTitle || null,
        metaDescription: metaDescription || null,
        sortOrder: sortOrder ?? 0,
        userId: session.user.id,
      },
    });

    return NextResponse.json(page, { status: 201 });
  } catch (error) {
    console.error('[website/pages] POST error:', error);
    return NextResponse.json({ error: 'Fout bij aanmaken pagina' }, { status: 500 });
  }
}
