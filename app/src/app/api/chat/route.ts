import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { getCharacterIntro } from '@/lib/chat/character-intros';
import { getCharacterById, getCharacterMeta } from '@/lib/chat/character-routing';

async function getCurrentUserId(): Promise<string | null> {
  const session = await auth();
  if (session?.user?.id) {
    // Verify user exists in DB (handles stale JWT)
    const exists = await prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true } });
    if (exists) return exists.id;
  }
  // Dev fallback: first user
  if (process.env.NODE_ENV !== 'production') {
    const first = await prisma.user.findFirst({ select: { id: true } });
    return first?.id ?? null;
  }
  return null;
}

const PAGE_SIZE = 20;

/**
 * GET /api/chat
 * Returns chat sessions for the current user, ordered by most recent.
 * Supports pagination: ?skip=0&take=20
 */
export async function GET(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();

    if (!userId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const skip = parseInt(searchParams.get('skip') ?? '0', 10);
    const take = parseInt(searchParams.get('take') ?? String(PAGE_SIZE), 10);

    const where = { userId, archived: false };

    const [sessions, total] = await Promise.all([
      prisma.chatSession.findMany({
        where,
        orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }],
        skip,
        take,
        select: {
          id: true,
          title: true,
          model: true,
          pinned: true,
          archived: true,
          tags: true,
          folderId: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { messages: true } },
        },
      }),
      prisma.chatSession.count({ where }),
    ]);

    return NextResponse.json({ sessions, total, hasMore: skip + take < total });
  } catch (error) {
    console.error('[GET /api/chat] Error fetching sessions:', error);
    return NextResponse.json(
      { error: 'Failed to fetch chat sessions' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/chat
 * Creates a new chat session.
 * Body: { title: string, model?: string }
 */
export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();

    if (!userId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const title = body.title?.trim() || 'New conversation';
    const model = body.model || 'anthropic/claude-sonnet-4-20250514';
    const teamMemberIds: string[] = Array.isArray(body.teamMemberIds) ? body.teamMemberIds : [];

    const session = await prisma.chatSession.create({
      data: {
        title,
        model,
        userId,
        teamMemberIds: teamMemberIds.length > 0 ? JSON.stringify(teamMemberIds) : undefined,
      },
      select: {
        id: true,
        title: true,
        model: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Create intro messages for each selected team member
    if (teamMemberIds.length > 0) {
      const introMessages = teamMemberIds
        .map((charId, index) => {
          const character = getCharacterById(charId);
          if (!character) return null;
          return {
            sessionId: session.id,
            role: 'assistant' as const,
            content: getCharacterIntro(charId),
            characterId: charId,
            createdAt: new Date(Date.now() + index * 500),
          };
        })
        .filter(Boolean);

      if (introMessages.length > 0) {
        await prisma.message.createMany({
          data: introMessages as any[],
        });
      }
    }

    return NextResponse.json(session, { status: 201 });
  } catch (error) {
    console.error('[POST /api/chat] Error creating session:', error);
    return NextResponse.json(
      { error: 'Failed to create chat session' },
      { status: 500 }
    );
  }
}
