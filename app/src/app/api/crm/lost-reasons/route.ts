import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const reasons = await prisma.crmLostReason.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
    });

    if (reasons.length > 0) {
      return NextResponse.json(reasons);
    }

    const defaults = ['Te duur', 'Concurrent gekozen', 'Geen reactie', 'Geen budget', 'Niet de juiste timing'];
    for (const name of defaults) {
      await prisma.crmLostReason.create({
        data: { name },
      });
    }

    const seeded = await prisma.crmLostReason.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
    });
    return NextResponse.json(seeded);
  } catch (error) {
    console.error('[CRM_LOST_REASONS_GET]', error);
    return NextResponse.json({ error: 'Fout bij ophalen verliesredenen' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) {
      return NextResponse.json({ error: 'Naam is verplicht' }, { status: 400 });
    }

    const reason = await prisma.crmLostReason.create({
      data: { name },
    });
    return NextResponse.json(reason, { status: 201 });
  } catch (error) {
    console.error('[CRM_LOST_REASONS_POST]', error);
    return NextResponse.json({ error: 'Fout bij aanmaken verliesreden' }, { status: 500 });
  }
}
