import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await prisma.chatSession.findUnique({ where: { id } });
    if (!session) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const updated = await prisma.chatSession.update({
      where: { id },
      data: { archived: !session.archived },
    });

    return NextResponse.json({ archived: updated.archived });
  } catch (error) {
    console.error('Archive toggle error:', error);
    return NextResponse.json({ error: 'Failed to toggle archive' }, { status: 500 });
  }
}
