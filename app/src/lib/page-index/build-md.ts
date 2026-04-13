/**
 * PageIndex Markdown tree builder — TypeScript port.
 *
 * 1:1 port of the algorithm in
 *   pageindex-reference/pageindex/page_index_md.py
 *
 * Functions ported:
 *   - extractNodesFromMarkdown    (extract_nodes_from_markdown)
 *   - extractNodeTextContent      (extract_node_text_content)
 *   - countTokensInNodes          (update_node_list_with_text_token_count)
 *   - thinTreeForIndex            (tree_thinning_for_index)
 *   - buildTreeFromNodes          (build_tree_from_nodes)
 *   - mdToTree                    (md_to_tree)
 *
 * Differences from Python:
 *   - js-tiktoken instead of tiktoken (or naive char/4 fallback if dep not installed)
 *   - We do NOT call an LLM for summaries in this initial port; summaries are
 *     filled in by a separate optional step (build-md-summaries.ts) so we can
 *     index documents instantly without LLM round-trips.
 */

export interface RawNode {
  title: string;
  lineNum: number; // 1-indexed line number where the header appears
  level: number; // 1..6 for h1..h6
  text: string; // header line + body until next header at same/higher level
  textTokenCount?: number;
}

export interface TreeNode {
  title: string;
  nodeId: string; // hierarchical key like "0001", "0001.0002"
  text: string;
  lineNum: number;
  tokenCount: number;
  nodes: TreeNode[];
}

export interface MarkdownTree {
  docName: string;
  lineCount: number;
  structure: TreeNode[];
}

