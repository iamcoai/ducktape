import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, SaleOrderCreateSchema } from '@/lib/validate';
import { resolveContact } from '@/lib/contact-sync';

/* ------------------------------------------------------------------ */
/*  Helper: generate next sale order number (SO-2026-0001)            */
/*  Pattern from Odoo ir.sequence: prefix + year + padded counter     */
/* ------------------------------------------------------------------ */
async function generateSaleOrderNumber(): Promise<string> {
  const prefix = 'SO';
  const year = new Date().getFullYear();

  const seq = await prisma.saleOrderSequence.upsert({
    where: { prefix_year: { prefix, year } },
    create: { prefix, year, nextNumber: 2 },
    update: { nextNumber: { increment: 1 } },
  });

  const num = seq.nextNumber - 1;
  return `${prefix}-${year}-${String(num).padStart(4, '0')}`;
}

/* ------------------------------------------------------------------ */
/*  Helper: calculate order totals from lines                         */
/*  Mirrors Odoo sale.order._compute_amounts                          */
/* ------------------------------------------------------------------ */
function calculateTotals(
  lines: Array<{ quantity: number; unitPrice: number; taxPercent?: number; discount?: number }>
) {
  let amountUntaxed = 0;
  let amountTax = 0;

  for (const line of lines) {
    const disc = line.discount ?? 0;
    const subtotal = line.quantity * line.unitPrice * (1 - disc / 100);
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
/*  GET  /api/sales — list all sale orders                            */
/*  Mirrors Odoo sale.order list view with search/filter              */
/* ------------------------------------------------------------------ */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const status = searchParams.get('status');
    const search = searchParams.get('search');

    const where: Record<string, unknown> = {};

    // Non-admins only see their own orders (Odoo ir.rule pattern)
    if (session.user.role !== 'ADMIN') {
      where.userId = session.user.id;
    }

    if (status) where.status = status;
    if (search) {
      where.OR = [
        { number: { contains: search } },
        { customerName: { contains: search } },
        { clientOrderRef: { contains: search } },
      ];
    }

    const orders = await prisma.saleOrder.findMany({
      where,
      orderBy: { dateOrder: 'desc' },
      include: {
        lines: { orderBy: { sequence: 'asc' } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json(orders);
  } catch (error) {
    console.error('GET /api/sales error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

/* ------------------------------------------------------------------ */
/*  POST  /api/sales — create a new sale order with lines             */
/*  Mirrors Odoo sale.order.create() + sale.order.line.create()       */
/* ------------------------------------------------------------------ */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const parsed = parseBody(SaleOrderCreateSchema, body);
    if (!parsed.success) return parsed.response;

    const { lines, dateOrder, validityDate, ...rest } = parsed.data;
    const totals = calculateTotals(lines);
    const number = await generateSaleOrderNumber();

    // Auto-resolve contact (Odoo res.partner pattern)
    let contactId: string | undefined;
    if (rest.customerName) {
      try {
        contactId = await resolveContact({
          name: rest.customerName,
          email: rest.customerEmail,
          userId: session.user.id,
          isCustomer: true,
        });
      } catch (e) {
        console.warn('[SALES_POST] resolveContact failed:', e);
      }
    }

    const order = await prisma.saleOrder.create({
      data: {
        number,
        ...rest,
        contactId: contactId ?? null,
        customerEmail: rest.customerEmail || null,
        customerAddress: rest.customerAddress || null,
        paymentTerms: rest.paymentTerms || null,
        notes: rest.notes || null,
        clientOrderRef: rest.clientOrderRef || null,
        dateOrder: dateOrder ? new Date(dateOrder) : new Date(),
        validityDate: validityDate ? new Date(validityDate) : null,
        ...totals,
        userId: session.user.id,
        lines: {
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
        },
      },
      include: {
        lines: { orderBy: { sequence: 'asc' } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    console.error('POST /api/sales error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
