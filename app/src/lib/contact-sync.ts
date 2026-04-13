/**
 * Central contact resolution for shared business records.
 *
 * When creating a CRM lead, invoice, or order with a name/email,
 * auto-find or create the matching Contact record.
 * Denormalized fields (customerName, contactName, etc.) stay on the entity
 * for quick display — the contactId links back to the canonical record.
 */

import { prisma } from '@/lib/prisma';

/* ------------------------------------------------------------------ */
/*  resolveContact — find-or-create Contact by email (or name)        */
/* ------------------------------------------------------------------ */

export async function resolveContact(params: {
  name: string;
  email?: string | null;
  phone?: string | null;
  userId: string;
  isCustomer?: boolean;
  isSupplier?: boolean;
}): Promise<string> {
  const { name, email, phone, userId, isCustomer, isSupplier } = params;

  // 1. Try to find by email first (most reliable identifier)
  if (email) {
    const existing = await prisma.contact.findFirst({
      where: { email, active: true },
      select: { id: true },
    });
    if (existing) {
      // Update flags if needed
      if (isCustomer || isSupplier) {
        await prisma.contact.update({
          where: { id: existing.id },
          data: {
            ...(isCustomer && { isCustomer: true }),
            ...(isSupplier && { isSupplier: true }),
          },
        });
      }
      return existing.id;
    }
  }

  // 2. Try to find by exact name match (fallback when no email)
  if (!email) {
    const byName = await prisma.contact.findFirst({
      where: { name, active: true, userId },
      select: { id: true },
    });
    if (byName) {
      if (isCustomer || isSupplier) {
        await prisma.contact.update({
          where: { id: byName.id },
          data: {
            ...(isCustomer && { isCustomer: true }),
            ...(isSupplier && { isSupplier: true }),
          },
        });
      }
      return byName.id;
    }
  }

  // 3. Create new contact
  const contact = await prisma.contact.create({
    data: {
      name,
      email: email || undefined,
      phone: phone || undefined,
      isCustomer: isCustomer ?? false,
      isSupplier: isSupplier ?? false,
      userId,
    },
  });

  return contact.id;
}

/* ------------------------------------------------------------------ */
/*  syncContactToEntities — push updated name/email to linked records */
/* ------------------------------------------------------------------ */

export async function syncContactToEntities(contactId: string): Promise<void> {
  const contact = await prisma.contact.findUnique({
    where: { id: contactId },
    select: { id: true, name: true, email: true, phone: true, mobile: true },
  });
  if (!contact) return;

  // Update all linked CRM leads
  await prisma.crmLead.updateMany({
    where: { contactId },
    data: {
      contactName: contact.name,
      email: contact.email,
      phone: contact.phone,
      mobile: contact.mobile,
    },
  });

  // Update all linked invoices
  await prisma.invoice.updateMany({
    where: { contactId },
    data: {
      customerName: contact.name,
      customerEmail: contact.email,
    },
  });

  // Update all linked sale orders
  await prisma.saleOrder.updateMany({
    where: { contactId },
    data: {
      customerName: contact.name,
      customerEmail: contact.email,
    },
  });

  // Update all linked web orders
  await prisma.webOrder.updateMany({
    where: { contactId },
    data: {
      customerName: contact.name,
      customerEmail: contact.email,
      customerPhone: contact.phone,
    },
  });

  // Update all linked POS orders
  await prisma.posOrder.updateMany({
    where: { contactId },
    data: {
      customerName: contact.name,
    },
  });
}

/* ------------------------------------------------------------------ */
/*  getContactActivity — 360-view across all apps                     */
/* ------------------------------------------------------------------ */

export async function getContactActivity(contactId: string): Promise<{
  leads: Array<{ id: string; name: string; stage: string; revenue: number; wonStatus: string }>;
  invoices: Array<{ id: string; number: string; amount: number; status: string }>;
  saleOrders: Array<{ id: string; number: string; amount: number; status: string }>;
  webOrders: Array<{ id: string; orderNumber: string; amount: number; status: string }>;
  posOrders: Array<{ id: string; number: string; amount: number; status: string }>;
}> {
  const [leads, invoices, saleOrders, webOrders, posOrders] = await Promise.all([
    prisma.crmLead.findMany({
      where: { contactId },
      select: {
        id: true,
        name: true,
        expectedRevenue: true,
        wonStatus: true,
        stage: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.invoice.findMany({
      where: { contactId },
      select: {
        id: true,
        number: true,
        amountTotal: true,
        status: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.saleOrder.findMany({
      where: { contactId },
      select: {
        id: true,
        number: true,
        amountTotal: true,
        status: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.webOrder.findMany({
      where: { contactId },
      select: {
        id: true,
        orderNumber: true,
        totalAmount: true,
        status: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.posOrder.findMany({
      where: { contactId },
      select: {
        id: true,
        number: true,
        amountTotal: true,
        status: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
  ]);

  return {
    leads: leads.map((l) => ({
      id: l.id,
      name: l.name,
      stage: l.stage.name,
      revenue: l.expectedRevenue,
      wonStatus: l.wonStatus,
    })),
    invoices: invoices.map((i) => ({
      id: i.id,
      number: i.number,
      amount: i.amountTotal,
      status: i.status,
    })),
    saleOrders: saleOrders.map((o) => ({
      id: o.id,
      number: o.number,
      amount: o.amountTotal,
      status: o.status,
    })),
    webOrders: webOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      amount: o.totalAmount,
      status: o.status,
    })),
    posOrders: posOrders.map((o) => ({
      id: o.id,
      number: o.number,
      amount: o.amountTotal,
      status: o.status,
    })),
  };
}
