/**
 * GET /api/portrait-studio/ref-image/[...key]?sig=...&exp=...
 *
 * Serves a ref image to fal (or the browser preview). Signed URL gate so fal's
 * servers can reach this without a session cookie. Also accepts session-admin
 * callers without a signature.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { statPortrait, openRefStream, verifyRefSig } from '@/lib/portrait-studio';
import { Readable } from 'node:stream';

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ key: string[] }> }
) {
  try {
    const { key } = await params;
    const fullKey = key.join('/');
    if (!fullKey.startsWith('portrait/refs/')) {
      return NextResponse.json({ error: 'Invalid ref key' }, { status: 400 });
    }

    // Signed URL fast path (fal egress).
    const url = new URL(req.url);
    const sig = url.searchParams.get('sig');
    const expStr = url.searchParams.get('exp');
    const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || '';

    let authorised = false;
    if (sig && expStr && secret) {
      const exp = parseInt(expStr, 10);
      if (!Number.isNaN(exp) && verifyRefSig(fullKey, secret, sig, exp)) {
        authorised = true;
      }
    }

    // Fallback: admin session (for browser previews).
    if (!authorised) {
      const session = await auth();
      if (!session?.user?.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      if (session.user.role !== 'ADMIN') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      authorised = true;
    }

    const stat = await statPortrait(fullKey);
    if (!stat) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    const stream = openRefStream(fullKey);
    const ext = fullKey.split('.').pop() ?? 'png';
    const mime =
      ext === 'jpg' || ext === 'jpeg'
        ? 'image/jpeg'
        : ext === 'webp'
          ? 'image/webp'
          : 'image/png';

    return new NextResponse(Readable.toWeb(stream as Readable) as ReadableStream, {
      headers: {
        'Content-Type': mime,
        'Content-Length': String(stat.sizeBytes),
        'Cache-Control': 'private, max-age=60',
      },
    });
  } catch (err) {
    console.error('[portrait-studio] ref-image error', err);
    return NextResponse.json({ error: 'Serve failed' }, { status: 500 });
  }
}
