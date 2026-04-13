import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import fs from 'fs';
import path from 'path';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ characterId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { characterId } = await params;

  // Load soul template
  const soulPath = path.join(process.cwd(), '..', 'soul', 'characters', `${characterId}.md`);
  let soulTemplate: string | null = null;
  try {
    soulTemplate = fs.readFileSync(soulPath, 'utf-8');
  } catch {
    // Try alternate path
    try {
      const altPath = path.join(process.cwd(), 'soul', 'characters', `${characterId}.md`);
      soulTemplate = fs.readFileSync(altPath, 'utf-8');
    } catch {
      soulTemplate = null;
    }
  }

  // Find matching agent in DB
  const agent = await prisma.agent.findFirst({
    where: {
      OR: [
        { id: `team-${characterId}` },
        { name: { contains: characterId } },
      ],
    },
    select: {
      id: true,
      name: true,
      status: true,
      role: true,
      model: true,
      heartbeatEnabled: true,
    },
  });

  // Find projects this agent is assigned to
  const projectAgents = await prisma.projectAgent.findMany({
    where: agent ? { agentId: agent.id } : { agentId: 'none' },
    include: {
      project: {
        select: { id: true, name: true, status: true, description: true },
      },
    },
  });

  // Fetch tasks separately
  const tasks = agent ? await prisma.agentTask.findMany({
    where: { agentId: agent.id },
    orderBy: { updatedAt: 'desc' },
    take: 20,
    select: {
      id: true, task: true, label: true, status: true,
      priority: true, progress: true, createdAt: true, updatedAt: true, completedAt: true,
    },
  }) : [];

  const taskCount = agent ? await prisma.agentTask.count({ where: { agentId: agent.id } }) : 0;

  return NextResponse.json({
    characterId,
    soulTemplate,
    agent: agent ?? null,
    tasks,
    projects: projectAgents.map((pa) => ({
      ...pa.project,
      role: pa.role,
    })),
    counts: {
      tasks: taskCount,
      approvals: 0,
      projects: projectAgents.length,
    },
  });
}
