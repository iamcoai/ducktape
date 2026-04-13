import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { addNativeApprovalComment, listNativeApprovalComments } from '@/lib/paperclip-native';
import { enrichPaperclipApprovalComments } from '@/lib/paperclip-enrichment';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await params;
  try {
    const comments = await listNativeApprovalComments(id);
    const enriched = await enrichPaperclipApprovalComments(comments);
    return NextResponse.json(enriched);
  } catch (error) {
    console.error('[PAPERCLIP_APPROVAL_COMMENTS_GET]', error);
    return NextResponse.json({ error: 'Approval comments niet beschikbaar' }, { status: 500 });
  }
}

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
    const text = typeof body?.body === 'string' ? body.body.trim() : '';
    if (!text) return NextResponse.json({ error: 'Comment body is verplicht' }, { status: 400 });

    const comment = await addNativeApprovalComment(id, {
      body: text,
      authorUserId: session.user.id,
    });
    if (!comment) return NextResponse.json({ error: 'Goedkeuring niet gevonden' }, { status: 404 });

    const [enriched] = await enrichPaperclipApprovalComments([comment]);
    return NextResponse.json(enriched, { status: 201 });
  } catch (error) {
    console.error('[PAPERCLIP_APPROVAL_COMMENTS_POST]', error);
    return NextResponse.json({ error: 'Approval comment opslaan mislukt' }, { status: 500 });
  }
}
