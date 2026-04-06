import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');

    const where: Record<string, unknown> = {};
    if (status) where.status = status;

    const orders = await prisma.webOrder.findMany({
      where,
      include: {
        cart: {
          include: {
            items: {
              include: {
                product: {
                  select: { id: true, name: true, slug: true, price: true },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(orders);
  } catch (error) {
    console.error('[website/orders] GET error:', error);
    return NextResponse.json({ error: 'Fout bij ophalen bestellingen' }, { status: 500 });
  }
}
