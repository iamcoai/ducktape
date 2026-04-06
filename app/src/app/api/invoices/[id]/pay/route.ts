import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, PaymentCreateSchema } from '@/lib/validate';

/* ------------------------------------------------------------------ */
/*  POST  /api/invoices/[id]/pay — register a payment                 */
/* ------------------------------------------------------------------ */
export async function POST(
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
    const parsed = parseBody(PaymentCreateSchema, body);
    if (!parsed.success) return parsed.response;

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        payments: { where: { status: 'confirmed' } },
      },
    });

    if (!invoice) {
      return NextResponse.json({ error: 'Factuur niet gevonden' }, { status: 404 });
    }

    if (session.user.role !== 'ADMIN' && invoice.userId !== session.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (invoice.status === 'cancelled') {
      return NextResponse.json(
        { error: 'Kan geen betaling registreren op een geannuleerde factuur' },
        { status: 400 }
      );
    }

    if (invoice.status === 'draft') {
      return NextResponse.json(
        { error: 'Factuur moet eerst verstuurd zijn voordat een betaling kan worden geregistreerd' },
        { status: 400 }
      );
    }

    // Calculate total already paid
    const totalPaid = invoice.payments.reduce((sum, p) => sum + p.amount, 0);
    const remaining = Math.round((invoice.amountTotal - totalPaid) * 100) / 100;

    if (parsed.data.amount > remaining + 0.01) {
      return NextResponse.json(
        { error: `Betaling (${parsed.data.amount}) overschrijdt openstaand bedrag (${remaining})` },
        { status: 400 }
      );
    }

    // Create the payment
    const payment = await prisma.payment.create({
      data: {
        invoiceId: id,
        amount: parsed.data.amount,
        method: parsed.data.method || 'bank',
        reference: parsed.data.reference || null,
        date: parsed.data.date ? new Date(parsed.data.date) : new Date(),
        status: 'confirmed',
      },
    });

    // Check if invoice is now fully paid
    const newTotalPaid = totalPaid + parsed.data.amount;
    if (newTotalPaid >= invoice.amountTotal - 0.01) {
      await prisma.invoice.update({
        where: { id },
        data: { status: 'paid' },
      });
    }

    // Return updated invoice
    const updatedInvoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        lines: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { date: 'desc' } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ payment, invoice: updatedInvoice }, { status: 201 });
  } catch (error) {
    console.error('POST /api/invoices/[id]/pay error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
