import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { resubmitNativeApproval } from '@/lib/paperclip-native';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await params;
  try {
    const body = await req.json().catch(() => ({}));
    const result = await resubmitNativeApproval(id, {
      payload: body?.payload && typeof body.payload === 'object' && !Array.isArray(body.payload)
        ? body.payload as Record<string, unknown>
        : undefined,
    });
    if (!result) return NextResponse.json({ error: 'Goedkeuring niet gevonden' }, { status: 404 });
    return NextResponse.json(result);
  } catch (error) {
    console.error('[PAPERCLIP_APPROVAL_RESUBMIT_POST]', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Opnieuw indienen mislukt' }, { status: 400 });
  }
}
