import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, SaleOrderUpdateSchema } from '@/lib/validate';

/* ------------------------------------------------------------------ */
/*  GET  /api/sales/[id] — get single sale order with lines           */
/*  Mirrors Odoo sale.order form view                                 */
/* ------------------------------------------------------------------ */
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

    const order = await prisma.saleOrder.findUnique({
      where: { id },
      include: {
        lines: { orderBy: { sequence: 'asc' } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Verkooporder niet gevonden' }, { status: 404 });
    }

    if (session.user.role !== 'ADMIN' && order.userId !== session.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    return NextResponse.json(order);
  } catch (error) {
    console.error('GET /api/sales/[id] error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

/* ------------------------------------------------------------------ */
/*  PATCH  /api/sales/[id] — update sale order                       */
/*  Mirrors Odoo sale.order.write() with state machine                */
/* ------------------------------------------------------------------ */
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
    const parsed = parseBody(SaleOrderUpdateSchema, body);
    if (!parsed.success) return parsed.response;

    const existing = await prisma.saleOrder.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Verkooporder niet gevonden' }, { status: 404 });
    }
    if (session.user.role !== 'ADMIN' && existing.userId !== session.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { lines, validityDate, status: newStatus, ...rest } = parsed.data;

    // Lines can only be edited in draft/sent status (Odoo: readonly when sale/cancel)
    if (lines && !['draft', 'sent'].includes(existing.status)) {
      return NextResponse.json(
        { error: 'Orderregels kunnen alleen in concept of verstuurd status worden gewijzigd' },
        { status: 400 }
      );
    }

    // Odoo state machine: draft->sent, draft->cancelled, sent->confirmed, sent->cancelled,
    //                      confirmed->done, confirmed->cancelled, cancelled->draft
    if (newStatus && newStatus !== existing.status) {
      const allowed: Record<string, string[]> = {
        draft: ['sent', 'cancelled'],
        sent: ['confirmed', 'cancelled', 'draft'],
        confirmed: ['done', 'cancelled'],
        cancelled: ['draft'],
        done: [],
      };
      if (!allowed[existing.status]?.includes(newStatus)) {
        return NextResponse.json(
          { error: `Status overgang van "${existing.status}" naar "${newStatus}" niet toegestaan` },
          { status: 400 }
        );
      }
    }

    // Recalculate totals if lines are provided
    let totals = {};
    if (lines) {
      let amountUntaxed = 0;
      let amountTax = 0;
      for (const line of lines) {
        const disc = line.discount ?? 0;
        const subtotal = line.quantity * line.unitPrice * (1 - disc / 100);
        const tax = subtotal * ((line.taxPercent ?? 21) / 100);
        amountUntaxed += subtotal;
        amountTax += tax;
      }
      totals = {
        amountUntaxed: Math.round(amountUntaxed * 100) / 100,
        amountTax: Math.round(amountTax * 100) / 100,
        amountTotal: Math.round((amountUntaxed + amountTax) * 100) / 100,
      };
    }

    // Build update data
    const updateData: Record<string, unknown> = { ...rest, ...totals };
    if (newStatus) updateData.status = newStatus;
    if (validityDate !== undefined) {
      updateData.validityDate = validityDate ? new Date(validityDate) : null;
    }

    // Replace lines if provided
    if (lines) {
      await prisma.saleOrderLine.deleteMany({ where: { orderId: id } });
      updateData.lines = {
        create: lines.map((line, idx) => {
          const disc = line.discount ?? 0;
          return {
            productName: line.productName,
            description: line.description || null,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            taxPercent: line.taxPercent ?? 21,
            discount: disc,
            subtotal: Math.round(
              line.quantity * line.unitPrice * (1 - disc / 100) * 100
            ) / 100,
            sequence: (idx + 1) * 10,
          };
        }),
      };
    }

    const order = await prisma.saleOrder.update({
      where: { id },
      data: updateData,
      include: {
        lines: { orderBy: { sequence: 'asc' } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json(order);
  } catch (error) {
    console.error('PATCH /api/sales/[id] error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

/* ------------------------------------------------------------------ */
/*  DELETE  /api/sales/[id] — delete sale order (only draft/cancelled)*/
/*  Mirrors Odoo sale.order.unlink()                                  */
/* ------------------------------------------------------------------ */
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

    const existing = await prisma.saleOrder.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Verkooporder niet gevonden' }, { status: 404 });
    }
    if (session.user.role !== 'ADMIN' && existing.userId !== session.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    if (!['draft', 'cancelled'].includes(existing.status)) {
      return NextResponse.json(
        { error: 'Alleen concept- of geannuleerde orders kunnen worden verwijderd' },
        { status: 400 }
      );
    }

    await prisma.saleOrder.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/sales/[id] error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
