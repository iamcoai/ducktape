/**
 * GET /api/contacts/[id]/related
 *
 * Returns in one call everything that references this contact:
 *   - projects       (Project.contactId)
 *   - crmLeads       (CrmLead.contactId)
 *   - invoices       (Invoice.contactId)
 *   - saleOrders     (SaleOrder.contactId)
 *   - totals         (counts + monetary sums)
 *
 * Used by the contact detail "Projects / Leads / Sales / Facturen" tabs.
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
    const contact = await prisma.contact.findUnique({ where: { id } });
    if (!contact) {
      return NextResponse.json({ error: 'Contact niet gevonden' }, { status: 404 });
    }

    const [projects, crmLeads, invoices, saleOrders] = await Promise.all([
      prisma.project.findMany({
        where: { contactId: id },
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          name: true,
          prefix: true,
          color: true,
          status: true,
          description: true,
          updatedAt: true,
        },
      }),
      prisma.crmLead.findMany({
        where: { contactId: id },
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          name: true,
          expectedRevenue: true,
          probability: true,
          stageId: true,
          stage: { select: { id: true, name: true, color: true, isWon: true } },
          updatedAt: true,
        },
      }),
      prisma.invoice.findMany({
        where: { contactId: id },
        orderBy: { date: 'desc' },
        select: {
          id: true,
          number: true,
          status: true,
          type: true,
          date: true,
          dueDate: true,
          amountTotal: true,
          projectId: true,
          project: { select: { id: true, name: true, prefix: true } },
        },
      }),
      prisma.saleOrder.findMany({
        where: { contactId: id },
        orderBy: { dateOrder: 'desc' },
        select: {
          id: true,
          number: true,
          status: true,
          dateOrder: true,
          amountTotal: true,
          projectId: true,
          project: { select: { id: true, name: true, prefix: true } },
        },
      }),
    ]);

    const totals = {
      projects: projects.length,
      crmLeads: crmLeads.length,
      invoices: invoices.length,
      saleOrders: saleOrders.length,
      invoiceTotal: invoices.reduce((s, i) => s + i.amountTotal, 0),
      invoicePaid: invoices
        .filter((i) => i.status === 'paid')
        .reduce((s, i) => s + i.amountTotal, 0),
      invoiceOutstanding: invoices
        .filter((i) => i.status === 'posted')
        .reduce((s, i) => s + i.amountTotal, 0),
      saleTotal: saleOrders.reduce((s, o) => s + o.amountTotal, 0),
      leadPipelineValue: crmLeads
        .filter((l) => !l.stage.isWon)
        .reduce((s, l) => s + l.expectedRevenue, 0),
    };

    return NextResponse.json({ contact, projects, crmLeads, invoices, saleOrders, totals });
  } catch (err) {
    console.error('[contacts/related GET]', err);
    return NextResponse.json(
      { error: 'Failed to load related records' },
      { status: 500 }
    );
  }
}
