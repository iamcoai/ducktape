import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getNativeHeartbeatRun } from '@/lib/paperclip-native';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ runId: string }> }
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { runId } = await params;
    const run = await getNativeHeartbeatRun(runId);
    if (!run) return NextResponse.json({ error: 'Heartbeat run niet gevonden' }, { status: 404 });
    return NextResponse.json(run);
  } catch (error) {
    console.error('[PAPERCLIP_HEARTBEAT_RUN_NATIVE_GET]', error);
    return NextResponse.json({ error: 'Heartbeat run niet beschikbaar' }, { status: 500 });
  }
}
