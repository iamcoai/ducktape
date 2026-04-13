import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ companyId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { companyId } = await params;
  const labels = await prisma.issueLabel.findMany({
    where: { companyId },
    orderBy: { name: 'asc' },
  });

  return NextResponse.json(
    labels.map((label) => ({
      id: label.id,
      companyId: label.companyId ?? null,
      name: label.name,
      color: label.color,
      createdAt: label.createdAt.toISOString(),
      updatedAt: label.updatedAt.toISOString(),
    }))
  );
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ companyId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { companyId } = await params;
  const body = await req.json();

  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const color = typeof body?.color === 'string' ? body.color.trim() : '';
  if (!name || !color) {
    return NextResponse.json({ error: 'Name and color are required' }, { status: 400 });
  }

  const label = await prisma.issueLabel.create({
    data: {
      companyId,
      name,
      color,
    },
  });

  return NextResponse.json(
    {
      id: label.id,
      companyId: label.companyId ?? null,
      name: label.name,
      color: label.color,
      createdAt: label.createdAt.toISOString(),
      updatedAt: label.updatedAt.toISOString(),
    },
    { status: 201 }
  );
}
