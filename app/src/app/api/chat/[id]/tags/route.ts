import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await prisma.chatSession.findUnique({
      where: { id },
      select: { tags: true },
    });
    if (!session) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const tags = session.tags ? session.tags.split(',').filter(Boolean) : [];
    return NextResponse.json(tags);
  } catch (error) {
    console.error('Tags GET error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { name } = await req.json();
    if (!name) return NextResponse.json({ error: 'Tag name required' }, { status: 400 });

    const session = await prisma.chatSession.findUnique({ where: { id } });
    if (!session) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const existing = session.tags ? session.tags.split(',').filter(Boolean) : [];
    const tag = name.trim().toLowerCase();
    if (!existing.includes(tag)) {
      existing.push(tag);
    }

    await prisma.chatSession.update({
      where: { id },
      data: { tags: existing.join(',') },
    });

    return NextResponse.json(existing);
  } catch (error) {
    console.error('Tags POST error:', error);
    return NextResponse.json({ error: 'Failed to add tag' }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { name } = await req.json();

    const session = await prisma.chatSession.findUnique({ where: { id } });
    if (!session) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const existing = session.tags ? session.tags.split(',').filter(Boolean) : [];
    const filtered = existing.filter((t) => t !== name.trim().toLowerCase());

    await prisma.chatSession.update({
      where: { id },
      data: { tags: filtered.join(',') },
    });

    return NextResponse.json(filtered);
  } catch (error) {
    console.error('Tags DELETE error:', error);
    return NextResponse.json({ error: 'Failed to remove tag' }, { status: 500 });
  }
}
