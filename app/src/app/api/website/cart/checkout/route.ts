import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { resolveContact } from '@/lib/contact-sync';

// Generate order number: WEB-2026-0001
async function generateOrderNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = 'WEB';

  const seq = await prisma.webOrderSequence.upsert({
    where: { prefix_year: { prefix, year } },
    update: { nextNumber: { increment: 1 } },
    create: { prefix, year, nextNumber: 2 },
  });

  const num = seq.nextNumber - 1; // upsert already incremented
  return `${prefix}-${year}-${String(num).padStart(4, '0')}`;
}

// POST — convert active cart to order
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { customerName, customerEmail, customerPhone, shippingAddress, notes } = body;

    if (!customerName) {
      return NextResponse.json({ error: 'Klantnaam is verplicht' }, { status: 400 });
    }

    // Find active cart
    const cart = await prisma.webCart.findFirst({
      where: { userId: session.user.id, status: 'active' },
      include: {
        items: {
          include: { product: true },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return NextResponse.json({ error: 'Winkelwagen is leeg' }, { status: 400 });
    }

    // Calculate total
    const totalAmount = cart.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

    // Generate order number
    const orderNumber = await generateOrderNumber();

    // Auto-resolve contact (Odoo res.partner pattern)
    let contactId: string | undefined;
    try {
      contactId = await resolveContact({
        name: customerName,
        email: customerEmail,
        phone: customerPhone,
        userId: session.user!.id,
        isCustomer: true,
      });
    } catch (e) {
      console.warn('[CHECKOUT_POST] resolveContact failed:', e);
    }

    // Create order and mark cart as completed in a transaction
    const order = await prisma.$transaction(async (tx) => {
      const newOrder = await tx.webOrder.create({
        data: {
          orderNumber,
          cartId: cart.id,
          contactId: contactId ?? null,
          customerName,
          customerEmail: customerEmail || null,
          customerPhone: customerPhone || null,
          shippingAddress: shippingAddress || null,
          status: 'pending',
          totalAmount,
          notes: notes || null,
          userId: session.user!.id,
        },
      });

      // Mark cart as completed
      await tx.webCart.update({
        where: { id: cart.id },
        data: { status: 'completed' },
      });

      return newOrder;
    });

    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    console.error('[website/cart/checkout] POST error:', error);
    return NextResponse.json({ error: 'Fout bij afrekenen' }, { status: 500 });
  }
}
