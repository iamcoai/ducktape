import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { deleteNativeGoal, getNativeGoal, updateNativeGoal } from '@/lib/paperclip-native';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  try {
    const goal = await getNativeGoal(id);
    if (!goal) return NextResponse.json({ error: 'Doel niet gevonden' }, { status: 404 });
    return NextResponse.json(goal);
  } catch (error) {
    console.error('[PAPERCLIP_GOAL_NATIVE_GET]', error);
    return NextResponse.json({ error: 'Doel niet beschikbaar' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await params;
  try {
    const body = await req.json();
    const result = await updateNativeGoal(id, body);
    if (!result) return NextResponse.json({ error: 'Doel niet gevonden' }, { status: 404 });
    return NextResponse.json(result);
  } catch (error) {
    console.error('[PAPERCLIP_GOAL_NATIVE_PATCH]', error);
    return NextResponse.json({ error: 'Doel bijwerken mislukt' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await params;
  try {
    await deleteNativeGoal(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[PAPERCLIP_GOAL_NATIVE_DELETE]', error);
    return NextResponse.json({ error: 'Doel verwijderen mislukt' }, { status: 500 });
  }
}
