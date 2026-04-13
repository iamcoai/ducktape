import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { listNativePaperclipAgents } from '@/lib/paperclip-native';

type OrgNode = {
  id: string;
  name: string;
  role: string;
  status: string;
  reports: OrgNode[];
};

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

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const agents = await listNativePaperclipAgents();
  const tree = buildOrgTree(agents.map((agent) => ({
    id: agent.id,
    name: agent.name,
    role: agent.role,
    status: agent.status,
    reportsTo: agent.reportsTo,
  })));

  return NextResponse.json(tree);
}
