/**
 * GET  /api/portrait-studio/budget
 * PATCH /api/portrait-studio/budget  body: { capCents }
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { getTodayBudget, setBudgetCap } from '@/lib/portrait-studio';

export const runtime = 'nodejs';

async function assertAdmin() {
  const s = await auth();
  if (!s?.user?.id)
    return { ok: false as const, res: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (s.user.role !== 'ADMIN')
    return { ok: false as const, res: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  return { ok: true as const, userId: s.user.id };
}

export async function GET() {
  const a = await assertAdmin();
  if (!a.ok) return a.res;
  const snap = await getTodayBudget(a.userId);
  return NextResponse.json(snap);
}

const PatchBody = z.object({ capCents: z.number().int().min(0).max(100000) });

export async function PATCH(req: NextRequest) {
  const a = await assertAdmin();
  if (!a.ok) return a.res;
  const parsed = PatchBody.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  await setBudgetCap(a.userId, parsed.data.capCents);
  const snap = await getTodayBudget(a.userId);
  return NextResponse.json(snap);
}
