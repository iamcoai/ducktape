import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { paperclipGet, paperclipPost, PAPERCLIP_COMPANY_ID } from '@/lib/paperclip';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  if (!PAPERCLIP_COMPANY_ID) {
    return NextResponse.json({ error: 'Paperclip niet geconfigureerd' }, { status: 503 });
  }

  const status = req.nextUrl.searchParams.get('status') ?? '';
  const path = `/companies/${PAPERCLIP_COMPANY_ID}/approvals${status ? `?status=${encodeURIComponent(status)}` : ''}`;

  try {
    const approvals = await paperclipGet(path);
    return NextResponse.json(approvals);
  } catch {
    return NextResponse.json({ error: 'Paperclip niet beschikbaar' }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  if (!PAPERCLIP_COMPANY_ID) {
    return NextResponse.json({ error: 'Paperclip niet geconfigureerd' }, { status: 503 });
  }

  try {
    const body = await req.json();
    const result = await paperclipPost(`/companies/${PAPERCLIP_COMPANY_ID}/approvals`, body);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Paperclip niet beschikbaar' }, { status: 503 });
  }
}
