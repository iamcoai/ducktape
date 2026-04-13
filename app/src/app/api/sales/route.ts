import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, SaleOrderCreateSchema } from '@/lib/validate';
import { resolveContact } from '@/lib/contact-sync';
import { calculateSaleOrderTotals, generateSaleOrderNumber } from '@/lib/sales';

/* ------------------------------------------------------------------ */
/*  GET  /api/sales — list all sale orders                            */
/*  Sale order list with search and filters                           */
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

    // Non-admins only see their own orders.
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
/*  Create a sale order and its line items                            */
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

    const { lines, dateOrder, validityDate, contactId: explicitContactId, projectId, ...rest } = parsed.data;
    const totals = calculateSaleOrderTotals(lines);
    const number = await generateSaleOrderNumber();

    // Many2one wins. Otherwise auto-resolve from the customer name.
    let contactId: string | null = explicitContactId ?? null;
    if (contactId) {
      const partner = await prisma.contact.findUnique({ where: { id: contactId } });
      if (!partner) {
        return NextResponse.json({ error: 'Contact niet gevonden' }, { status: 404 });
      }
      // Backfill display fields
      if (!rest.customerName) rest.customerName = partner.name;
      if (!rest.customerEmail && partner.email) rest.customerEmail = partner.email;
    } else if (rest.customerName) {
      try {
        contactId = (await resolveContact({
          name: rest.customerName,
          email: rest.customerEmail,
          userId: session.user.id,
          isCustomer: true,
        })) ?? null;
      } catch (e) {
        console.warn('[SALES_POST] resolveContact failed:', e);
      }
    }

    const order = await prisma.saleOrder.create({
      data: {
        number,
        ...rest,
        contactId,
        projectId: projectId ?? null,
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
