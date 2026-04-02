import { prisma } from '@/lib/prisma';
import { logKnowledgeQuery } from '@/lib/task-tracker';

/**
 * Query knowledge documents relevant to an agent's task.
 * Pure SQL — no vector DB needed.
 *
 * Scoring (inspired by Context-Hub BM25 field weights):
 *   keywords match: 4x
 *   tags match:     3x
 *   name match:     2x (exact) / 1x (token)
 *   abstract match: 1x
 *   content match:  0.5x (fallback)
 */
export async function queryKnowledgeForAgent(
  agentId: string,
  query: string,
  options?: { limit?: number; userId?: string; agentTaskId?: string }
): Promise<
  Array<{
    content: string;
    source: string;
    fileId: string;
    abstract: string;
    category: string;
    relevance: number;
  }>
> {
  const agent = await prisma.agent.findUnique({
    where: { id: agentId },
    select: { tools: true },
  });

  const meta = agent?.tools ? JSON.parse(agent.tools) : {};
  const knowledgeIds: string[] = meta.knowledgeIds || [];
  const knowledgeCategories: string[] = meta.knowledgeCategories || [];
  const knowledgeMode: string = meta.knowledgeMode || 'manual';

  // Build where clause
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: Record<string, any> = { type: 'FILE' };
  if (knowledgeMode === 'manual' && knowledgeIds.length > 0) {
    where.id = { in: knowledgeIds };
  } else if (knowledgeCategories.length > 0) {
    where.category = { in: knowledgeCategories };
  }

  const files = await prisma.knowledgeFile.findMany({
    where,
    select: {
      id: true,
      name: true,
      content: true,
      tags: true,
      abstract: true,
      keywords: true,
      category: true,
      wordCount: true,
    },
  });

  // Tokenize query
  const queryTokens = query
    .toLowerCase()
    .split(/[\s,.\-\/]+/)
    .filter(t => t.length > 2);
  const lowerQuery = query.toLowerCase();

  // Score each document
  const scored = files.map(file => {
    let score = 0;

    // Keywords match (4x)
    if (file.keywords) {
      const kw = file.keywords.toLowerCase();
      for (const token of queryTokens) {
        if (kw.includes(token)) score += 4;
      }
    }

    // Tags match (3x)
    if (file.tags) {
      const tags = file.tags.toLowerCase();
      for (const token of queryTokens) {
        if (tags.includes(token)) score += 3;
      }
    }

    // Name match (2x exact, 1x token)
    if (file.name.toLowerCase().includes(lowerQuery)) score += 2;
    for (const token of queryTokens) {
      if (file.name.toLowerCase().includes(token)) score += 1;
    }

    // Abstract match (1x)
    if (file.abstract?.toLowerCase().includes(lowerQuery)) score += 1;

    // Content fallback (0.5x)
    if (score === 0 && file.content?.toLowerCase().includes(lowerQuery)) {
      score += 0.5;
    }

    return {
      content: file.content || '',
      source: file.name,
      fileId: file.id,
      abstract: file.abstract || '',
      category: file.category || 'other',
      relevance: score,
    };
  });

  const results = scored
    .filter(f => f.relevance > 0)
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, options?.limit || 5);

  // Log which knowledge docs were accessed (for SOL-48 agent activity feed)
  if (results.length > 0) {
    await logKnowledgeQuery({
      agentId,
      agentTaskId: options?.agentTaskId,
      fileIds: results.map(r => r.fileId),
      query,
    });
  }

  return results;
}
