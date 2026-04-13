import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { packValue } from '@/lib/crm/attribute-values';

/**
 * PATCH /api/crm/companies/[id]/cell
 *
 * Body: { attributeId: string, value: unknown }
 *
 * Routes the write to either a native Contact column (system attribute)
 * or a CrmAttributeValue row (custom attribute). Returns the updated
 * serialized value so the optimistic UI can confirm.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: recordId } = await params;
  const body = (await req.json()) as { attributeId?: string; value?: unknown };
  if (!body.attributeId) {
    return NextResponse.json({ error: 'attributeId verplicht' }, { status: 400 });
  }

  const attr = await prisma.crmAttribute.findUnique({ where: { id: body.attributeId } });
  if (!attr) return NextResponse.json({ error: 'Attribute niet gevonden' }, { status: 404 });

  const contact = await prisma.contact.findUnique({ where: { id: recordId } });
  if (!contact) return NextResponse.json({ error: 'Bedrijf niet gevonden' }, { status: 404 });

  if (attr.isSystem) {
    const field = attr.systemField;
    if (!field) {
      return NextResponse.json({ error: 'Systeemkolom mist systemField' }, { status: 500 });
    }
    // Whitelist of writable native columns on Contact. Keeps us safe from
    // arbitrary updates sneaking in via the attribute registry.
    const WRITABLE = new Set([
      'name',
      'description',
      'logoUrl',
      'linkedin',
      'twitter',
      'twitterFollowerCount',
      'domains',
      'foundationDate',
      'estimatedArr',
      'fundingRaised',
      'country',
      'city',
      'street',
      'zip',
      'state',
      'website',
      'email',
      'phone',
      'connectionStrength',
    ]);
    if (!WRITABLE.has(field)) {
      return NextResponse.json(
        { error: `Systeemveld ${field} niet bewerkbaar` },
        { status: 400 }
      );
    }

    const raw = body.value;
    let coerced: unknown = raw;

    switch (attr.type) {
      case 'number':
      case 'currency':
      case 'rating':
        coerced = raw === null || raw === '' ? null : Number(raw);
        if (coerced !== null && Number.isNaN(coerced as number)) {
          return NextResponse.json({ error: 'Ongeldig getal' }, { status: 400 });
        }
        break;
      case 'date':
      case 'timestamp': {
        if (raw === null || raw === '') {
          coerced = null;
        } else {
          const d = new Date(String(raw));
          if (Number.isNaN(d.getTime())) {
            return NextResponse.json({ error: 'Ongeldige datum' }, { status: 400 });
          }
          coerced = d;
        }
        break;
      }
      case 'multi_select':
        // Domains stored as JSON array string
        coerced = raw === null ? null : JSON.stringify(raw ?? []);
        break;
      case 'checkbox':
        coerced = Boolean(raw);
        break;
      default:
        coerced = raw === null || raw === '' ? null : String(raw);
    }

    await prisma.contact.update({
      where: { id: recordId },
      data: { [field]: coerced } as Record<string, unknown>,
    });
    return NextResponse.json({ ok: true, value: raw });
  }

  // Custom attribute → upsert into CrmAttributeValue
  const packed = packValue(attr, body.value);
  await prisma.crmAttributeValue.upsert({
    where: {
      attributeId_recordType_recordId: {
        attributeId: attr.id,
        recordType: 'contact',
        recordId,
      },
    },
    create: {
      attributeId: attr.id,
      recordType: 'contact',
      recordId,
      ...packed,
    },
    update: packed,
  });

  return NextResponse.json({ ok: true, value: body.value });
}
