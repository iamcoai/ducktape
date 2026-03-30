import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const { canAccessKnowledge } = await req.json();

    const updated = await prisma.user.update({
      where: { id },
      data: { canAccessKnowledge },
      select: { id: true, name: true, email: true, canAccessKnowledge: true },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Permission update error:', error);
    return NextResponse.json({ error: 'Failed to update permission' }, { status: 500 });
  }
}
