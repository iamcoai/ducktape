import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const posSession = await prisma.posSession.findUnique({ where: { id } });

    if (!posSession) return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });

    if (posSession.status === 'closed') {
      return NextResponse.json({ error: 'Sessie is al gesloten' }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const { closingBalance } = body;

    const updated = await prisma.posSession.update({
      where: { id },
      data: {
        status: 'closed',
        closingBalance: closingBalance ?? null,
        closedAt: new Date(),
      },
      include: {
        _count: { select: { orders: true } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('[pos/sessions/[id]/close] POST error:', error);
    return NextResponse.json({ error: 'Sluiten mislukt' }, { status: 500 });
  }
}
