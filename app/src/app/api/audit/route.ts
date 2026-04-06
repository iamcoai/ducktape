import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getAuditTrail, getAuditCount } from '@/lib/session-audit';

/**
 * GET /api/audit?limit=50&offset=0&action=KNOWLEDGE_EDIT&since=2026-04-01
 * Returns paginated audit entries for the authenticated user.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 200);
    const offset = parseInt(searchParams.get('offset') || '0', 10);
    const action = searchParams.get('action') || undefined;
    const sinceParam = searchParams.get('since');
    const since = sinceParam ? new Date(sinceParam) : undefined;

    // Validate since date if provided
    if (sinceParam && since && isNaN(since.getTime())) {
      return NextResponse.json({ error: 'Invalid since date format' }, { status: 400 });
    }

    const [entries, total] = await Promise.all([
      getAuditTrail(session.user.id, { limit, offset, action, since }),
      getAuditCount(session.user.id, { action, since }),
    ]);

    return NextResponse.json({
      entries,
      total,
      limit,
      offset,
      hasMore: offset + entries.length < total,
    });
  } catch (error) {
    console.error('[audit] GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch audit trail' }, { status: 500 });
  }
}
