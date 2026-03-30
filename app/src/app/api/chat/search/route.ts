import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const text = searchParams.get('text') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = 20;
    const skip = (page - 1) * limit;

    if (!text) {
      return NextResponse.json({ error: 'Search text required' }, { status: 400 });
    }

    const results = await prisma.chatSession.findMany({
      where: {
        archived: false,
        OR: [
          { title: { contains: text } },
          { messages: { some: { content: { contains: text } } } },
        ],
      },
      select: {
        id: true,
        title: true,
        model: true,
        pinned: true,
        tags: true,
        folderId: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: 'desc' },
      skip,
      take: limit,
    });

    return NextResponse.json(results);
  } catch (error) {
    console.error('Search error:', error);
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}
