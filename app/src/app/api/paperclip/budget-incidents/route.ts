import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { listNativeBudgetIncidents } from '@/lib/paperclip-native';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const status = req.nextUrl.searchParams.get('status') ?? null;
  try {
    const incidents = await listNativeBudgetIncidents(status);
    return NextResponse.json(incidents);
  } catch (error) {
    console.error('[PAPERCLIP_BUDGET_INCIDENTS_GET]', error);
    return NextResponse.json({ error: 'Budget incidenten niet beschikbaar' }, { status: 500 });
  }
}
