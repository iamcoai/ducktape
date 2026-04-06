import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { listCheckpoints } from '@/lib/checkpoint';

/**
 * GET /api/checkpoints?limit=20&entityType=KnowledgeFile
 * Returns list of checkpoints for the authenticated user.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const entityType = searchParams.get('entityType') || undefined;

    const checkpoints = await listCheckpoints(session.user.id, {
      limit: Math.min(limit, 100),
      entityType,
    });

    return NextResponse.json(checkpoints);
  } catch (error) {
    console.error('[checkpoints] GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch checkpoints' }, { status: 500 });
  }
}
