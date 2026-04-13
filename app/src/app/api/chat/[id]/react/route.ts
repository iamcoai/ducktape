import { NextRequest, NextResponse } from 'next/server';
import { generateText } from 'ai';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { getModelForUser } from '@/lib/provider-routing';
import { getDefaultModel } from '@/lib/openrouter-config';
import {
  getCharacterById,
  buildCharacterPrompt,
  getCharacterMeta,
} from '@/lib/chat/character-routing';

/**
 * POST /api/chat/[id]/react
 * When a user adds an emoji reaction to a character's message,
 * the character has a 50% chance to respond with a short reply.
 * Character emoji reaction handler.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;
  const authSession = await auth();
  if (!authSession?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { messageId, emoji, characterId } = body as {
    messageId: string;
    emoji: string;
    characterId: string;
  };

  if (!messageId || !emoji || !characterId) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
  }

  // Always respond for now (re-enable 50% skip later if needed)
  // if (Math.random() > 0.5) {
  //   return NextResponse.json({ responded: false, reason: 'skip' });
  // }

  const character = getCharacterById(characterId);
  if (!character) {
    return NextResponse.json({ responded: false, reason: 'unknown character' });
  }

  try {
    // Get recent messages for context
    const recentMessages = await prisma.message.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { role: true, content: true, characterId: true },
    });

    const reactedMessage = await prisma.message.findUnique({
      where: { id: messageId },
      select: { content: true },
    });

    if (!reactedMessage) {
      return NextResponse.json({ responded: false, reason: 'message not found' });
    }

    const context = recentMessages
      .reverse()
      .map((m) => `${m.characterId || 'Gebruiker'}: ${m.content?.slice(0, 100)}`)
      .join('\n');

    // Load company name
    const brandConfig = await prisma.brandConfig.findFirst({ select: { companyName: true } });
    const companyName = brandConfig?.companyName || 'jouw bedrijf';

    const adminDefault = await getDefaultModel();
    const session = await prisma.chatSession.findUnique({ where: { id: sessionId }, select: { model: true } });
    const modelId = session?.model || adminDefault;
    const { model: aiModel } = await getModelForUser(authSession.user.id, modelId);

    const result = await generateText({
      model: aiModel,
      system: `Je bent ${character.name}, AI medewerker van ${companyName}. Iemand reageerde met een ${emoji} emoji op jouw bericht. Reageer KORT en natuurlijk — max 1 zin. Soms gewoon een emoji terug. Als de reactie geen antwoord verdient, antwoord met exact "SKIP". Wees niet cringe. Wees echt.`,
      messages: [
        {
          role: 'user' as const,
          content: `Recent gesprek:\n${context}\n\n---\nDe gebruiker reageerde met ${emoji} op jouw bericht: "${reactedMessage.content?.slice(0, 200)}"`,
        },
      ],
    } as any);

    const trimmed = result.text.trim();
    if (!trimmed || trimmed === 'SKIP') {
      return NextResponse.json({ responded: false, reason: 'skip' });
    }

    // Save as a real message
    const charMeta = getCharacterMeta(character);
    await prisma.message.create({
      data: {
        sessionId,
        role: 'ASSISTANT',
        content: trimmed,
        model: modelId,
        characterId: charMeta.characterId,
        characterMeta: charMeta as any,
      },
    });

    return NextResponse.json({
      responded: true,
      message: {
        characterId: charMeta.characterId,
        characterName: charMeta.characterName,
        content: trimmed,
      },
    });
  } catch (err) {
    console.error('[react] Error:', err);
    return NextResponse.json({ responded: false, reason: 'error' });
  }
}
