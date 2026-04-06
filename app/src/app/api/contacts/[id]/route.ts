import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, ContactUpdateSchema } from '@/lib/validate';
import { getContactActivity, syncContactToEntities } from '@/lib/contact-sync';

/**
 * GET /api/contacts/[id] — Get single contact with children
 * Follows Odoo view_partner_form — includes child_ids
 */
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

    const contact = await prisma.contact.findUnique({
      where: { id },
      include: {
        parent: { select: { id: true, name: true, email: true, phone: true } },
        children: {
          where: { active: true },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            mobile: true,
            jobTitle: true,
            type: true,
            isCompany: true,
            avatar: true,
            city: true,
            country: true,
          },
          orderBy: { name: 'asc' },
        },
      },
    });

    if (!contact) {
      return NextResponse.json({ error: 'Contact niet gevonden' }, { status: 404 });
    }

    // Include activity from all linked apps (360-view)
    const activity = await getContactActivity(id);

    return NextResponse.json({ ...contact, activity });
  } catch (error) {
    console.error('[CONTACT_GET]', error);
    return NextResponse.json({ error: 'Fout bij ophalen contact' }, { status: 500 });
  }
}

/**
 * PATCH /api/contacts/[id] — Update a contact
 */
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

    const existing = await prisma.contact.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Contact niet gevonden' }, { status: 404 });
    }

    const parsed = parseBody(ContactUpdateSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const data = parsed.data;

    // Sync isCompany with type
    const updateData: Record<string, unknown> = { ...data };
    if (data.type) {
      updateData.isCompany = data.type === 'company';
    }

    // Validate parentId if changed
    if (data.parentId) {
      if (data.parentId === id) {
        return NextResponse.json({ error: 'Contact kan niet zijn eigen parent zijn' }, { status: 400 });
      }
      const parentContact = await prisma.contact.findUnique({ where: { id: data.parentId } });
      if (!parentContact || !parentContact.isCompany) {
        return NextResponse.json({ error: 'Ongeldig bedrijf als parent' }, { status: 400 });
      }
    }

    const contact = await prisma.contact.update({
      where: { id },
      data: updateData,
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { children: true } },
      },
    });

    // Sync denormalized fields to all linked entities (name, email, phone changes)
    if (data.name || data.email || data.phone || data.mobile) {
      syncContactToEntities(id).catch((e) =>
        console.warn('[CONTACT_PATCH] syncContactToEntities failed:', e)
      );
    }

    return NextResponse.json(contact);
  } catch (error) {
    console.error('[CONTACT_PATCH]', error);
    return NextResponse.json({ error: 'Fout bij bijwerken contact' }, { status: 500 });
  }
}

/**
 * DELETE /api/contacts/[id] — Archive a contact (soft delete, Odoo style)
 */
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

    const existing = await prisma.contact.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Contact niet gevonden' }, { status: 404 });
    }

    // Soft delete — set active to false (Odoo archive pattern)
    await prisma.contact.update({
      where: { id },
      data: { active: false },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[CONTACT_DELETE]', error);
    return NextResponse.json({ error: 'Fout bij archiveren contact' }, { status: 500 });
  }
}
