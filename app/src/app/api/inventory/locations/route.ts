import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

/* ------------------------------------------------------------------ */
/*  GET  /api/inventory/locations — list all locations                 */
/* ------------------------------------------------------------------ */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const locations = await prisma.stockLocation.findMany({
      include: {
        parent: { select: { id: true, name: true } },
        children: { select: { id: true, name: true, type: true } },
        _count: {
          select: {
            movesFrom: true,
            movesTo: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json(locations);
  } catch (error) {
    console.error('GET /api/inventory/locations error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/* ------------------------------------------------------------------ */
/*  POST  /api/inventory/locations — create location                  */
/* ------------------------------------------------------------------ */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { name, type, parentId } = body;

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return NextResponse.json({ error: 'Locatienaam is verplicht' }, { status: 400 });
    }

    if (type && !['internal', 'supplier', 'customer'].includes(type)) {
      return NextResponse.json({ error: 'Type moet "internal", "supplier", of "customer" zijn' }, { status: 400 });
    }

    if (parentId) {
      const parent = await prisma.stockLocation.findUnique({ where: { id: parentId } });
      if (!parent) {
        return NextResponse.json({ error: 'Bovenliggende locatie niet gevonden' }, { status: 404 });
      }
    }

    const location = await prisma.stockLocation.create({
      data: {
        name: name.trim(),
        type: type || 'internal',
        parentId: parentId || null,
      },
      include: {
        parent: { select: { id: true, name: true } },
        children: { select: { id: true, name: true, type: true } },
      },
    });

    return NextResponse.json(location, { status: 201 });
  } catch (error) {
    console.error('POST /api/inventory/locations error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
