import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

async function resolveIssue(id: string) {
  const task = await prisma.agentTask.findUnique({ where: { id } });
  if (task) return task;
  return prisma.agentTask.findFirst({ where: { identifier: id } });
}

function parsePayload(payload: string | null) {
  if (!payload) return null;
  try {
    return JSON.parse(payload) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const issue = await resolveIssue(id);
  if (!issue) return NextResponse.json({ error: 'Issue not found' }, { status: 404 });

  const links = await prisma.issueApprovalLink.findMany({
    where: { issueId: issue.id },
    include: { approval: true },
    orderBy: { createdAt: 'desc' },
  });

  const approvals = links.map((link) => ({
    id: link.approval.id,
    status: link.approval.status.toLowerCase(),
    type: link.approval.type,
    createdAt: link.approval.createdAt.toISOString(),
    updatedAt: link.approval.updatedAt.toISOString(),
    requestedByAgentId: link.approval.requestedByAgentId ?? null,
    requestedByUserId: null,
    decisionNote: link.approval.decisionNote ?? null,
    payload: parsePayload(link.approval.payload),
  }));

  return NextResponse.json(approvals);
}
