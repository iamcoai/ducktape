import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const sessions = await prisma.chatSession.findMany({
      where: { archived: false },
      select: { tags: true },
    });

    const tagSet = new Set<string>();
    for (const s of sessions) {
      if (s.tags) {
        s.tags.split(',').filter(Boolean).forEach((t) => tagSet.add(t));
      }
    }

    return NextResponse.json(Array.from(tagSet).sort());
  } catch (error) {
    console.error('Tags list error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
