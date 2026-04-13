import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getNativeHeartbeatRunEvents } from '@/lib/paperclip-native';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ runId: string }> }
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const { runId } = await params;
    const events = await getNativeHeartbeatRunEvents(runId);
    return NextResponse.json(events);
  } catch (error) {
    console.error('[PAPERCLIP_HEARTBEAT_RUN_EVENTS_NATIVE_GET]', error);
    return NextResponse.json({ error: 'Heartbeat run events niet beschikbaar' }, { status: 500 });
  }
}
