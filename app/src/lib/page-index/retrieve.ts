/**
 * PageIndex retrieval helpers — TypeScript port of
 *   pageindex-reference/pageindex/retrieve.py
 *
 * Functions:
 *   - getDocumentStructure(fileId)         -> tree without text (for LLM routing)
 *   - getNodeContent(fileId, nodeKey)      -> full text for a specific node
 *   - searchNodesByText(fileId, query)     -> simple field search across nodes
 */
import { prisma } from '@/lib/prisma';

export interface RetrievalNode {
  id: string;
  nodeKey: string;
  title: string;
  depth: number;
  tokenCount: number;
  hasChildren: boolean;
  children: RetrievalNode[];
}

export async function getDocumentStructure(
  fileId: string
): Promise<RetrievalNode[]> {
  const flat = await prisma.knowledgeNode.findMany({
    where: { fileId },
    orderBy: [{ depth: 'asc' }, { nodeKey: 'asc' }],
  });
  if (flat.length === 0) return [];

  type Tmp = RetrievalNode & { _parentId: string | null };
  const map = new Map<string, Tmp>();
  for (const r of flat) {
    map.set(r.id, {
      id: r.id,
      nodeKey: r.nodeKey,
      title: r.title,
      depth: r.depth,
      tokenCount: r.tokenCount,
      hasChildren: false,
      children: [],
      _parentId: r.parentNodeId,
    });
  }
  const roots: RetrievalNode[] = [];
  for (const node of map.values()) {
    if (node._parentId && map.has(node._parentId)) {
      const parent = map.get(node._parentId)!;
      parent.children.push(node);
      parent.hasChildren = true;
    } else {
      roots.push(node);
    }
  }
  // Strip _parentId before returning
  const strip = (n: Tmp): RetrievalNode => ({
    id: n.id,
    nodeKey: n.nodeKey,
    title: n.title,
    depth: n.depth,
    tokenCount: n.tokenCount,
    hasChildren: n.hasChildren,
    children: n.children.map((c) => strip(c as Tmp)),
  });
  return roots.map(strip as (n: RetrievalNode) => RetrievalNode) as RetrievalNode[];
}

export async function getNodeContent(fileId: string, nodeKey: string) {
  return prisma.knowledgeNode.findFirst({
    where: { fileId, nodeKey },
    select: {
      id: true,
      nodeKey: true,
      title: true,
      text: true,
      summary: true,
      startLine: true,
      endLine: true,
      depth: true,
    },
  });
}

export async function searchNodesByText(
  fileId: string,
  query: string,
  limit = 5
) {
  if (!query.trim()) return [];

  // Tokenize so multi-word queries match nodes that contain ANY token
  // (instead of requiring the literal phrase). Adopted retrieval pattern
  // from PageIndex's recursive query routing where each step can match
  // sub-segments of the query.
  const tokens = query
    .toLowerCase()
    .split(/[\s,.\-/]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1);

  const orClauses = (tokens.length > 0 ? tokens : [query.trim()]).flatMap(
    (token) => [
      { title: { contains: token } },
      { text: { contains: token } },
      { summary: { contains: token } },
    ]
  );

  const rows = await prisma.knowledgeNode.findMany({
    where: {
      fileId,
      OR: orClauses,
    },
    orderBy: [{ depth: 'asc' }, { nodeKey: 'asc' }],
    take: limit * 4,
    select: {
      id: true,
      nodeKey: true,
      title: true,
      text: true,
      summary: true,
      depth: true,
    },
  });

  // Score by token hits, prefer leaves (have text) over branches.
  const scored = rows.map((r) => {
    const haystack = `${r.title} ${r.text ?? ''} ${r.summary ?? ''}`.toLowerCase();
    let score = 0;
    for (const t of tokens) {
      if (haystack.includes(t)) score += 1;
    }
    if (r.text && r.text.length > 0) score += 0.5;
    return { row: r, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.row);
}
