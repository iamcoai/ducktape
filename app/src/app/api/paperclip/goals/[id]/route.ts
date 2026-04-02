import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { paperclipFetch, paperclipGet, PAPERCLIP_COMPANY_ID } from '@/lib/paperclip';

type GoalItem = {
  id: string;
  title: string;
  level: string;
  status: string;
  parentId: string | null;
  [key: string]: unknown;
};

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  try {
    // Fetch the goal and all company goals in parallel to build ancestry
    const [goal, allGoals] = await Promise.all([
      paperclipGet<GoalItem>(`/goals/${id}`),
      PAPERCLIP_COMPANY_ID
        ? paperclipGet<GoalItem[]>(`/companies/${PAPERCLIP_COMPANY_ID}/goals`)
        : Promise.resolve([] as GoalItem[]),
    ]);

    // Build full ancestry chain by traversing parentId
    // Reference: Paperclip goalService — ancestry traversal pattern
    const goalMap = new Map(allGoals.map((g) => [g.id, g]));
    const ancestors: GoalItem[] = [];
    let cursor = goal.parentId ? goalMap.get(goal.parentId) : undefined;
    while (cursor) {
      ancestors.unshift(cursor); // prepend so chain is root → parent order
      cursor = cursor.parentId ? goalMap.get(cursor.parentId) : undefined;
    }

    return NextResponse.json({ ...goal, ancestors });
  } catch {
    return NextResponse.json({ error: 'Paperclip niet beschikbaar' }, { status: 503 });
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
    const res = await paperclipFetch(`/goals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`${res.status}`);
    return NextResponse.json(await res.json());
  } catch {
    return NextResponse.json({ error: 'Paperclip niet beschikbaar' }, { status: 503 });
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
    const res = await paperclipFetch(`/goals/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(`${res.status}`);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Paperclip niet beschikbaar' }, { status: 503 });
  }
}
