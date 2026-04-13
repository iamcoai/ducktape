import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * DELETE /api/auth/tokens/[id] — revoke a personal access token
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;

  const token = await prisma.personalAccessToken.findUnique({ where: { id } });
  if (!token || token.userId !== session.user.id) {
    return NextResponse.json({ error: 'Token niet gevonden' }, { status: 404 });
  }

  await prisma.personalAccessToken.update({
    where: { id },
    data: { revokedAt: new Date() },
  });

  return NextResponse.json({ revoked: true });
}
