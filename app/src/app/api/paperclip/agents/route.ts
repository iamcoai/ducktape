import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { listNativePaperclipAgents } from '@/lib/paperclip-native';

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const agents = await listNativePaperclipAgents();
    return NextResponse.json(agents);
  } catch (error) {
    console.error('[PAPERCLIP_AGENTS_NATIVE_GET]', error);
    return NextResponse.json({ error: 'Native orchestration data niet beschikbaar' }, { status: 500 });
  }
}
