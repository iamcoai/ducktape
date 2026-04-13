import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseBody, CrmLeadQuotationSchema } from '@/lib/validate';
import { resolveContact } from '@/lib/contact-sync';
import { calculateSaleOrderTotals, generateSaleOrderNumber } from '@/lib/sales';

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
    const parsed = parseBody(CrmLeadQuotationSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const lead = await prisma.crmLead.findUnique({
      where: { id },
      include: { stage: true },
    });

    if (!lead) {
      return NextResponse.json({ error: 'Lead niet gevonden' }, { status: 404 });
    }

    const customerName = parsed.data.customerName || lead.partnerName || lead.contactName || lead.name;
    const customerEmail = parsed.data.customerEmail || lead.email || null;
    const customerAddress =
      parsed.data.customerAddress ||
      [lead.street, lead.street2, lead.zip, lead.city, lead.state, lead.country]
        .filter(Boolean)
        .join(', ') ||
      null;

    const quantity = parsed.data.quantity ?? 1;
    const unitPrice =
      parsed.data.unitPrice ??
      (lead.expectedRevenue > 0 ? lead.expectedRevenue : 0);
    const taxPercent = parsed.data.taxPercent ?? 21;
    const discount = parsed.data.discount ?? 0;

    const number = await generateSaleOrderNumber();
    const totals = calculateSaleOrderTotals([{ quantity, unitPrice, taxPercent, discount }]);

    let contactId = lead.contactId;
    if (!contactId && customerName) {
      try {
        contactId = await resolveContact({
          name: customerName,
          email: customerEmail,
          phone: lead.phone,
          userId: lead.userId,
          isCustomer: true,
        });
      } catch (error) {
        console.warn('[CRM_QUOTATION] resolveContact failed:', error);
      }
    }

    const quoteStage = await prisma.crmStage.findFirst({
      where: {
        OR: [
          { name: { contains: 'offerte' } },
          { name: { contains: 'quote' } },
          { name: { contains: 'proposal' } },
        ],
      },
      orderBy: { sequence: 'asc' },
    });

    const [order, updatedLead] = await prisma.$transaction(async (tx) => {
      const createdOrder = await tx.saleOrder.create({
        data: {
          number,
          contactId: contactId ?? null,
          customerName,
          customerEmail,
          customerAddress,
          status: 'draft',
          dateOrder: new Date(),
          validityDate: parsed.data.validityDate ? new Date(parsed.data.validityDate) : null,
          paymentTerms: parsed.data.paymentTerms || null,
          notes: parsed.data.notes || lead.description || null,
          clientOrderRef: parsed.data.clientOrderRef || lead.name,
          userId: lead.userId,
          ...totals,
          lines: {
            create: [
              {
                productName: lead.name,
                description: parsed.data.lineDescription || lead.description || null,
                quantity,
                unitPrice,
                taxPercent,
                discount,
                subtotal: Math.round(quantity * unitPrice * (1 - discount / 100) * 100) / 100,
                sequence: 10,
              },
            ],
          },
        },
        include: {
          lines: { orderBy: { sequence: 'asc' } },
          user: { select: { id: true, name: true, email: true } },
        },
      });

      const crmLead = await tx.crmLead.update({
        where: { id: lead.id },
        data: {
          type: 'opportunity',
          stageId: quoteStage?.id ?? lead.stageId,
          dateLastActivity: new Date(),
          dateOpen: lead.dateOpen ?? new Date(),
          probability: Math.max(lead.probability, 50),
          contactId: contactId ?? lead.contactId,
        },
        include: {
          stage: true,
          lostReason: true,
          activities: { orderBy: { dueDate: 'asc' } },
          _count: { select: { activities: true } },
        },
      });

      return [createdOrder, crmLead] as const;
    });

    const owner = await prisma.user.findUnique({
      where: { id: updatedLead.userId },
      select: { id: true, name: true, email: true, role: true },
    });

    return NextResponse.json({ order, lead: { ...updatedLead, owner } }, { status: 201 });
  } catch (error) {
    console.error('[CRM_QUOTATION_POST]', error);
    return NextResponse.json({ error: 'Fout bij aanmaken offerte' }, { status: 500 });
  }
}
