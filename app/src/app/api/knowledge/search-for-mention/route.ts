import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check permission
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { canAccessKnowledge: true },
    });

    if (!user?.canAccessKnowledge) {
      return NextResponse.json([]);
    }

    const { searchParams } = new URL(req.url);
    const query = searchParams.get('q') || '';

    if (!query.trim()) {
      // Return recent files when no query (excluding trashed)
      const files = await prisma.knowledgeFile.findMany({
        where: { type: 'FILE', deletedAt: null },
        select: { id: true, name: true, path: true, tags: true, mimeType: true },
        orderBy: { updatedAt: 'desc' },
        take: 10,
      });
      return NextResponse.json(files);
    }

    const files = await prisma.knowledgeFile.findMany({
      where: {
        type: 'FILE',
        deletedAt: null,
        OR: [
          { name: { contains: query } },
          { tags: { contains: query } },
        ],
      },
      select: { id: true, name: true, path: true, tags: true, mimeType: true },
      orderBy: { updatedAt: 'desc' },
      take: 10,
    });

    return NextResponse.json(files);
  } catch (error) {
    console.error('Search-for-mention error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
