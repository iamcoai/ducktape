import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { resolveNativePaperclipCompany } from '@/lib/paperclip-native';

const STATUS_MAP: Record<string, string> = {
  queued: 'todo',
  running: 'in_progress',
  succeeded: 'done',
  failed: 'blocked',
  cancelled: 'cancelled',
};

function issueStatusFromTask(task: { status: string; issueStatus?: string | null }) {
  if (task.issueStatus) return task.issueStatus;
  const normalized = task.status.toLowerCase();
  return STATUS_MAP[normalized] ?? normalized;
}

function toIso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function extractLegacyPlanBody(description: string | null | undefined) {
  if (!description) return null;
  const match = /<plan>\s*([\s\S]*?)\s*<\/plan>/i.exec(description);
  const body = match?.[1]?.trim();
  return body ? body : null;
}

async function buildAncestors(parentId: string | null) {
  const ancestors: Array<{
    id: string;
    identifier: string | null;
    title: string;
    description: string | null;
    status: string;
    priority: string | null;
    assigneeAgentId: string | null;
    assigneeUserId: string | null;
    projectId: string | null;
    goalId: string | null;
  }> = [];
  let currentId = parentId;
  while (currentId) {
    const parent = await prisma.agentTask.findUnique({
      where: { id: currentId },
      select: {
        id: true,
        identifier: true,
        label: true,
        task: true,
        description: true,
        issueStatus: true,
        status: true,
        priority: true,
        assigneeAgentId: true,
        assigneeUserId: true,
        projectId: true,
        goalId: true,
        parentId: true,
      },
    });
    if (!parent) break;
    ancestors.push({
      id: parent.id,
      identifier: parent.identifier ?? null,
      title: parent.label ?? parent.task,
      description: parent.description ?? null,
      status: issueStatusFromTask(parent),
      priority: parent.priority ?? null,
      assigneeAgentId: parent.assigneeAgentId ?? null,
      assigneeUserId: parent.assigneeUserId ?? null,
      projectId: parent.projectId ?? null,
      goalId: parent.goalId ?? null,
    });
    currentId = parent.parentId;
  }
  return ancestors;
}

async function resolveIssue(id: string) {
  const task = await prisma.agentTask.findUnique({
    where: { id },
    include: {
      issueLabelLinks: { include: { label: true } },
      issueDocuments: { include: { latestRevision: true } },
      executionWorkspaces: { orderBy: { lastUsedAt: 'desc' }, take: 1 },
    },
  });
  if (task) return task;

  return prisma.agentTask.findFirst({
    where: { identifier: id },
    include: {
      issueLabelLinks: { include: { label: true } },
      issueDocuments: { include: { latestRevision: true } },
      executionWorkspaces: { orderBy: { lastUsedAt: 'desc' }, take: 1 },
    },
  });
}

function mapOriginKind(originKind: string | null | undefined) {
  if (!originKind) return null;
  return originKind === 'routine' ? 'routine_execution' : originKind;
}

