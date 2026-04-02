import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/knowledge/agent-usage
 *
 * Returns recently accessed knowledge files by agents.
 * Used by the "Laatst gebruikt door agents" sidebar on the Knowledge page (SOL-48).
 *
 * Query params:
 *   limit  — number of files to return (default 10)
 *   since  — ISO date string to filter activity (default: last 7 days)
 */
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const limit = Math.min(parseInt(searchParams.get('limit') || '10', 10), 50);
  const sinceParam = searchParams.get('since');
  const since = sinceParam ? new Date(sinceParam) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  // Find all knowledge_query activity logs since the cutoff
  const activities = await prisma.agentActivityLog.findMany({
    where: {
      action: 'knowledge_query',
      createdAt: { gte: since },
    },
    include: {
      agent: { select: { id: true, name: true, icon: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200, // process in memory
  });

  // Extract fileId → last-accessed map
  const fileAccess: Record<string, { lastAt: Date; agentNames: Set<string>; count: number }> = {};

  for (const a of activities) {
    if (!a.details) continue;
    try {
      const d = JSON.parse(a.details);
      const fileIds: string[] = d.fileIds || [];
      for (const fid of fileIds) {
        if (!fileAccess[fid]) {
          fileAccess[fid] = { lastAt: a.createdAt, agentNames: new Set(), count: 0 };
        }
        fileAccess[fid].count += 1;
        fileAccess[fid].agentNames.add(a.agent.name);
        if (a.createdAt > fileAccess[fid].lastAt) {
          fileAccess[fid].lastAt = a.createdAt;
        }
      }
    } catch { /* ignore */ }
  }

  // Rank by most recently accessed
  const ranked = Object.entries(fileAccess)
    .sort((a, b) => b[1].lastAt.getTime() - a[1].lastAt.getTime())
    .slice(0, limit);

  if (ranked.length === 0) return NextResponse.json([]);

  const fileIds = ranked.map(([fid]) => fid);
  const files = await prisma.knowledgeFile.findMany({
    where: { id: { in: fileIds } },
    select: { id: true, name: true, category: true, abstract: true },
  });
  const fileMap = Object.fromEntries(files.map(f => [f.id, f]));

  const results = ranked
    .map(([fid, meta]) => ({
      file: fileMap[fid],
      lastUsedAt: meta.lastAt,
      usageCount: meta.count,
      usedByAgents: Array.from(meta.agentNames),
    }))
    .filter(r => r.file); // skip if file was deleted

  return NextResponse.json(results);
}
