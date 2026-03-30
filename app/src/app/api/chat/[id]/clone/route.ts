import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));

    const original = await prisma.chatSession.findUnique({
      where: { id },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });

    if (!original) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const cloned = await prisma.chatSession.create({
      data: {
        title: body.title || `${original.title} (copy)`,
        userId: original.userId,
        model: original.model,
        tags: original.tags,
        folderId: original.folderId,
        messages: {
          create: original.messages.map((m) => ({
            role: m.role,
            content: m.content,
            tokens: m.tokens,
            model: m.model,
            metadata: m.metadata,
          })),
        },
      },
      include: { messages: true },
    });

    return NextResponse.json(cloned);
  } catch (error) {
    console.error('Clone error:', error);
    return NextResponse.json({ error: 'Failed to clone' }, { status: 500 });
  }
}
