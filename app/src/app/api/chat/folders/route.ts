import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const folders = await prisma.chatFolder.findMany({
      include: {
        chats: {
          where: { archived: false },
          select: { id: true, title: true, updatedAt: true },
          orderBy: { updatedAt: 'desc' },
        },
        children: true,
      },
      orderBy: { order: 'asc' },
    });
    return NextResponse.json(folders);
  } catch (error) {
    console.error('Folders GET error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { name, parentId, userId } = await req.json();

    const folder = await prisma.chatFolder.create({
      data: {
        name: name || 'New Folder',
        parentId: parentId || null,
        userId: userId || 'system',
      },
    });

    return NextResponse.json(folder, { status: 201 });
  } catch (error) {
    console.error('Folder create error:', error);
    return NextResponse.json({ error: 'Failed to create folder' }, { status: 500 });
  }
}
