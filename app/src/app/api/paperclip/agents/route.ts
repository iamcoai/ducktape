import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { paperclipGet, PAPERCLIP_COMPANY_ID } from '@/lib/paperclip';

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!PAPERCLIP_COMPANY_ID) {
    return NextResponse.json({ error: 'Paperclip niet geconfigureerd' }, { status: 503 });
  }

  try {
    const agents = await paperclipGet(`/companies/${PAPERCLIP_COMPANY_ID}/agents`);
    return NextResponse.json(agents);
  } catch {
    return NextResponse.json({ error: 'Paperclip niet beschikbaar' }, { status: 503 });
  }
}
