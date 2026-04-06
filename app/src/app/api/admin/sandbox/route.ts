import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getSandboxConfig } from '@/lib/sandbox-enforcer';

/* ------------------------------------------------------------------ */
/*  GET  — Return sandbox config for a user (defaults if none exists)  */
/* ------------------------------------------------------------------ */

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Admin can query any user's config via ?userId=...
    // Non-admin can only see their own
    const { searchParams } = new URL(req.url);
    const targetUserId = session.user.role === 'ADMIN'
      ? (searchParams.get('userId') ?? session.user.id)
      : session.user.id;

    const config = await getSandboxConfig(targetUserId);

    return NextResponse.json(config);
  } catch (error) {
    console.error('[admin/sandbox] GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch sandbox config' },
      { status: 500 }
    );
  }
}

/* ------------------------------------------------------------------ */
/*  PUT  — Update sandbox config (admin only)                          */
/* ------------------------------------------------------------------ */

export async function PUT(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const {
      userId,
      maxAgents,
      maxKnowledgeDocs,
      maxProjectCount,
      allowedTools,
      blockedTools,
      permissionLevel,
      customBaseUrl,
      maxTokenBudgetDaily,
    } = body as {
      userId: string;
      maxAgents?: number;
      maxKnowledgeDocs?: number;
      maxProjectCount?: number;
      allowedTools?: string[];
      blockedTools?: string[];
      permissionLevel?: number;
      customBaseUrl?: string | null;
      maxTokenBudgetDaily?: number;
    };

    if (!userId) {
      return NextResponse.json(
        { error: 'userId is required' },
        { status: 400 }
      );
    }

    // Verify target user exists
    const targetUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!targetUser) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Build update data — only include fields that were provided
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updateData: Record<string, any> = {};
    if (maxAgents !== undefined) updateData.maxAgents = maxAgents;
    if (maxKnowledgeDocs !== undefined) updateData.maxKnowledgeDocs = maxKnowledgeDocs;
    if (maxProjectCount !== undefined) updateData.maxProjectCount = maxProjectCount;
    if (allowedTools !== undefined) updateData.allowedTools = JSON.stringify(allowedTools);
    if (blockedTools !== undefined) updateData.blockedTools = JSON.stringify(blockedTools);
    if (permissionLevel !== undefined) updateData.permissionLevel = permissionLevel;
    if (customBaseUrl !== undefined) updateData.customBaseUrl = customBaseUrl;
    if (maxTokenBudgetDaily !== undefined) updateData.maxTokenBudgetDaily = maxTokenBudgetDaily;

    // Upsert: create with defaults if missing, update provided fields
    const config = await prisma.clientSandboxConfig.upsert({
      where: { userId },
      create: {
        userId,
        ...updateData,
      },
      update: updateData,
    });

    // Log the config change
    await prisma.sessionAuditEntry.create({
      data: {
        userId: session.user.id,
        action: 'SANDBOX_CONFIG_UPDATE',
        entityType: 'ClientSandboxConfig',
        entityId: config.id,
        summary: `Sandbox config updated for user ${targetUser.name ?? targetUser.email}`,
        metadata: JSON.stringify(updateData),
      },
    });

    return NextResponse.json(config);
  } catch (error) {
    console.error('[admin/sandbox] PUT error:', error);
    return NextResponse.json(
      { error: 'Failed to update sandbox config' },
      { status: 500 }
    );
  }
}
