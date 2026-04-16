/**
 * GET /api/portrait-studio/identity — list all CharacterIdentity rows
 * (used by the Character Creator overlap-check panel).
 */
import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user.role !== 'ADMIN')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const rows = await prisma.characterIdentity.findMany({
    orderBy: { displayName: 'asc' },
    select: {
      id: true,
      characterId: true,
      displayName: true,
      role: true,
      department: true,
      silhouetteType: true,
      hairUniqueness: true,
      outfitUniqueness: true,
      objectUniqueness: true,
      mustNotOverlapWith: true,
      roleObjectName: true,
      roleObjectVariant: true,
      signaturePalettePrimary: true,
      signaturePaletteSecondary: true,
      signaturePaletteAccent: true,
      styleLockVersion: true,
      updatedAt: true,
    },
  });
  return NextResponse.json({ identities: rows });
}