async function buildIssuePayload(task: Awaited<ReturnType<typeof resolveIssue>>) {
  if (!task) return null;
  const company = await resolveNativePaperclipCompany();
  const latestComment = await prisma.issueComment.findFirst({
    where: { issueId: task.id },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  });

  const labelLinks = task.issueLabelLinks ?? [];
  const labels = labelLinks.map((link) => ({
    id: link.label.id,
    companyId: link.label.companyId ?? null,
    name: link.label.name,
    color: link.label.color,
    createdAt: link.label.createdAt.toISOString(),
    updatedAt: link.label.updatedAt.toISOString(),
  }));

  const documentSummaries = (task.issueDocuments ?? []).map((doc) => ({
    id: doc.id,
    companyId: doc.companyId ?? null,
    issueId: doc.issueId,
    key: doc.key,
    title: doc.title,
    format: doc.format,
    latestRevisionId: doc.latestRevisionId ?? null,
    latestRevisionNumber: doc.latestRevisionNumber,
    createdByAgentId: doc.createdByAgentId,
    createdByUserId: doc.createdByUserId,
    updatedByAgentId: doc.updatedByAgentId,
    updatedByUserId: doc.updatedByUserId,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  }));

  const hasPlanDocument = documentSummaries.some((doc) => doc.key === 'plan');
  const legacyPlanBody = hasPlanDocument ? null : extractLegacyPlanBody(task.description);

  const executionWorkspace = task.executionWorkspaces?.[0] ?? null;
  const ancestors = await buildAncestors(task.parentId);

  return {
    id: task.id,
    companyId: task.companyId ?? company.id,
    projectId: task.projectId ?? null,
    projectWorkspaceId: null,
    goalId: task.goalId ?? null,
    parentId: task.parentId ?? null,
    ancestors,
    title: task.label ?? task.task,
    description: task.description ?? null,
    status: issueStatusFromTask(task),
    priority: task.priority ?? 'medium',
    updatedAt: task.updatedAt.toISOString(),
    createdAt: task.createdAt.toISOString(),
    identifier: task.identifier ?? null,
    isUnreadForMe: false,
    lastExternalCommentAt: latestComment ? latestComment.createdAt.toISOString() : null,
    agentId: task.agentId,
    assigneeAgentId: task.assigneeAgentId ?? task.agentId,
    assigneeUserId: task.assigneeUserId ?? null,
    checkoutRunId: task.checkoutRunId ?? null,
    executionWorkspaceId: executionWorkspace?.id ?? null,
    executionWorkspacePreference: null,
    executionWorkspaceSettings: null,
    currentExecutionWorkspace: executionWorkspace
      ? {
          id: executionWorkspace.id,
          mode: executionWorkspace.mode,
          status: executionWorkspace.status,
          name: executionWorkspace.name,
          branchName: executionWorkspace.branchName,
          cwd: executionWorkspace.cwd,
          repoUrl: executionWorkspace.repoUrl,
        }
      : null,
    originKind: mapOriginKind(task.originKind),
    originId: null,
    hiddenAt: toIso(task.hiddenAt),
    labelIds: labels.map((label) => label.id),
    labels,
    documentSummaries,
    legacyPlanDocument: legacyPlanBody
      ? {
          key: 'plan',
          body: legacyPlanBody,
          source: 'issue_description',
        }
      : null,
  };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const task = await resolveIssue(id);
  if (!task) {
    return NextResponse.json({ error: 'Issue not found' }, { status: 404 });
  }

  const payload = await buildIssuePayload(task);
  if (!payload) {
    return NextResponse.json({ error: 'Issue not found' }, { status: 404 });
  }
  return NextResponse.json(payload);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const task = await resolveIssue(id);
  if (!task) {
    return NextResponse.json({ error: 'Issue not found' }, { status: 404 });
  }

  const body = await req.json();
  const updates: Record<string, unknown> = {};

  if (typeof body.title === 'string') updates.label = body.title.trim();
  if (typeof body.description === 'string') updates.description = body.description;
  if (typeof body.status === 'string') updates.issueStatus = body.status;
  if (typeof body.priority === 'string') updates.priority = body.priority;
  if (body.assigneeAgentId !== undefined) updates.assigneeAgentId = body.assigneeAgentId || null;
  if (body.assigneeUserId !== undefined) updates.assigneeUserId = body.assigneeUserId || null;
  if (body.projectId !== undefined) updates.projectId = body.projectId || null;
  if (body.parentId !== undefined) updates.parentId = body.parentId || null;
  if (body.hiddenAt !== undefined) updates.hiddenAt = body.hiddenAt ? new Date(body.hiddenAt) : null;

  const labelIds = Array.isArray(body.labelIds)
    ? body.labelIds.filter((idValue: unknown): idValue is string => typeof idValue === 'string')
    : null;

  const [updatedTaskId, comment] = await prisma.$transaction(async (tx) => {
    if (Object.keys(updates).length > 0) {
      await tx.agentTask.update({
        where: { id: task.id },
        data: updates,
      });
    }

    if (labelIds) {
      await tx.issueLabelLink.deleteMany({ where: { issueId: task.id } });
      if (labelIds.length > 0) {
        await tx.issueLabelLink.createMany({
          data: labelIds.map((labelId: string) => ({
            issueId: task.id,
            labelId,
          })),
        });
      }
    }

    let createdComment: { id: string } | null = null;
    if (typeof body.comment === 'string' && body.comment.trim()) {
      createdComment = await tx.issueComment.create({
        data: {
          issueId: task.id,
          companyId: task.companyId ?? null,
          authorUserId: session.user.id,
          body: body.comment.trim(),
        },
        select: { id: true },
      });
    }

    return [task.id, createdComment] as const;
  });

  if (comment) {
    const createdComment = await prisma.issueComment.findUnique({
      where: { id: comment.id },
    });
    if (!createdComment) {
      return NextResponse.json({ error: 'Comment failed' }, { status: 500 });
    }

    const updatedIssue = await resolveIssue(updatedTaskId);
    const payload = updatedIssue ? await buildIssuePayload(updatedIssue) : null;

    return NextResponse.json({
      ...(payload ?? {}),
      comment: {
        id: createdComment.id,
        companyId: createdComment.companyId ?? null,
        issueId: createdComment.issueId,
        authorAgentId: createdComment.authorAgentId ?? null,
        authorUserId: createdComment.authorUserId ?? null,
        body: createdComment.body,
        createdAt: createdComment.createdAt.toISOString(),
        updatedAt: createdComment.updatedAt.toISOString(),
      },
    });
  }

  const refreshed = await resolveIssue(updatedTaskId);
  const payload = refreshed ? await buildIssuePayload(refreshed) : null;
  if (!payload) {
    return NextResponse.json({ error: 'Issue not found' }, { status: 404 });
  }
  return NextResponse.json(payload);
}
