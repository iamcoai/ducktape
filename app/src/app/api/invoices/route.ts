import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, InvoiceCreateSchema } from '@/lib/validate';
import { resolveContact } from '@/lib/contact-sync';

/* ------------------------------------------------------------------ */
/*  Helper: generate next invoice number (INV-2026-0001)              */
/* ------------------------------------------------------------------ */
async function generateInvoiceNumber(type: string): Promise<string> {
  const prefixMap: Record<string, string> = {
    invoice: 'INV',
    bill: 'BILL',
    credit_note: 'CN',
  };
  const prefix = prefixMap[type] || 'INV';
  const year = new Date().getFullYear();

  // Upsert the sequence row — create if not exists, increment if exists
  const seq = await prisma.invoiceSequence.upsert({
    where: { prefix_year: { prefix, year } },
    create: { prefix, year, nextNumber: 2 },
    update: { nextNumber: { increment: 1 } },
  });

  // The number we use is what was there before the increment
  const num = seq.nextNumber - 1;
  return `${prefix}-${year}-${String(num).padStart(4, '0')}`;
}

/* ------------------------------------------------------------------ */
/*  Helper: calculate invoice totals from lines                       */
/* ------------------------------------------------------------------ */
function calculateTotals(lines: Array<{ quantity: number; unitPrice: number; taxPercent?: number }>) {
  let amountUntaxed = 0;
  let amountTax = 0;

  for (const line of lines) {
    const subtotal = line.quantity * line.unitPrice;
    const tax = subtotal * ((line.taxPercent ?? 21) / 100);
    amountUntaxed += subtotal;
    amountTax += tax;
  }

  return {
    amountUntaxed: Math.round(amountUntaxed * 100) / 100,
    amountTax: Math.round(amountTax * 100) / 100,
    amountTotal: Math.round((amountUntaxed + amountTax) * 100) / 100,
  };
}

/* ------------------------------------------------------------------ */
/*  GET  /api/invoices — list all invoices                            */
/* ------------------------------------------------------------------ */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const status = searchParams.get('status');
    const type = searchParams.get('type');
    const search = searchParams.get('search');

    const where: Record<string, unknown> = {};

    // Non-admins only see their own invoices
    if (session.user.role !== 'ADMIN') {
      where.userId = session.user.id;
    }

    if (status) where.status = status;
    if (type) where.type = type;
    if (search) {
      where.OR = [
        { number: { contains: search } },
        { customerName: { contains: search } },
      ];
    }

    const invoices = await prisma.invoice.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        lines: true,
        payments: { where: { status: 'confirmed' } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json(invoices);
  } catch (error) {
    console.error('GET /api/invoices error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

/* ------------------------------------------------------------------ */
/*  POST  /api/invoices — create a new invoice with lines             */
/* ------------------------------------------------------------------ */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const parsed = parseBody(InvoiceCreateSchema, body);
    if (!parsed.success) return parsed.response;

    const { lines, date, dueDate, contactId: explicitContactId, projectId, ...rest } = parsed.data;
    const type = rest.type || 'invoice';

    // Calculate totals
    const totals = calculateTotals(lines);

    // Generate invoice number
    const number = await generateInvoiceNumber(type);

    // Many2one wins. Otherwise auto-resolve from the customer name.
    let contactId: string | null = explicitContactId ?? null;
    if (contactId) {
      const partner = await prisma.contact.findUnique({ where: { id: contactId } });
      if (!partner) {
        return NextResponse.json({ error: 'Contact niet gevonden' }, { status: 404 });
      }
      if (!rest.customerName) rest.customerName = partner.name;
      if (!rest.customerEmail && partner.email) rest.customerEmail = partner.email;
    } else if (rest.customerName) {
      try {
        contactId = (await resolveContact({
          name: rest.customerName,
          email: rest.customerEmail,
          userId: session.user.id,
          isCustomer: type === 'invoice' || type === 'credit_note',
          isSupplier: type === 'bill',
        })) ?? null;
      } catch (e) {
        console.warn('[INVOICE_POST] resolveContact failed:', e);
      }
    }

    const invoice = await prisma.invoice.create({
      data: {
        number,
        type,
        ...rest,
        contactId,
        projectId: projectId ?? null,
        customerEmail: rest.customerEmail || null,
        customerAddress: rest.customerAddress || null,
        notes: rest.notes || null,
        date: date ? new Date(date) : new Date(),
        dueDate: dueDate ? new Date(dueDate) : null,
        ...totals,
        userId: session.user.id,
        lines: {
          create: lines.map((line) => ({
            description: line.description,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            taxPercent: line.taxPercent ?? 21,
            subtotal: Math.round(line.quantity * line.unitPrice * 100) / 100,
          })),
        },
      },
      include: {
        lines: true,
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json(invoice, { status: 201 });
  } catch (error) {
    console.error('POST /api/invoices error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
