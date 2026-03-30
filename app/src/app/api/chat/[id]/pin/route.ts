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
      data: { pinned: !session.pinned },
    });

    return NextResponse.json({ pinned: updated.pinned });
  } catch (error) {
    console.error('Pin toggle error:', error);
    return NextResponse.json({ error: 'Failed to toggle pin' }, { status: 500 });
  }
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await prisma.chatSession.findUnique({
      where: { id },
      select: { pinned: true },
    });
    if (!session) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(session.pinned);
  } catch (error) {
    console.error('Pin status error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
