import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const sessions = await prisma.chatSession.findMany({
      where: { pinned: true, archived: false },
      select: {
        id: true,
        title: true,
        model: true,
        tags: true,
        folderId: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
    return NextResponse.json(sessions);
  } catch (error) {
    console.error('Pinned list error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
