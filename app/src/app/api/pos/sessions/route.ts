import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sessions = await prisma.posSession.findMany({
      where: { userId: session.user.id },
      include: {
        _count: { select: { orders: true } },
      },
      orderBy: { openedAt: 'desc' },
    });

    return NextResponse.json(sessions);
  } catch (error) {
    console.error('[pos/sessions] GET error:', error);
    return NextResponse.json({ error: 'Ophalen mislukt' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if there is already an open session
    const existing = await prisma.posSession.findFirst({
      where: { userId: session.user.id, status: 'opened' },
    });
    if (existing) {
      return NextResponse.json(
        { error: 'Er is al een open kassasessie. Sluit deze eerst.' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const { name, openingBalance } = body;

    const now = new Date();
    const dateStr = now.toLocaleDateString('nl-NL', { day: '2-digit', month: '2-digit', year: 'numeric' });

    const posSession = await prisma.posSession.create({
      data: {
        name: name || `Kassa / ${dateStr}`,
        openingBalance: openingBalance || 0,
        userId: session.user.id,
      },
    });

    return NextResponse.json(posSession, { status: 201 });
  } catch (error) {
    console.error('[pos/sessions] POST error:', error);
    return NextResponse.json({ error: 'Aanmaken mislukt' }, { status: 500 });
  }
}
