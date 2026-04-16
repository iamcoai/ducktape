/**
 * POST /api/portrait-studio/upload-ref
 * Multipart ref image upload. Returns storage key + signed URL that fal can fetch.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { saveRefBuffer, signRefUrl } from '@/lib/portrait-studio';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const form = await req.formData();
    const file = form.get('file');
    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'No file in upload' }, { status: 400 });
    }
    const ab = await file.arrayBuffer();
    const buf = Buffer.from(ab);
    const ext = (file.name?.split('.').pop() ?? 'png').toLowerCase();
    const { key, absoluteUrl, sizeBytes } = await saveRefBuffer(buf, ext);

    const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || '';
    const sig = signRefUrl(key, secret);
    const signedUrl = `${absoluteUrl}?${sig}`;

    console.log(
      `[portrait-studio] ref uploaded: ${key} (${sizeBytes} bytes) by ${session.user.id}`
    );
    return NextResponse.json({
      storageKey: key,
      absoluteUrl,
      signedUrl,
      previewUrl: `/api/portrait-studio/ref-image/${encodeURIComponent(key)}?${sig}`,
      sizeBytes,
    });
  } catch (err) {
    console.error('[portrait-studio] upload-ref error', err);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
