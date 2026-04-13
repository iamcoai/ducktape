import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { z } from 'zod';
import { parseBody } from '@/lib/validate';

/**
 * CRM attribute registry — list and create column definitions for the
 * schemaless spreadsheet. System attributes map to native fields on the
 * underlying record model; custom attributes store values in
 * CrmAttributeValue.
 */

const ATTR_TYPES = [
  'text',
  'number',
  'checkbox',
  'date',
  'rating',
  'timestamp',
  'select',
  'multi_select',
  'currency',
  'record',
  'user',
  'status',
  'location',
  'phone_number',
  'url',
] as const;

const AttributeCreateSchema = z.object({
  objectType: z.enum(['company', 'person', 'deal']),
  name: z.string().trim().min(1).max(60),
  type: z.enum(ATTR_TYPES),
  description: z.string().trim().max(200).optional().nullable(),
  icon: z.string().trim().max(40).optional().nullable(),
  options: z.record(z.unknown()).optional().nullable(),
  aiConfig: z
    .object({
      mode: z.enum(['web_research', 'completion', 'summary', 'classification']),
      prompt: z.string().max(2000).optional(),
    })
    .optional()
    .nullable(),
});

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const objectType = req.nextUrl.searchParams.get('object') ?? undefined;

  const attributes = await prisma.crmAttribute.findMany({
    where: objectType ? { objectType } : undefined,
    orderBy: [{ sequence: 'asc' }, { createdAt: 'asc' }],
  });

  return NextResponse.json({ attributes });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const parsed = parseBody(AttributeCreateSchema, await req.json());
  if (!parsed.success) return parsed.response;
  const data = parsed.data;

  // Derive a stable slug, suffixing with a counter if the base collides
  const base = slugify(data.name);
  let slug = base;
  let suffix = 1;
  while (
    await prisma.crmAttribute.findUnique({
      where: { objectType_slug: { objectType: data.objectType, slug } },
    })
  ) {
    suffix += 1;
    slug = `${base}_${suffix}`;
  }

  // Place new columns at the end of the sequence
  const maxSeq = await prisma.crmAttribute.aggregate({
    where: { objectType: data.objectType },
    _max: { sequence: true },
  });

  const attribute = await prisma.crmAttribute.create({
    data: {
      objectType: data.objectType,
      slug,
      name: data.name,
      type: data.type,
      description: data.description ?? null,
      icon: data.icon ?? null,
      isSystem: false,
      systemField: null,
      options: data.options ? JSON.stringify(data.options) : null,
      aiConfig: data.aiConfig ? JSON.stringify(data.aiConfig) : null,
      sequence: (maxSeq._max.sequence ?? 0) + 10,
      createdById: session.user.id,
    },
  });

  return NextResponse.json(attribute, { status: 201 });
}
