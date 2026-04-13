import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getNativeApproval } from '@/lib/paperclip-native';
import { enrichPaperclipApprovals } from '@/lib/paperclip-enrichment';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await params;
  try {
    const approval = await getNativeApproval(id);
    if (!approval) return NextResponse.json({ error: 'Goedkeuring niet gevonden' }, { status: 404 });
    const [enriched] = await enrichPaperclipApprovals([approval]);
    return NextResponse.json(enriched);
  } catch (error) {
    console.error('[PAPERCLIP_APPROVAL_NATIVE_GET]', error);
    return NextResponse.json({ error: 'Goedkeuring niet beschikbaar' }, { status: 500 });
  }
}
