import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const offset = parseInt(searchParams.get('offset') || '0', 10);

  const notifications = await prisma.notification.findMany({
    where: { userId: session.user.id },
    orderBy: [{ read: 'asc' }, { createdAt: 'desc' }],
    take: limit,
    skip: offset,
  });

  return NextResponse.json(notifications);
}
