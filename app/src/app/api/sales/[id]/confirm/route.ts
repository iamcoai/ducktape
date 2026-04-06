import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

/* ------------------------------------------------------------------ */
/*  Helper: generate next invoice number for SO→Invoice conversion    */
/* ------------------------------------------------------------------ */
async function generateInvoiceNumber(): Promise<string> {
  const prefix = 'INV';
  const year = new Date().getFullYear();

  const seq = await prisma.invoiceSequence.upsert({
    where: { prefix_year: { prefix, year } },
    create: { prefix, year, nextNumber: 2 },
    update: { nextNumber: { increment: 1 } },
  });

  const num = seq.nextNumber - 1;
  return `${prefix}-${year}-${String(num).padStart(4, '0')}`;
}

/* ------------------------------------------------------------------ */
/*  POST  /api/sales/[id]/confirm — confirm order + create invoice    */
/*  Mirrors Odoo sale.order.action_confirm() →                        */
/*    sale.order._create_invoices()                                   */
/* ------------------------------------------------------------------ */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const order = await prisma.saleOrder.findUnique({
      where: { id },
      include: { lines: { orderBy: { sequence: 'asc' } } },
    });

    if (!order) {
      return NextResponse.json({ error: 'Verkooporder niet gevonden' }, { status: 404 });
    }
    if (session.user.role !== 'ADMIN' && order.userId !== session.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Only draft or sent orders can be confirmed (Odoo: button invisible when state != draft/sent)
    if (!['draft', 'sent'].includes(order.status)) {
      return NextResponse.json(
        { error: `Order in status "${order.status}" kan niet worden bevestigd` },
        { status: 400 }
      );
    }

    if (order.lines.length === 0) {
      return NextResponse.json(
        { error: 'Order moet minimaal 1 regel bevatten om te bevestigen' },
        { status: 400 }
      );
    }

    // Generate invoice number
    const invoiceNumber = await generateInvoiceNumber();

    // Create linked invoice from order lines (Odoo _create_invoices pattern)
    const invoice = await prisma.invoice.create({
      data: {
        number: invoiceNumber,
        type: 'invoice',
        status: 'draft',
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerAddress: order.customerAddress,
        date: new Date(),
        dueDate: order.validityDate,
        amountUntaxed: order.amountUntaxed,
        amountTax: order.amountTax,
        amountTotal: order.amountTotal,
        currency: order.currency,
        notes: order.notes,
        userId: order.userId,
        lines: {
          create: order.lines.map((line) => ({
            description: line.description
              ? `${line.productName} - ${line.description}`
              : line.productName,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            taxPercent: line.taxPercent,
            subtotal: line.subtotal,
          })),
        },
      },
    });

    // Update order status to confirmed and link invoice
    const updatedOrder = await prisma.saleOrder.update({
      where: { id },
      data: {
        status: 'confirmed',
        invoiceId: invoice.id,
      },
      include: {
        lines: { orderBy: { sequence: 'asc' } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({
      order: updatedOrder,
      invoice: { id: invoice.id, number: invoice.number },
    });
  } catch (error) {
    console.error('POST /api/sales/[id]/confirm error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
