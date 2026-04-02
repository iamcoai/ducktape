import { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { executeHeartbeat, getHeartbeatStatus } from '@/lib/heartbeat-service';

/**
 * GET /api/agents/[id]/heartbeat — Heartbeat status for an agent.
 * Returns: { agent, latestRun, nextHeartbeatAt, isDue, budgetUsedPercent }
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return new Response('Unauthorized', { status: 401 });

  const { id } = await params;
  const status = await getHeartbeatStatus(id);
  if (!status) return new Response('Agent not found', { status: 404 });

  return Response.json(status);
}

/**
 * POST /api/agents/[id]/heartbeat — Manually trigger a heartbeat for an agent.
 * Admin only. Returns: { runId, status, reason? }
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return new Response('Unauthorized', { status: 401 });
  if (session.user.role !== 'admin') return new Response('Forbidden', { status: 403 });

  const { id } = await params;
  const result = await executeHeartbeat(id);

  return Response.json(result);
}
