/**
 * GET /api/projects/[id]/invoices — list all invoices linked to a project
 *
 * Backed by Invoice.projectId (added in Stage 0). Used by the project detail
 * "Klant & Facturen" tab.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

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
    const invoices = await prisma.invoice.findMany({
      where: { projectId: id },
      orderBy: [{ date: 'desc' }],
      include: {
        contact: { select: { id: true, name: true, email: true } },
        payments: { select: { amount: true, date: true, status: true } },
      },
    });
    const totals = invoices.reduce(
      (acc, inv) => {
        acc.total += inv.amountTotal;
        if (inv.status === 'paid') acc.paid += inv.amountTotal;
        if (inv.status === 'posted') acc.outstanding += inv.amountTotal;
        return acc;
      },
      { total: 0, paid: 0, outstanding: 0 }
    );
    return NextResponse.json({ invoices, totals });
  } catch (err) {
    console.error('[projects/invoices GET]', err);
    return NextResponse.json(
      { error: 'Failed to load project invoices' },
      { status: 500 }
    );
  }
}
