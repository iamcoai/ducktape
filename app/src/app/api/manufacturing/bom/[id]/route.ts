import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const bom = await prisma.billOfMaterials.findUnique({
      where: { id },
      include: {
        lines: { orderBy: { createdAt: 'asc' } },
        orders: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
    });

    if (!bom) return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });

    return NextResponse.json(bom);
  } catch (error) {
    console.error('[manufacturing/bom/[id]] GET error:', error);
    return NextResponse.json({ error: 'Ophalen mislukt' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { name, productName, quantity, unit, notes, isActive, lines } = body;

    // Update BOM fields
    const bom = await prisma.billOfMaterials.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(productName !== undefined && { productName }),
        ...(quantity !== undefined && { quantity }),
        ...(unit !== undefined && { unit }),
        ...(notes !== undefined && { notes }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    // Replace lines if provided
    if (lines !== undefined) {
      await prisma.bomLine.deleteMany({ where: { bomId: id } });
      if (lines.length > 0) {
        await prisma.bomLine.createMany({
          data: lines.map((l: { componentName: string; quantity?: number; unit?: string }) => ({
            bomId: id,
            componentName: l.componentName,
            quantity: l.quantity || 1,
            unit: l.unit || 'stuks',
          })),
        });
      }
    }

    const updated = await prisma.billOfMaterials.findUnique({
      where: { id },
      include: { lines: true },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('[manufacturing/bom/[id]] PATCH error:', error);
    return NextResponse.json({ error: 'Bijwerken mislukt' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    await prisma.billOfMaterials.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[manufacturing/bom/[id]] DELETE error:', error);
    return NextResponse.json({ error: 'Verwijderen mislukt' }, { status: 500 });
  }
}
