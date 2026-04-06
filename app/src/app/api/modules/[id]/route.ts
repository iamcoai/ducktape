import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  getModuleWithVersions,
  uninstallModule,
} from '@/lib/module-system';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    /* Verify ownership first */
    const ownership = await prisma.platformModule.findFirst({
      where: { id, userId: session.user.id },
      select: { id: true },
    });

    if (!ownership) {
      return NextResponse.json({ error: 'Module niet gevonden' }, { status: 404 });
    }

    const mod = await getModuleWithVersions(id);

    if (!mod) {
      return NextResponse.json({ error: 'Module niet gevonden' }, { status: 404 });
    }

    return NextResponse.json(mod);
  } catch (error) {
    console.error('[MODULE_GET]', error);
    return NextResponse.json(
      { error: 'Module ophalen mislukt' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    await uninstallModule(id, session.user.id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[MODULE_DELETE]', error);

    const message = error instanceof Error ? error.message : 'Module verwijderen mislukt';
    const status = message.includes('niet gevonden') ? 404 : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
