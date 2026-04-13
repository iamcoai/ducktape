import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { createNativeGoal, listNativeGoals } from '@/lib/paperclip-native';

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    return NextResponse.json(await listNativeGoals());
  } catch (error) {
    console.error('[PAPERCLIP_GOALS_NATIVE_GET]', error);
    return NextResponse.json({ error: 'Native doelen niet beschikbaar' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const body = await req.json();
    const result = await createNativeGoal(body);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error('[PAPERCLIP_GOALS_NATIVE_POST]', error);
    return NextResponse.json({ error: 'Doel aanmaken mislukt' }, { status: 500 });
  }
}
