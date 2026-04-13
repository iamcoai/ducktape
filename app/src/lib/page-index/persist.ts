/**
 * Persist a PageIndex tree to the Prisma `KnowledgeNode` table.
 *
 * Replaces existing nodes for the file (full re-index) so re-running on a
 * changed document does not leave stale rows.
 */
import { prisma } from '@/lib/prisma';
import type { MarkdownTree, TreeNode } from './build-md';

export async function persistTree(
  fileId: string,
  tree: MarkdownTree
): Promise<{ inserted: number }> {
  await prisma.knowledgeNode.deleteMany({ where: { fileId } });

  let inserted = 0;
  async function walk(
    nodes: TreeNode[],
    depth: number,
    parentNodeId: string | null
  ): Promise<void> {
    for (const node of nodes) {
      const hasChildren = node.nodes.length > 0;
      const created = await prisma.knowledgeNode.create({
        data: {
          fileId,
          parentNodeId,
          depth,
          nodeKey: node.nodeId,
          title: node.title,
          // For leaves we keep the full text; for branches we omit text but
          // keep title (the LLM router will recurse based on titles).
          text: hasChildren ? null : node.text,
          summary: null,
          startLine: node.lineNum,
          endLine: null,
          tokenCount: node.tokenCount,
        },
      });
      inserted++;
      if (hasChildren) {
        await walk(node.nodes, depth + 1, created.id);
      }
    }
  }
  await walk(tree.structure, 0, null);
  return { inserted };
}
