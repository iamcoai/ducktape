import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { paperclipPost } from '@/lib/paperclip';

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
    const result = await paperclipPost(`/approvals/${id}/approve`, body);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Paperclip niet beschikbaar' }, { status: 503 });
  }
}
