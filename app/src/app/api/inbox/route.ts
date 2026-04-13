import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const userId = session.user.id;
  const isAdmin = session.user.role === 'ADMIN';

  try {
    // Fetch approvals (admin sees all, user sees their own decisions)
    const approvals = await prisma.approval.findMany({
      where: isAdmin ? {} : { decidedByUserId: userId },
      orderBy: { updatedAt: 'desc' },
      take: 50,
      include: {
        requestedByAgent: {
          select: { id: true, name: true, icon: true },
        },
      },
    });

    // Fetch notifications for this user
    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: [{ read: 'asc' }, { createdAt: 'desc' }],
      take: 50,
    });

    // Fetch recent agent tasks (admin sees all, user sees requested by them)
    const agentTasks = await prisma.agentTask.findMany({
      where: isAdmin
        ? { hiddenAt: null }
        : { requesterId: userId, hiddenAt: null },
      orderBy: { updatedAt: 'desc' },
      take: 50,
      include: {
        agent: {
          select: { id: true, name: true, icon: true },
        },
        assigneeAgent: {
          select: { id: true, name: true, icon: true },
        },
      },
    });

    // Counts for sidebar badges
    const pendingApprovals = approvals.filter((a) => a.status.toLowerCase() === 'pending').length;
    const unreadNotifications = notifications.filter((n) => !n.read).length;
    const activeTasks = agentTasks.filter((t) =>
      t.status === 'QUEUED' || t.status === 'RUNNING'
    ).length;

    return NextResponse.json({
      approvals: approvals.map((a) => ({
        id: a.id,
        type: a.type,
        status: a.status,
        payload: safeParseJson(a.payload),
        requestedByAgent: a.requestedByAgent,
        decisionNote: a.decisionNote,
        decidedByUserId: a.decidedByUserId,
        decidedAt: a.decidedAt,
        createdAt: a.createdAt,
        updatedAt: a.updatedAt,
      })),
      notifications: notifications.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        link: n.link,
        read: n.read,
        actorId: n.actorId,
        metadata: safeParseJson(n.metadata),
        createdAt: n.createdAt,
      })),
      agentTasks: agentTasks.map((t) => ({
        id: t.id,
        task: t.task,
        label: t.label,
        description: t.description,
        status: t.status,
        priority: t.priority,
        progress: t.progress,
        agent: t.agent,
        assigneeAgent: t.assigneeAgent,
        output: t.output ? t.output.slice(0, 500) : null,
        error: t.error ? t.error.slice(0, 300) : null,
        startedAt: t.startedAt,
        completedAt: t.completedAt,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
      })),
      counts: {
        pendingApprovals,
        unreadNotifications,
        activeTasks,
        total: pendingApprovals + unreadNotifications + activeTasks,
      },
    });
  } catch (error) {
    console.error('[INBOX_GET]', error);
    return NextResponse.json({ error: 'Inbox laden mislukt' }, { status: 500 });
  }
}

function safeParseJson(value: string | null | undefined): Record<string, unknown> | null {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
