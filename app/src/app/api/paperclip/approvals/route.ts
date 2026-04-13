import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { createNativeApproval, listNativeApprovals } from '@/lib/paperclip-native';
import { enrichPaperclipApprovals } from '@/lib/paperclip-enrichment';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const status = req.nextUrl.searchParams.get('status') ?? '';

  try {
    const approvals = await listNativeApprovals(status || null);
    const enriched = Array.isArray(approvals)
      ? await enrichPaperclipApprovals(approvals)
      : approvals;
    return NextResponse.json(enriched);
  } catch (error) {
    console.error('[PAPERCLIP_APPROVALS_NATIVE_GET]', error);
    return NextResponse.json({ error: 'Goedkeuringen niet beschikbaar' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const body = await req.json();
    const result = await createNativeApproval(body);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error('[PAPERCLIP_APPROVALS_NATIVE_POST]', error);
    return NextResponse.json({ error: 'Goedkeuring aanmaken mislukt' }, { status: 500 });
  }
}
