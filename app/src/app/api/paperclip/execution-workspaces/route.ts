import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import {
  createNativeExecutionWorkspace,
  listNativeExecutionWorkspaces,
} from '@/lib/paperclip-native';

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    return NextResponse.json(await listNativeExecutionWorkspaces());
  } catch (error) {
    console.error('[PAPERCLIP_EXECUTION_WORKSPACES_GET]', error);
    return NextResponse.json({ error: 'Execution workspaces niet beschikbaar' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const body = await req.json();
    if (!body?.name || typeof body.name !== 'string') {
      return NextResponse.json({ error: 'name verplicht' }, { status: 400 });
    }

    const workspace = await createNativeExecutionWorkspace({
      name: body.name.trim(),
      mode: typeof body.mode === 'string' ? body.mode : null,
      strategyType: typeof body.strategyType === 'string' ? body.strategyType : null,
      projectId: typeof body.projectId === 'string' ? body.projectId : null,
      sourceTaskId: typeof body.sourceTaskId === 'string' ? body.sourceTaskId : null,
      cwd: typeof body.cwd === 'string' ? body.cwd : null,
      repoUrl: typeof body.repoUrl === 'string' ? body.repoUrl : null,
      baseRef: typeof body.baseRef === 'string' ? body.baseRef : null,
      branchName: typeof body.branchName === 'string' ? body.branchName : null,
      providerType: typeof body.providerType === 'string' ? body.providerType : null,
      providerRef: typeof body.providerRef === 'string' ? body.providerRef : null,
      metadata: typeof body.metadata === 'string' ? body.metadata : null,
    });

    return NextResponse.json(workspace, { status: 201 });
  } catch (error) {
    console.error('[PAPERCLIP_EXECUTION_WORKSPACES_POST]', error);
    return NextResponse.json({ error: 'Execution workspace aanmaken mislukt' }, { status: 500 });
  }
}
