import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { resolveContact } from '@/lib/contact-sync';

async function getNextPOSNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = 'POS';

  const seq = await prisma.posOrderSequence.upsert({
    where: { prefix_year: { prefix, year } },
    create: { prefix, year, nextNumber: 2 },
    update: { nextNumber: { increment: 1 } },
  });

  const num = seq.nextNumber - 1;
  return `${prefix}-${String(num).padStart(4, '0')}`;
}

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get('sessionId');
    const status = searchParams.get('status');

    const orders = await prisma.posOrder.findMany({
      where: {
        userId: session.user.id,
        ...(sessionId && { sessionId }),
        ...(status && { status }),
      },
      include: {
        lines: { orderBy: { createdAt: 'asc' } },
        session: { select: { id: true, name: true } },
      },
      orderBy: { date: 'desc' },
    });

    return NextResponse.json(orders);
  } catch (error) {
    console.error('[pos/orders] GET error:', error);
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
    const { sessionId, customerName, lines } = body;

    if (!sessionId) {
      return NextResponse.json({ error: 'Sessie ID is verplicht' }, { status: 400 });
    }

    // Verify session is open
    const posSession = await prisma.posSession.findUnique({ where: { id: sessionId } });
    if (!posSession || posSession.status !== 'opened') {
      return NextResponse.json({ error: 'Kassasessie is niet open' }, { status: 400 });
    }

    if (!lines || lines.length === 0) {
      return NextResponse.json({ error: 'Minimaal een product is verplicht' }, { status: 400 });
    }

    const number = await getNextPOSNumber();

    // Calculate totals
    const orderLines = lines.map((l: { productName: string; quantity?: number; unitPrice?: number; discount?: number }) => {
      const qty = l.quantity || 1;
      const price = l.unitPrice || 0;
      const disc = l.discount || 0;
      const subtotal = qty * price * (1 - disc / 100);
      return {
        productName: l.productName,
        quantity: qty,
        unitPrice: price,
        discount: disc,
        subtotal: Math.round(subtotal * 100) / 100,
      };
    });

    const amountTotal = orderLines.reduce((sum: number, l: { subtotal: number }) => sum + l.subtotal, 0);

    // Auto-resolve contact if customerName provided (Odoo res.partner pattern)
    let contactId: string | undefined;
    if (customerName) {
      try {
        contactId = await resolveContact({
          name: customerName,
          userId: session.user.id,
          isCustomer: true,
        });
      } catch (e) {
        console.warn('[POS_POST] resolveContact failed:', e);
      }
    }

    const order = await prisma.posOrder.create({
      data: {
        sessionId,
        number,
        contactId: contactId ?? null,
        customerName: customerName || null,
        amountTotal: Math.round(amountTotal * 100) / 100,
        userId: session.user.id,
        lines: { create: orderLines },
      },
      include: { lines: true },
    });

    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    console.error('[pos/orders] POST error:', error);
    return NextResponse.json({ error: 'Aanmaken mislukt' }, { status: 500 });
  }
}
