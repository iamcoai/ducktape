import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { paperclipPost, PAPERCLIP_COMPANY_ID } from '@/lib/paperclip';

// POST /api/paperclip/heartbeat — trigger a manual heartbeat for an agent
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  if (!PAPERCLIP_COMPANY_ID) {
    return NextResponse.json({ error: 'Paperclip niet geconfigureerd' }, { status: 503 });
  }

  try {
    const { agentId } = await req.json();
    if (!agentId) return NextResponse.json({ error: 'agentId verplicht' }, { status: 400 });
    const result = await paperclipPost(`/companies/${PAPERCLIP_COMPANY_ID}/heartbeats`, { agentId });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Paperclip niet beschikbaar' }, { status: 503 });
  }
}
