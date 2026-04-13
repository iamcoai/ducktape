import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { resolveNativePaperclipCompany } from '@/lib/paperclip-native';

function parseDetails(value: string | null): Record<string, unknown> | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const company = await resolveNativePaperclipCompany();
    const rows = await prisma.agentActivityLog.findMany({
      where: {
        OR: [
          { companyId: company.id },
          { companyId: null },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        agent: { select: { id: true, name: true } },
      },
    });

    const events = rows.map((row) => ({
      id: row.id,
      companyId: row.companyId,
      actorType: 'agent',
      actorId: row.agentId,
      action: row.action,
      entityType: row.entityType ?? 'agent_task',
      entityId: row.entityId ?? row.agentTaskId ?? row.agentId,
      details: {
        agentName: row.agent?.name ?? null,
        ...(parseDetails(row.details) ?? {}),
      },
      createdAt: row.createdAt.toISOString(),
    }));

    return NextResponse.json(events);
  } catch (error) {
    console.error('[ACTIVITY_GET]', error);
    return NextResponse.json({ error: 'Failed to load activity' }, { status: 500 });
  }
}
