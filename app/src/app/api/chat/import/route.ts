import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const { chats } = await req.json();

    if (!Array.isArray(chats) || chats.length === 0) {
      return NextResponse.json({ error: 'No chats to import' }, { status: 400 });
    }

    let imported = 0;

    for (const chat of chats) {
      const messages = chat.messages || chat.chat?.messages || [];
      const title = chat.title || chat.chat?.title || 'Imported Chat';

      await prisma.chatSession.create({
        data: {
          title,
          userId: chat.userId || chat.user_id || 'system',
          model: chat.model || 'openai/gpt-4o',
          messages: {
            create: Array.isArray(messages)
              ? messages.map((m: { role?: string; content?: string }) => ({
                  role: m.role || 'USER',
                  content: m.content || '',
                }))
              : [],
          },
        },
      });
      imported++;
    }

    return NextResponse.json({ imported });
  } catch (error) {
    console.error('Import error:', error);
    return NextResponse.json({ error: 'Import failed' }, { status: 500 });
  }
}
