import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const sessions = await prisma.chatSession.findMany({
      where: { archived: true },
      select: {
        id: true,
        title: true,
        model: true,
        tags: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
    return NextResponse.json(sessions);
  } catch (error) {
    console.error('Archived list error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
