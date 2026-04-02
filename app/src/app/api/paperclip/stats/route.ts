import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { paperclipGet, PAPERCLIP_COMPANY_ID } from '@/lib/paperclip';

interface PaperclipAgent {
  id: string;
  status: string;
  name: string;
}

interface PaperclipApproval {
  id: string;
  status: string;
}

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!PAPERCLIP_COMPANY_ID) {
    return NextResponse.json({
      available: false,
      runningAgents: 0,
      pendingApprovals: 0,
      totalAgents: 0,
    });
  }

  try {
    const [agents, approvals] = await Promise.allSettled([
      paperclipGet<PaperclipAgent[]>(`/companies/${PAPERCLIP_COMPANY_ID}/agents`),
      paperclipGet<PaperclipApproval[]>(`/companies/${PAPERCLIP_COMPANY_ID}/approvals?status=pending`),
    ]);

    const agentList = agents.status === 'fulfilled' ? agents.value : [];
    const approvalList = approvals.status === 'fulfilled' ? approvals.value : [];

    return NextResponse.json({
      available: true,
      runningAgents: agentList.filter((a) => a.status === 'running').length,
      pendingApprovals: approvalList.filter(
        (a) => a.status === 'pending' || a.status === 'revision_requested',
      ).length,
      totalAgents: agentList.length,
    });
  } catch {
    return NextResponse.json({
      available: false,
      runningAgents: 0,
      pendingApprovals: 0,
      totalAgents: 0,
    });
  }
}
