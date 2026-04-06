import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const boms = await prisma.billOfMaterials.findMany({
      where: { userId: session.user.id },
      include: {
        lines: { orderBy: { createdAt: 'asc' } },
        _count: { select: { orders: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return NextResponse.json(boms);
  } catch (error) {
    console.error('[manufacturing/bom] GET error:', error);
    return NextResponse.json({ error: 'Ophalen mislukt' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { name, productName, quantity, unit, notes, lines } = body;

    if (!name || !productName) {
      return NextResponse.json({ error: 'Naam en productnaam zijn verplicht' }, { status: 400 });
    }

    const bom = await prisma.billOfMaterials.create({
      data: {
        name,
        productName,
        quantity: quantity || 1,
        unit: unit || 'stuks',
        notes: notes || null,
        userId: session.user.id,
        lines: lines?.length
          ? {
              create: lines.map((l: { componentName: string; quantity?: number; unit?: string }) => ({
                componentName: l.componentName,
                quantity: l.quantity || 1,
                unit: l.unit || 'stuks',
              })),
            }
          : undefined,
      },
      include: { lines: true },
    });

    return NextResponse.json(bom, { status: 201 });
  } catch (error) {
    console.error('[manufacturing/bom] POST error:', error);
    return NextResponse.json({ error: 'Aanmaken mislukt' }, { status: 500 });
  }
}
