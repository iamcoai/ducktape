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
    const page = await prisma.webPage.findUnique({ where: { id } });
    if (!page) {
      return NextResponse.json({ error: 'Pagina niet gevonden' }, { status: 404 });
    }

    return NextResponse.json(page);
  } catch (error) {
    console.error('[website/pages/[id]] GET error:', error);
    return NextResponse.json({ error: 'Fout bij ophalen pagina' }, { status: 500 });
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
    const { title, slug, content, isPublished, pageType, metaTitle, metaDescription, sortOrder } = body;

    const existing = await prisma.webPage.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Pagina niet gevonden' }, { status: 404 });
    }

    // Check slug uniqueness if changed
    if (slug && slug !== existing.slug) {
      const slugTaken = await prisma.webPage.findUnique({ where: { slug } });
      if (slugTaken) {
        return NextResponse.json({ error: 'Deze slug is al in gebruik' }, { status: 409 });
      }
    }

    const data: Record<string, unknown> = {};
    if (title !== undefined) data.title = title;
    if (slug !== undefined) data.slug = slug;
    if (content !== undefined) data.content = content;
    if (isPublished !== undefined) data.isPublished = isPublished;
    if (pageType !== undefined) data.pageType = pageType;
    if (metaTitle !== undefined) data.metaTitle = metaTitle;
    if (metaDescription !== undefined) data.metaDescription = metaDescription;
    if (sortOrder !== undefined) data.sortOrder = sortOrder;

    const updated = await prisma.webPage.update({ where: { id }, data });
    return NextResponse.json(updated);
  } catch (error) {
    console.error('[website/pages/[id]] PATCH error:', error);
    return NextResponse.json({ error: 'Fout bij bijwerken pagina' }, { status: 500 });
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
    const existing = await prisma.webPage.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Pagina niet gevonden' }, { status: 404 });
    }

    await prisma.webPage.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[website/pages/[id]] DELETE error:', error);
    return NextResponse.json({ error: 'Fout bij verwijderen pagina' }, { status: 500 });
  }
}
