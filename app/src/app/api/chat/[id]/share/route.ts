import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { randomUUID } from 'crypto';

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await prisma.chatSession.findUnique({ where: { id } });
    if (!session) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const shareId = session.shareId || randomUUID().slice(0, 8);

    const updated = await prisma.chatSession.update({
      where: { id },
      data: { shared: true, shareId },
    });

    return NextResponse.json({
      shared: true,
      shareId: updated.shareId,
      shareUrl: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/chat/share/${updated.shareId}`,
    });
  } catch (error) {
    console.error('Share error:', error);
    return NextResponse.json({ error: 'Failed to share' }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.chatSession.update({
      where: { id },
      data: { shared: false, shareId: null },
    });
    return NextResponse.json({ shared: false });
  } catch (error) {
    console.error('Unshare error:', error);
    return NextResponse.json({ error: 'Failed to unshare' }, { status: 500 });
  }
}
