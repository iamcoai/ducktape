import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getTask, cancelTask } from '@/lib/task-tracker';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const task = await getTask(id);

  if (!task) {
    return NextResponse.json({ error: 'Task not found' }, { status: 404 });
  }

  return NextResponse.json(task);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json();

  if (body.status === 'CANCELLED') {
    await cancelTask(id);
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: 'Only cancellation is supported' }, { status: 400 });
}
