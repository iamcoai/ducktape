import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { listNativeHeartbeatRuns } from '@/lib/paperclip-native';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const limitParam = req.nextUrl.searchParams.get('limit');
  const limit = Math.min(200, Math.max(1, Number(limitParam || '50') || 50));

  try {
    const runs = await listNativeHeartbeatRuns(limit);
    return NextResponse.json(runs);
  } catch (error) {
    console.error('[PAPERCLIP_HEARTBEAT_RUNS_NATIVE_GET]', error);
    return NextResponse.json({ error: 'Heartbeat runs niet beschikbaar' }, { status: 500 });
  }
}
