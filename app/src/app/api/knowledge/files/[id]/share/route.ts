/**
 * POST   /api/knowledge/files/[id]/share — create a share
 * GET    /api/knowledge/files/[id]/share — list shares for a file
 * DELETE /api/knowledge/files/[id]/share?shareId=... — revoke a share
 *
 * Adopted pattern from myDrive's makePublic / makeOneTimePublic / removeLink
 * (mydrive-reference/backend/controllers/file-controller.ts:112,129).
 *
 * Differences from myDrive:
 *  - We use a random URL-safe token instead of a JWT-in-metadata field.
 *  - We support three share types: "link" (anyone with link), "one-time"
 *    (single-use), and "user" (target a specific User row).
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import crypto from 'node:crypto';

const VALID_TYPES = new Set(['link', 'one-time', 'user']);

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN' && !session.user.canAccessKnowledge) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const file = await prisma.knowledgeFile.findUnique({ where: { id } });
    if (!file || file.deletedAt) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = (await req.json().catch(() => ({}))) as {
      type?: string;
      sharedWithUserId?: string;
      expiresInMinutes?: number;
      password?: string;
    };
    const type = body.type ?? 'link';
    if (!VALID_TYPES.has(type)) {
      return NextResponse.json(
        { error: `type must be one of: ${[...VALID_TYPES].join(', ')}` },
        { status: 400 }
      );
    }
    if (type === 'user' && !body.sharedWithUserId) {
      return NextResponse.json(
        { error: 'sharedWithUserId is required for type=user' },
        { status: 400 }
      );
    }

    const token = crypto.randomBytes(24).toString('base64url');
    const expiresAt =
      body.expiresInMinutes && body.expiresInMinutes > 0
        ? new Date(Date.now() + body.expiresInMinutes * 60_000)
        : null;
    const passwordHash = body.password
      ? crypto.createHash('sha256').update(body.password).digest('hex')
      : null;

    const share = await prisma.knowledgeShare.create({
      data: {
        fileId: id,
        type,
        token,
        passwordHash,
        expiresAt,
        oneTime: type === 'one-time',
        sharedWithUserId: type === 'user' ? body.sharedWithUserId! : null,
        createdById: session.user.id,
      },
    });

    return NextResponse.json(
      {
        ...share,
        shareUrl: `/api/knowledge/share/${share.token}`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[knowledge/share POST] error:', error);
    return NextResponse.json({ error: 'Failed to create share' }, { status: 500 });
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;
    const shares = await prisma.knowledgeShare.findMany({
      where: { fileId: id },
      orderBy: { createdAt: 'desc' },
      include: {
        sharedWithUser: { select: { id: true, email: true, name: true } },
      },
    });
    return NextResponse.json(shares);
  } catch (error) {
    console.error('[knowledge/share GET] error:', error);
    return NextResponse.json({ error: 'Failed to list shares' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;
    const shareId = req.nextUrl.searchParams.get('shareId');
    if (!shareId) {
      return NextResponse.json(
        { error: 'shareId query parameter is required' },
        { status: 400 }
      );
    }
    const existing = await prisma.knowledgeShare.findUnique({
      where: { id: shareId },
    });
    if (!existing || existing.fileId !== id) {
      return NextResponse.json({ error: 'Share not found' }, { status: 404 });
    }
    await prisma.knowledgeShare.delete({ where: { id: shareId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[knowledge/share DELETE] error:', error);
    return NextResponse.json({ error: 'Failed to revoke share' }, { status: 500 });
  }
}
