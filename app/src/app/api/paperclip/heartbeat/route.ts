import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { executeHeartbeat } from '@/lib/heartbeat-service';

// POST /api/paperclip/heartbeat — trigger a manual heartbeat for an agent
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const { agentId } = await req.json();
    if (!agentId) return NextResponse.json({ error: 'agentId verplicht' }, { status: 400 });
    const result = await executeHeartbeat(agentId);
    return NextResponse.json(result);
  } catch (error) {
    console.error('[PAPERCLIP_HEARTBEAT_NATIVE_POST]', error);
    return NextResponse.json({ error: 'Native heartbeat trigger mislukt' }, { status: 500 });
  }
}
