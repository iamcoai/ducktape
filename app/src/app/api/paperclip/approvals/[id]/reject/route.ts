import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { rejectNativeApproval } from '@/lib/paperclip-native';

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
    const result = await rejectNativeApproval(id, {
      decisionNote: typeof body?.decisionNote === 'string' ? body.decisionNote : null,
      decidedByUserId: session.user?.id ?? null,
    });
    if (!result) return NextResponse.json({ error: 'Goedkeuring niet gevonden' }, { status: 404 });
    return NextResponse.json(result);
  } catch (error) {
    console.error('[PAPERCLIP_APPROVAL_NATIVE_REJECT]', error);
    return NextResponse.json({ error: 'Afwijzen mislukt' }, { status: 500 });
  }
}
