import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, ContactCreateSchema } from '@/lib/validate';

/**
 * GET /api/contacts — List contacts with filters
 * Query params: type, isCustomer, isSupplier, parentId, search, limit, offset
 * Follows Odoo view_res_partner_filter search pattern
 */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const url = req.nextUrl;
    const type = url.searchParams.get('type');
    const isCustomer = url.searchParams.get('isCustomer');
    const isSupplier = url.searchParams.get('isSupplier');
    const parentId = url.searchParams.get('parentId');
    const search = url.searchParams.get('search');
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '200'), 500);
    const offset = parseInt(url.searchParams.get('offset') || '0');

    const where: Record<string, unknown> = { active: true };
    if (type) where.type = type;
    if (isCustomer === 'true') where.isCustomer = true;
    if (isSupplier === 'true') where.isSupplier = true;
    if (parentId) where.parentId = parentId;

    // Odoo search filter: name OR email OR ref OR vat
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
        { ref: { contains: search } },
        { vatNumber: { contains: search } },
        { city: { contains: search } },
      ];
    }

    const [contacts, total] = await Promise.all([
      prisma.contact.findMany({
        where,
        include: {
          parent: { select: { id: true, name: true } },
          _count: { select: { children: true } },
        },
        orderBy: [{ name: 'asc' }, { createdAt: 'desc' }],
        take: limit,
        skip: offset,
      }),
      prisma.contact.count({ where }),
    ]);

    return NextResponse.json({ contacts, total });
  } catch (error) {
    console.error('[CONTACTS_GET]', error);
    return NextResponse.json({ error: 'Fout bij ophalen contacten' }, { status: 500 });
  }
}

/**
 * POST /api/contacts — Create a new contact
 * Follows Odoo res.partner create pattern
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = parseBody(ContactCreateSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const data = parsed.data;
    const isCompany = (data.type ?? 'person') === 'company';

    // If parentId is set, verify it exists and is a company
    if (data.parentId) {
      const parentContact = await prisma.contact.findUnique({
        where: { id: data.parentId },
      });
      if (!parentContact) {
        return NextResponse.json({ error: 'Bedrijf niet gevonden' }, { status: 404 });
      }
      if (!parentContact.isCompany) {
        return NextResponse.json({ error: 'Alleen bedrijven kunnen als parent worden gebruikt' }, { status: 400 });
      }
    }

    const contact = await prisma.contact.create({
      data: {
        name: data.name,
        type: data.type ?? 'person',
        isCompany,
        title: data.title ?? null,
        jobTitle: data.jobTitle ?? null,
        email: data.email ?? null,
        phone: data.phone ?? null,
        mobile: data.mobile ?? null,
        website: data.website ?? null,
        street: data.street ?? null,
        street2: data.street2 ?? null,
        city: data.city ?? null,
        zip: data.zip ?? null,
        state: data.state ?? null,
        country: data.country ?? null,
        vatNumber: data.vatNumber ?? null,
        companyRegistry: data.companyRegistry ?? null,
        ref: data.ref ?? null,
        isCustomer: data.isCustomer ?? false,
        isSupplier: data.isSupplier ?? false,
        tags: data.tags ?? '',
        parentId: data.parentId ?? null,
        notes: data.notes ?? null,
        avatar: data.avatar ?? null,
        userId: session.user.id,
      },
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { children: true } },
      },
    });

    return NextResponse.json(contact, { status: 201 });
  } catch (error) {
    console.error('[CONTACTS_POST]', error);
    return NextResponse.json({ error: 'Fout bij aanmaken contact' }, { status: 500 });
  }
}