const HEADER_PATTERN = /^(#{1,6})\s+(.+)$/;
const CODE_FENCE_PATTERN = /^```/;

/* ------------------------------------------------------------------ */
/*  Token counting — js-tiktoken if available, fallback otherwise      */
/* ------------------------------------------------------------------ */

let cachedEncoder: { encode: (s: string) => Iterable<number> | number[] } | null =
  null;
let encoderLoadAttempted = false;

async function getEncoder() {
  if (cachedEncoder || encoderLoadAttempted) return cachedEncoder;
  encoderLoadAttempted = true;
  try {
    const mod = (await import('js-tiktoken')) as unknown as {
      encodingForModel: (m: string) => {
        encode: (s: string) => Iterable<number> | number[];
      };
    };
    cachedEncoder = mod.encodingForModel('gpt-4o');
  } catch {
    cachedEncoder = null;
  }
  return cachedEncoder;
}

/** Approximate token counter. Uses js-tiktoken if installed, else 4-char heuristic. */
export async function countTokens(text: string): Promise<number> {
  if (!text) return 0;
  const enc = await getEncoder();
  if (enc) {
    const arr = enc.encode(text);
    return Array.isArray(arr) ? arr.length : Array.from(arr).length;
  }
  // Fallback: ~4 characters per token (OpenAI rule of thumb)
  return Math.ceil(text.length / 4);
}

/* ------------------------------------------------------------------ */
/*  extract_nodes_from_markdown                                        */
/* ------------------------------------------------------------------ */

function extractNodesFromMarkdown(
  markdown: string
): { headers: { title: string; lineNum: number }[]; lines: string[] } {
  const lines = markdown.split('\n');
  const headers: { title: string; lineNum: number }[] = [];
  let inCodeBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const stripped = lines[i].trim();
    if (CODE_FENCE_PATTERN.test(stripped)) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (!stripped) continue;
    if (inCodeBlock) continue;
    const match = HEADER_PATTERN.exec(stripped);
    if (match) {
      headers.push({ title: match[2].trim(), lineNum: i + 1 });
    }
  }
  return { headers, lines };
}

/* ------------------------------------------------------------------ */
/*  extract_node_text_content                                          */
/* ------------------------------------------------------------------ */

function extractNodeTextContent(
  headers: { title: string; lineNum: number }[],
  lines: string[]
): RawNode[] {
  const all: RawNode[] = [];
  for (const h of headers) {
    const lineContent = lines[h.lineNum - 1];
    const m = /^(#{1,6})/.exec(lineContent);
    if (!m) continue;
    all.push({
      title: h.title,
      lineNum: h.lineNum,
      level: m[1].length,
      text: '',
    });
  }

  for (let i = 0; i < all.length; i++) {
    const start = all[i].lineNum - 1;
    const end = i + 1 < all.length ? all[i + 1].lineNum - 1 : lines.length;
    all[i].text = lines.slice(start, end).join('\n').trim();
  }
  return all;
}

/* ------------------------------------------------------------------ */
/*  update_node_list_with_text_token_count                             */
/*  Adds combined text token count (own text + all descendant texts).  */
/* ------------------------------------------------------------------ */

function findAllChildren(parentIdx: number, parentLevel: number, list: RawNode[]) {
  const indices: number[] = [];
  for (let i = parentIdx + 1; i < list.length; i++) {
    if (list[i].level <= parentLevel) break;
    indices.push(i);
  }
  return indices;
}

async function countTokensInNodes(list: RawNode[]): Promise<RawNode[]> {
  const result = list.map((n) => ({ ...n }));
  for (let i = result.length - 1; i >= 0; i--) {
    const node = result[i];
    const childrenIdx = findAllChildren(i, node.level, result);
    let total = node.text;
    for (const ci of childrenIdx) {
      const ct = result[ci].text;
      if (ct) total += '\n' + ct;
    }
    node.textTokenCount = await countTokens(total);
  }
  return result;
}

/* ------------------------------------------------------------------ */
/*  tree_thinning_for_index                                            */
/* ------------------------------------------------------------------ */

async function thinTreeForIndex(
  list: RawNode[],
  minNodeTokens: number
): Promise<RawNode[]> {
  const result = list.map((n) => ({ ...n }));
  const toRemove = new Set<number>();

  for (let i = result.length - 1; i >= 0; i--) {
    if (toRemove.has(i)) continue;
    const node = result[i];
    const total = node.textTokenCount ?? 0;
    if (total < minNodeTokens) {
      const childrenIdx = findAllChildren(i, node.level, result);
      const childTexts: string[] = [];
      for (const ci of [...childrenIdx].sort((a, b) => a - b)) {
        if (toRemove.has(ci)) continue;
        const ct = result[ci].text;
        if (ct.trim()) childTexts.push(ct);
        toRemove.add(ci);
      }
      if (childTexts.length > 0) {
        let merged = node.text;
        for (const ct of childTexts) {
          if (merged && !merged.endsWith('\n')) merged += '\n\n';
          merged += ct;
        }
        result[i].text = merged;
        result[i].textTokenCount = await countTokens(merged);
      }
    }
  }
  return result.filter((_, idx) => !toRemove.has(idx));
}

/* ------------------------------------------------------------------ */
/*  build_tree_from_nodes                                              */
/* ------------------------------------------------------------------ */

function buildTreeFromNodes(list: RawNode[]): TreeNode[] {
  if (list.length === 0) return [];
  const stack: { node: TreeNode; level: number }[] = [];
  const roots: TreeNode[] = [];
  let counter = 1;

  for (const raw of list) {
    const tree: TreeNode = {
      title: raw.title,
      nodeId: String(counter).padStart(4, '0'),
      text: raw.text,
      lineNum: raw.lineNum,
      tokenCount: raw.textTokenCount ?? 0,
      nodes: [],
    };
    counter++;

    while (stack.length > 0 && stack[stack.length - 1].level >= raw.level) {
      stack.pop();
    }
    if (stack.length === 0) {
      roots.push(tree);
    } else {
      stack[stack.length - 1].node.nodes.push(tree);
    }
    stack.push({ node: tree, level: raw.level });
  }
  return roots;
}

/* ------------------------------------------------------------------ */
/*  mdToTree — main entry point                                        */
/* ------------------------------------------------------------------ */

export interface MdToTreeOptions {
  docName: string;
  thinning?: boolean;
  minTokenThreshold?: number;
}

export async function mdToTree(
  markdown: string,
  options: MdToTreeOptions
): Promise<MarkdownTree> {
  const lineCount = markdown.split('\n').length;
  const { headers, lines } = extractNodesFromMarkdown(markdown);
  let nodes = extractNodeTextContent(headers, lines);
  if (options.thinning) {
    nodes = await countTokensInNodes(nodes);
    nodes = await thinTreeForIndex(nodes, options.minTokenThreshold ?? 5000);
  } else {
    // Even when not thinning, fill in token counts so the persisted nodes are useful
    nodes = await countTokensInNodes(nodes);
  }
  const structure = buildTreeFromNodes(nodes);
  // Stamp hierarchical node ids ("0001", "0001.0002", etc.) for later retrieval routing.
  stampHierarchicalIds(structure);
  return {
    docName: options.docName,
    lineCount,
    structure,
  };
}

function stampHierarchicalIds(nodes: TreeNode[], prefix = ''): void {
  nodes.forEach((node, idx) => {
    const segment = String(idx + 1).padStart(4, '0');
    node.nodeId = prefix ? `${prefix}.${segment}` : segment;
    if (node.nodes.length > 0) {
      stampHierarchicalIds(node.nodes, node.nodeId);
    }
  });
}
