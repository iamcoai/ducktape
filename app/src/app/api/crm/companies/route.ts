import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import {
  readSystemValue,
  unpackValue,
} from '@/lib/crm/attribute-values';

/**
 * GET /api/crm/companies?viewId=...
 *
 * Returns companies as flat rows where each row contains:
 *   - id
 *   - primary display (name, logo)
 *   - values: Record<attributeSlug, unknown>
 *
 * The flat shape lets the spreadsheet UI render dynamic columns without
 * having to know whether an attribute is a system field on Contact or a
 * custom value in CrmAttributeValue.
 */
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = req.nextUrl;
  const search = url.searchParams.get('search') ?? '';
  const limit = Math.min(parseInt(url.searchParams.get('limit') ?? '200'), 500);

  // Load all company attributes once — used for both shaping rows and returning to the client
  const attributes = await prisma.crmAttribute.findMany({
    where: { objectType: 'company' },
    orderBy: [{ sequence: 'asc' }, { createdAt: 'asc' }],
  });

  // Contacts filtered to the "company" object type
  const where: Record<string, unknown> = { isCompany: true, active: true };
  if (search.trim()) {
    where.OR = [
      { name: { contains: search.trim() } },
      { description: { contains: search.trim() } },
      { twitter: { contains: search.trim() } },
      { linkedin: { contains: search.trim() } },
      { country: { contains: search.trim() } },
      { city: { contains: search.trim() } },
    ];
  }

  const contacts = await prisma.contact.findMany({
    where,
    take: limit,
    orderBy: [{ updatedAt: 'desc' }],
  });

  // Bulk fetch custom attribute values for the page
  const ids = contacts.map((c) => c.id);
  const values = ids.length
    ? await prisma.crmAttributeValue.findMany({
        where: {
          recordType: 'contact',
          recordId: { in: ids },
          attribute: { objectType: 'company', isSystem: false },
        },
        include: { attribute: true },
      })
    : [];

  const valuesByRecord = new Map<string, Map<string, typeof values[number]>>();
  for (const v of values) {
    const bucket = valuesByRecord.get(v.recordId) ?? new Map();
    bucket.set(v.attributeId, v);
    valuesByRecord.set(v.recordId, bucket);
  }

  const rows = contacts.map((c) => {
    const rec = c as unknown as Record<string, unknown>;
    const bucket = valuesByRecord.get(c.id);
    const valueMap: Record<string, unknown> = {};
    for (const attr of attributes) {
      if (attr.isSystem) {
        valueMap[attr.slug] = readSystemValue(attr, rec);
      } else {
        valueMap[attr.slug] = unpackValue(attr, bucket?.get(attr.id));
      }
    }
    return {
      id: c.id,
      name: c.name,
      logoUrl: c.logoUrl ?? c.avatar ?? null,
      values: valueMap,
    };
  });

  return NextResponse.json({ rows, attributes });
}
