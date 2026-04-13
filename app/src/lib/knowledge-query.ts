import { prisma } from '@/lib/prisma';
import { logKnowledgeQuery } from '@/lib/task-tracker';
import { parseAgentToolsMetaJson } from '@/lib/agent-tools-meta';
import { searchNodesByText } from '@/lib/page-index/retrieve';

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
 *
 * If a file has been indexed by PageIndex (KnowledgeNode rows exist),
 * the returned `content` is the most relevant node's text (or summary)
 * instead of the entire file. This is the RAG-quality boost adopted from
 *   pageindex-reference/pageindex/retrieve.py
 */
export async function queryKnowledgeForAgent(
  agentId: string,
  query: string,
  options?: {
    limit?: number;
    userId?: string;
    agentTaskId?: string;
    /**
     * Restrict the search to documents that are explicitly linked to this
     * Project via ProjectKnowledgeFile. When set, this *overrides* the
     * agent's own knowledgeIds list — the project owner has the final say
     * on what an agent can see while working on their project.
     */
    projectId?: string;
  }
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

  const meta = parseAgentToolsMetaJson(agent?.tools);
  const knowledgeIds: string[] = meta.knowledgeIds || [];
  const knowledgeCategories: string[] = [];
  const knowledgeMode: string = meta.knowledgeMode || 'manual';

  // If a project context is given, look up its whitelisted knowledge files.
  let projectFileIds: string[] | null = null;
  if (options?.projectId) {
    const links = await prisma.projectKnowledgeFile.findMany({
      where: { projectId: options.projectId },
      orderBy: { priority: 'desc' },
      select: { knowledgeFileId: true },
    });
    projectFileIds = links.map((l) => l.knowledgeFileId);
  }

  // Build where clause
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: Record<string, any> = { type: 'FILE' };
  if (projectFileIds !== null) {
    // Project context takes precedence: only the whitelisted files are visible.
    if (projectFileIds.length === 0) {
      // No whitelisted files for this project → return nothing.
      return [];
    }
    where.id = { in: projectFileIds };
  } else if (knowledgeMode === 'manual' && knowledgeIds.length > 0) {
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
      path: true,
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

    // Wiki prefix boost — the compiled company wiki wins over raw sources.
    // Wiki pages are onderhouden door de Wiki Maintainer agent en bevatten
    // pre-gesynthetiseerde context; die moet altijd hoger scoren dan een
    // rauwe BM25 hit op een bron document.
    if (file.path && file.path.startsWith('/Wiki/') && score > 0) {
      score *= 2;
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

  // PageIndex enrichment: for each top-scoring file, if a hierarchical
  // index exists, replace `content` with the best-matching node's text or
  // summary. Drastically reduces token usage while improving relevance.
  for (const r of results) {
    const nodes = await searchNodesByText(r.fileId, query, 2);
    if (nodes.length > 0) {
      r.content = nodes
        .map((n) => {
          // Leaf nodes in PageIndex include their own heading line in `text`,
          // so we don't add an extra `## title` prefix; for branch nodes
          // (which only have summary) we synthesize one.
          if (n.text && n.text.trim().length > 0) return n.text;
          return `## ${n.title}\n${n.summary ?? ''}`;
        })
        .join('\n\n');
      // Bump relevance slightly to prefer indexed files
      r.relevance += 0.5;
    }
  }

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
