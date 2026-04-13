import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const existing = await prisma.issueLabel.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: 'Label not found' }, { status: 404 });

  await prisma.issueLabel.delete({ where: { id } });
  return NextResponse.json({
    id: existing.id,
    companyId: existing.companyId ?? null,
    name: existing.name,
    color: existing.color,
    createdAt: existing.createdAt.toISOString(),
    updatedAt: existing.updatedAt.toISOString(),
  });
}
