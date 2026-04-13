import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { z } from 'zod';
import { parseBody } from '@/lib/validate';

/**
 * PATCH / DELETE a single CRM attribute. System attributes cannot be
 * deleted but their label, sequence and AI config can still be updated.
 */

const AttributeUpdateSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  description: z.string().trim().max(200).optional().nullable(),
  icon: z.string().trim().max(40).optional().nullable(),
  sequence: z.number().int().optional(),
  options: z.record(z.unknown()).optional().nullable(),
  aiConfig: z
    .object({
      mode: z.enum(['web_research', 'completion', 'summary', 'classification']),
      prompt: z.string().max(2000).optional(),
    })
    .optional()
    .nullable(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const attr = await prisma.crmAttribute.findUnique({ where: { id } });
  if (!attr) return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });

  const parsed = parseBody(AttributeUpdateSchema, await req.json());
  if (!parsed.success) return parsed.response;
  const data = parsed.data;

  const updated = await prisma.crmAttribute.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.icon !== undefined ? { icon: data.icon } : {}),
      ...(data.sequence !== undefined ? { sequence: data.sequence } : {}),
      ...(data.options !== undefined
        ? { options: data.options ? JSON.stringify(data.options) : null }
        : {}),
      ...(data.aiConfig !== undefined
        ? { aiConfig: data.aiConfig ? JSON.stringify(data.aiConfig) : null }
        : {}),
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const attr = await prisma.crmAttribute.findUnique({ where: { id } });
  if (!attr) return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });
  if (attr.isSystem) {
    return NextResponse.json(
      { error: 'Systeemkolommen kunnen niet worden verwijderd' },
      { status: 400 }
    );
  }

  await prisma.crmAttribute.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
