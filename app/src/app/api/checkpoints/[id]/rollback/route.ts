import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { rollbackCheckpoint } from '@/lib/checkpoint';
import { logAudit } from '@/lib/session-audit';

/**
 * POST /api/checkpoints/[id]/rollback
 * Rolls back the specified checkpoint to its before state.
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json({ error: 'Checkpoint id is required' }, { status: 400 });
    }

    const result = await rollbackCheckpoint(id, session.user.id);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    // Log audit entry for the rollback
    await logAudit({
      userId: session.user.id,
      action: 'CHECKPOINT_ROLLBACK',
      entityType: 'AgentCheckpoint',
      entityId: id,
      summary: `Checkpoint ${id.slice(0, 8)} teruggedraaid`,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[checkpoints/rollback] POST error:', error);
    return NextResponse.json({ error: 'Failed to rollback checkpoint' }, { status: 500 });
  }
}
