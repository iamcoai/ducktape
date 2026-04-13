import { NextRequest, NextResponse } from 'next/server';
import { randomBytes, createHash } from 'crypto';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * GET  /api/auth/tokens — list user's personal access tokens (prefix only, no full token)
 * POST /api/auth/tokens — create a new token (returns full token ONCE)
 */

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const tokens = await prisma.personalAccessToken.findMany({
    where: { userId: session.user.id, revokedAt: null },
    select: { id: true, name: true, prefix: true, scopes: true, lastUsedAt: true, expiresAt: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json(tokens);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const name = String(body.name || 'API Token').slice(0, 100);
  const scopes = String(body.scopes || '*');
  const expiresInDays = body.expiresInDays ? Number(body.expiresInDays) : null;

  // Generate token: sf_pat_ + 32 random bytes (hex)
  const rawToken = `sf_pat_${randomBytes(32).toString('hex')}`;
  const prefix = rawToken.slice(0, 15); // "sf_pat_" + 8 hex chars
  const hash = createHash('sha256').update(rawToken).digest('hex');

  const expiresAt = expiresInDays
    ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
    : null;

  const token = await prisma.personalAccessToken.create({
    data: {
      userId: session.user.id,
      name,
      prefix,
      hash,
      scopes,
      expiresAt,
    },
  });

  // Return the full token ONCE — it cannot be retrieved again
  return NextResponse.json({
    id: token.id,
    name: token.name,
    token: rawToken, // Only returned at creation time
    prefix: token.prefix,
    scopes: token.scopes,
    expiresAt: token.expiresAt,
    createdAt: token.createdAt,
  }, { status: 201 });
}
