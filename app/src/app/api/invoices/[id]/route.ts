import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, InvoiceUpdateSchema } from '@/lib/validate';

/* ------------------------------------------------------------------ */
/*  GET  /api/invoices/[id] — get single invoice with lines/payments  */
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

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        lines: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { date: 'desc' } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!invoice) {
      return NextResponse.json({ error: 'Factuur niet gevonden' }, { status: 404 });
    }

    // Non-admins can only view their own invoices
    if (session.user.role !== 'ADMIN' && invoice.userId !== session.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    return NextResponse.json(invoice);
  } catch (error) {
    console.error('GET /api/invoices/[id] error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

/* ------------------------------------------------------------------ */
/*  PATCH  /api/invoices/[id] — update invoice (only draft)           */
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
    const parsed = parseBody(InvoiceUpdateSchema, body);
    if (!parsed.success) return parsed.response;

    const existing = await prisma.invoice.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Factuur niet gevonden' }, { status: 404 });
    }
    if (session.user.role !== 'ADMIN' && existing.userId !== session.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { lines, dueDate, status: newStatus, ...rest } = parsed.data;

    // Only allow editing lines if invoice is still draft
    if (lines && existing.status !== 'draft') {
      return NextResponse.json(
        { error: 'Factuurregels kunnen alleen in concept worden gewijzigd' },
        { status: 400 }
      );
    }

    // Status transitions: draft->posted, posted->cancelled, draft->cancelled
    if (newStatus && newStatus !== existing.status) {
      const allowed: Record<string, string[]> = {
        draft: ['posted', 'cancelled'],
        posted: ['cancelled', 'paid'],
        paid: [], // can't change from paid
        cancelled: [], // can't change from cancelled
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
        const subtotal = line.quantity * line.unitPrice;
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
    if (dueDate !== undefined) updateData.dueDate = dueDate ? new Date(dueDate) : null;

    // If lines are provided, delete old ones and create new ones
    if (lines) {
      await prisma.invoiceLine.deleteMany({ where: { invoiceId: id } });
      updateData.lines = {
        create: lines.map((line) => ({
          description: line.description,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          taxPercent: line.taxPercent ?? 21,
          subtotal: Math.round(line.quantity * line.unitPrice * 100) / 100,
        })),
      };
    }

    const invoice = await prisma.invoice.update({
      where: { id },
      data: updateData,
      include: {
        lines: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { date: 'desc' } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json(invoice);
  } catch (error) {
    console.error('PATCH /api/invoices/[id] error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

/* ------------------------------------------------------------------ */
/*  DELETE  /api/invoices/[id] — delete invoice (only draft)          */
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

    const existing = await prisma.invoice.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Factuur niet gevonden' }, { status: 404 });
    }
    if (session.user.role !== 'ADMIN' && existing.userId !== session.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    if (existing.status !== 'draft') {
      return NextResponse.json(
        { error: 'Alleen conceptfacturen kunnen worden verwijderd' },
        { status: 400 }
      );
    }

    await prisma.invoice.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/invoices/[id] error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
