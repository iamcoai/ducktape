import { NextRequest, NextResponse } from 'next/server';
import { createAgentKanbanTask, moveAgentKanbanTask, AgentKanbanColumn } from '@/lib/agent-kanban-sync';
import { prisma } from '@/lib/prisma';

/**
 * Internal API for Paperclip agents to sync their work to the COCREATORS Kanban board.
 *
 * Authentication: X-Internal-Key header must match COCREATORS_INTERNAL_API_KEY env var.
 *
 * Operations:
 *   create   — create a KanbanTask + AgentTask for a Paperclip issue
 *   move     — move an existing KanbanTask to a different column
 *   complete — mark KanbanTask done + log AgentTask output
 *   fail     — mark KanbanTask mislukt + log AgentTask error
 *
 * This allows Paperclip heartbeat agents (running as external processes) to
 * mirror their work on the COCREATORS Kanban board without requiring a user session.
 */

const VALID_COLUMNS: AgentKanbanColumn[] = ['Te doen', 'Bezig', 'Klaar', 'Mislukt'];

function isValidColumn(v: unknown): v is AgentKanbanColumn {
  return typeof v === 'string' && VALID_COLUMNS.includes(v as AgentKanbanColumn);
}

function verifyInternalKey(req: NextRequest): boolean {
  const key = req.headers.get('X-Internal-Key');
  const expected = process.env.COCREATORS_INTERNAL_API_KEY;
  if (!expected) return false;
  return key === expected;
}

export async function POST(req: NextRequest) {
  if (!verifyInternalKey(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { operation } = body;

  /* ------------------------------------------------------------------ */
  /*  create — create a KanbanTask for an agent working on a Paperclip   */
  /*           issue. Returns { kanbanTaskId }.                          */
  /* ------------------------------------------------------------------ */
  if (operation === 'create') {
    const { agentId, title, description } = body;
    if (typeof agentId !== 'string' || typeof title !== 'string') {
      return NextResponse.json({ error: 'agentId and title are required' }, { status: 400 });
    }

    // Verify the agent exists in COCREATORS
    const agent = await prisma.agent.findUnique({ where: { id: agentId }, select: { id: true } });
    if (!agent) {
      return NextResponse.json({ error: `Agent ${agentId} not found` }, { status: 404 });
    }

    const kanbanTaskId = await createAgentKanbanTask({
      title,
      agentId,
      description: typeof description === 'string' ? description : undefined,
    });

    return NextResponse.json({ kanbanTaskId }, { status: 201 });
  }

  /* ------------------------------------------------------------------ */
  /*  move — move a KanbanTask to a different column                     */
  /* ------------------------------------------------------------------ */
  if (operation === 'move') {
    const { kanbanTaskId, column } = body;
    if (typeof kanbanTaskId !== 'string') {
      return NextResponse.json({ error: 'kanbanTaskId is required' }, { status: 400 });
    }
    if (!isValidColumn(column)) {
      return NextResponse.json(
        { error: `column must be one of: ${VALID_COLUMNS.join(', ')}` },
        { status: 400 }
      );
    }

    await moveAgentKanbanTask(kanbanTaskId, column);
    return NextResponse.json({ ok: true });
  }

  /* ------------------------------------------------------------------ */
  /*  complete — move KanbanTask to Klaar and optionally update label    */
  /* ------------------------------------------------------------------ */
  if (operation === 'complete') {
    const { kanbanTaskId, summary } = body;
    if (typeof kanbanTaskId !== 'string') {
      return NextResponse.json({ error: 'kanbanTaskId is required' }, { status: 400 });
    }

    await moveAgentKanbanTask(kanbanTaskId, 'Klaar');

    if (typeof summary === 'string') {
      await prisma.kanbanTask.update({
        where: { id: kanbanTaskId },
        data: { description: summary.slice(0, 1000) },
      }).catch(() => {});
    }

    return NextResponse.json({ ok: true });
  }

  /* ------------------------------------------------------------------ */
  /*  fail — move KanbanTask to Mislukt and log error as description     */
  /* ------------------------------------------------------------------ */
  if (operation === 'fail') {
    const { kanbanTaskId, error } = body;
    if (typeof kanbanTaskId !== 'string') {
      return NextResponse.json({ error: 'kanbanTaskId is required' }, { status: 400 });
    }

    await moveAgentKanbanTask(kanbanTaskId, 'Mislukt');

    if (typeof error === 'string') {
      await prisma.kanbanTask.update({
        where: { id: kanbanTaskId },
        data: { description: `Fout: ${error.slice(0, 900)}` },
      }).catch(() => {});
    }

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json(
    { error: `Unknown operation: ${operation}. Valid: create, move, complete, fail` },
    { status: 400 }
  );
}
