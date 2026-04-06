import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseBody, z } from '@/lib/validate';
import { upgradeModule } from '@/lib/module-system';

const UpgradeSchema = z.object({
  version: z.string().trim().min(1).max(50),
  changelog: z.string().trim().max(5000).optional(),
  manifest: z.record(z.unknown()).optional(),
  entityIds: z.array(z.string()).optional(),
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

    /* Verify ownership */
    const existing = await prisma.platformModule.findFirst({
      where: { id, userId: session.user.id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Module niet gevonden' }, { status: 404 });
    }

    const parsed = parseBody(UpgradeSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const { version, changelog, manifest, entityIds } = parsed.data;

    await upgradeModule(id, {
      version,
      changelog: changelog ?? '',
      manifest,
      entityIds,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[MODULE_UPGRADE]', error);

    const message = error instanceof Error ? error.message : 'Module upgraden mislukt';
    const status = message.includes('niet gevonden') ? 404 : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
