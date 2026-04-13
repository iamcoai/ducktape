import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getNativePaperclipStats } from '@/lib/paperclip-native';

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    return NextResponse.json(await getNativePaperclipStats());
  } catch (error) {
    console.error('[PAPERCLIP_STATS_NATIVE_GET]', error);
    return NextResponse.json({
      available: false,
      runningAgents: 0,
      pendingApprovals: 0,
      totalAgents: 0,
    });
  }
}
