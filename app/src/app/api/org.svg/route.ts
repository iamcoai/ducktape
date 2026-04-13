import { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { listNativePaperclipAgents } from '@/lib/paperclip-native';
import { renderOrgChartSvg, type OrgChartStyle, type OrgNode, ORG_CHART_STYLES } from '@/lib/org-chart-svg';

function buildOrgTree(rows: Array<{ id: string; name: string; role: string; status: string; reportsTo: string | null }>): OrgNode[] {
  const map = new Map<string, OrgNode>();
  for (const row of rows) {
    map.set(row.id, { id: row.id, name: row.name, role: row.role, status: row.status, reports: [] });
  }
  const roots: OrgNode[] = [];
  for (const node of map.values()) {
    const managerId = rows.find((r) => r.id === node.id)?.reportsTo ?? null;
    if (managerId && map.has(managerId)) {
      map.get(managerId)!.reports.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortTree = (nodes: OrgNode[]) => {
    nodes.sort((a, b) => a.name.localeCompare(b.name));
    for (const child of nodes) sortTree(child.reports);
  };
  sortTree(roots);
  return roots;
}

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const style = (ORG_CHART_STYLES.includes(req.nextUrl.searchParams.get('style') as OrgChartStyle)
    ? (req.nextUrl.searchParams.get('style') as OrgChartStyle)
    : 'warmth');

  const agents = await listNativePaperclipAgents();
  const tree = buildOrgTree(agents.map((agent) => ({
    id: agent.id,
    name: agent.name,
    role: agent.role,
    status: agent.status,
    reportsTo: agent.reportsTo,
  })));

  const svg = renderOrgChartSvg(tree, style);
  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml',
      'Cache-Control': 'no-cache',
    },
  });
}
