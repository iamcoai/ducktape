import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { paperclipGet } from '@/lib/paperclip';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await params;
  try {
    const approval = await paperclipGet(`/approvals/${id}`);
    return NextResponse.json(approval);
  } catch {
    return NextResponse.json({ error: 'Paperclip niet beschikbaar' }, { status: 503 });
  }
}
