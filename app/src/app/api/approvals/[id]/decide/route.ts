import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * POST /api/approvals/[id]/decide
 * Body: { decision: 'APPROVED' | 'REJECTED', note?: string }
 *
 * Handles all approval types. For MODULE_INSTALL approvals,
 * triggers the module activator on approval.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json();
  const { decision, note } = body;

  if (!decision || !['APPROVED', 'REJECTED'].includes(decision)) {
    return NextResponse.json({ error: 'decision must be APPROVED or REJECTED' }, { status: 400 });
  }

  const approval = await prisma.approval.findUnique({ where: { id } });
  if (!approval) {
    return NextResponse.json({ error: 'Approval niet gevonden' }, { status: 404 });
  }
  if (approval.status !== 'PENDING') {
    return NextResponse.json({ error: 'Approval is al beslist' }, { status: 400 });
  }

  // Update approval status
  await prisma.approval.update({
    where: { id },
    data: {
      status: decision,
      decisionNote: note || null,
      decidedByUserId: session.user.id,
      decidedAt: new Date(),
    },
  });

  // Handle MODULE_INSTALL approvals — activate on approve
  if (decision === 'APPROVED' && approval.type === 'MODULE_INSTALL') {
    try {
      const { activateModule } = await import('@/lib/build/activator');
      const result = await activateModule(id);

      if (!result.merged) {
        return NextResponse.json({
          decision,
          activated: false,
          error: result.error,
          conflicts: result.conflicts,
        });
      }

      return NextResponse.json({
        decision,
        activated: true,
        mergeCommit: result.mergeCommit,
      });
    } catch (err) {
      console.error('[approval] activateModule error:', err);
      return NextResponse.json({
        decision,
        activated: false,
        error: err instanceof Error ? err.message : 'Activatie mislukt',
      });
    }
  }

  // Handle other approval types (agent_dispatch, create_task, etc.)
  if (decision === 'APPROVED') {
    try {
      const payload = JSON.parse(approval.payload);
      // If the approval has an agentTaskId, update the task status
      if (payload.agentTaskId) {
        await prisma.agentTask.update({
          where: { id: payload.agentTaskId },
          data: { status: decision === 'APPROVED' ? 'QUEUED' : 'CANCELLED' },
        });
      }
    } catch { /* payload parsing failed — not fatal */ }
  }

  return NextResponse.json({ decision, activated: false });
}
