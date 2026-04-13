/**
 * PATCH  /api/time-entries/[id]   { hours?, description?, status?, date? }
 *   Status flow: draft → submitted → approved | rejected
 *   Setting status=approved automatically stamps approvedById and approvedAt.
 *
 * DELETE /api/time-entries/[id]
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const VALID_STATUSES = new Set(['draft', 'submitted', 'approved', 'rejected']);

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;
    const body = (await req.json()) as {
      hours?: number;
      description?: string;
      status?: string;
      date?: string;
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: Record<string, any> = {};
    if (body.hours !== undefined) {
      if (body.hours <= 0 || body.hours > 24) {
        return NextResponse.json(
          { error: 'hours must be between 0 and 24' },
          { status: 400 }
        );
      }
      data.hours = body.hours;
    }
    if (body.description !== undefined) data.description = body.description;
    if (body.date !== undefined) data.date = new Date(body.date);
    if (body.status !== undefined) {
      if (!VALID_STATUSES.has(body.status)) {
        return NextResponse.json({ error: 'invalid status' }, { status: 400 });
      }
      data.status = body.status;
      if (body.status === 'approved') {
        data.approvedById = session.user.id;
        data.approvedAt = new Date();
      }
      if (body.status === 'rejected') {
        data.approvedById = session.user.id;
        data.approvedAt = new Date();
      }
    }
    const updated = await prisma.timeEntry.update({ where: { id }, data });
    return NextResponse.json(updated);
  } catch (err) {
    console.error('[time-entries PATCH]', err);
    return NextResponse.json(
      { error: 'Failed to update time entry' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;
    await prisma.timeEntry.delete({ where: { id } }).catch(() => null);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[time-entries DELETE]', err);
    return NextResponse.json(
      { error: 'Failed to delete time entry' },
      { status: 500 }
    );
  }
}
