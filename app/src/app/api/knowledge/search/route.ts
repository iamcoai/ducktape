import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN' && !session.user.canAccessKnowledge) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const query = searchParams.get('q');

    if (!query) {
      return NextResponse.json({ error: 'Query parameter "q" is required' }, { status: 400 });
    }

    const results = await prisma.knowledgeFile.findMany({
      where: {
        type: 'FILE',
        OR: [
          { name: { contains: query } },
          { content: { contains: query } },
          { tags: { contains: query } },
        ],
      },
      select: {
        id: true,
        name: true,
        path: true,
        tags: true,
        updatedAt: true,
      },
      take: 20,
      orderBy: { updatedAt: 'desc' },
    });

    return NextResponse.json(results);
  } catch (error) {
    console.error('Search error:', error);
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}
