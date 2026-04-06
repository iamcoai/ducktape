import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { parseBody, z } from '@/lib/validate';
import { rollbackModule } from '@/lib/module-system';

const RollbackSchema = z.object({
  targetVersion: z.string().trim().min(1).max(50),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const parsed = parseBody(RollbackSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const { targetVersion } = parsed.data;

    const mod = await rollbackModule(id, targetVersion, session.user.id);

    return NextResponse.json(mod);
  } catch (error) {
    console.error('[MODULE_ROLLBACK]', error);

    const message = error instanceof Error ? error.message : 'Module rollback mislukt';
    const status = message.includes('niet gevonden') ? 404 : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
