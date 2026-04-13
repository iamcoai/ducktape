import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { workspaceUserSelect } from '@/lib/workspace-actor';

/**
 * GET /api/tasks/[id]/activity
 *
 * Returns the activity log for a specific AgentTask, including:
 * - task_start / task_complete / task_fail events
 * - knowledge_query events (which docs were accessed + query)
 * - cost breakdown (from CostEvent)
 *
 * Used by the "Agent Activiteit" tab in the task detail panel (SOL-48).
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;

  const task = await prisma.agentTask.findUnique({
    where: { id },
    select: {
      id: true,
      agentId: true,
      requesterId: true,
      requester: {
        select: workspaceUserSelect,
      },
      agent: {
        select: {
          id: true,
          name: true,
          user: {
            select: workspaceUserSelect,
          },
        },
      },
    },
  });
  if (!task) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const [activities, costEvents] = await Promise.all([
    prisma.agentActivityLog.findMany({
      where: { agentTaskId: id },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.costEvent.findMany({
      where: { agentTaskId: id },
      orderBy: { occurredAt: 'asc' },
    }),
  ]);

  // Collect all knowledge file IDs referenced in knowledge_query events
  const fileIds = new Set<string>();
  for (const a of activities) {
    if (a.action === 'knowledge_query' && a.details) {
      try {
        const d = JSON.parse(a.details);
        if (Array.isArray(d.fileIds)) d.fileIds.forEach((fid: string) => fileIds.add(fid));
      } catch { /* ignore */ }
    }
  }

  const knowledgeFiles =
    fileIds.size > 0
      ? await prisma.knowledgeFile.findMany({
          where: { id: { in: Array.from(fileIds) } },
          select: { id: true, name: true, category: true },
        })
      : [];

  const fileMap = Object.fromEntries(knowledgeFiles.map(f => [f.id, f]));

  const totalCostCents = costEvents.reduce((sum, e) => sum + e.costCents, 0);

  return NextResponse.json({
    task: {
      id: task.id,
      requester: task.requester,
      agent: task.agent,
    },
    activities: activities.map(a => ({
      id: a.id,
      action: a.action,
      details: a.details ? JSON.parse(a.details) : null,
      createdAt: a.createdAt,
    })),
    knowledgeFiles: knowledgeFiles,
    knowledgeQueries: activities
      .filter(a => a.action === 'knowledge_query')
      .map(a => {
        const d = a.details ? JSON.parse(a.details) : {};
        return {
          query: d.query || '',
          count: d.count || 0,
          files: (d.fileIds || []).map((fid: string) => fileMap[fid]).filter(Boolean),
          at: a.createdAt,
        };
      }),
    costEvents: costEvents.map(e => ({
      provider: e.provider,
      model: e.model,
      inputTokens: e.inputTokens,
      outputTokens: e.outputTokens,
      costCents: e.costCents,
      occurredAt: e.occurredAt,
    })),
    totalCostCents,
  });
}
