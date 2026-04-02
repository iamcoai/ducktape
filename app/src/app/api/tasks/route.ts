import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { listTasks } from '@/lib/task-tracker';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const agentId = searchParams.get('agentId') || undefined;
  const status = searchParams.get('status') || undefined;
  const kanbanTaskId = searchParams.get('kanbanTaskId') || undefined;
  const limit = parseInt(searchParams.get('limit') || '50', 10);

  const tasks = await listTasks({
    requesterId: session.user.role === 'ADMIN' ? undefined : session.user.id,
    agentId,
    status,
    kanbanTaskId,
    limit,
  });

  return NextResponse.json(tasks);
}
