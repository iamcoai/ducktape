import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureAppToggles } from '@/lib/app-registry';

export async function GET() {
  try {
    // Ensure all app toggles exist (idempotent)
    await ensureAppToggles();

    const apps = await prisma.appToggle.findMany({
      orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }],
    });

    return NextResponse.json(apps);
  } catch (error) {
    console.error('Apps GET error:', error);
    return NextResponse.json({ error: 'Failed to load apps' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as { role?: string }).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const { appId, enabled } = await req.json();

    if (!appId || typeof enabled !== 'boolean') {
      return NextResponse.json({ error: 'appId and enabled are required' }, { status: 400 });
    }

    // Don't allow toggling core apps
    const app = await prisma.appToggle.findUnique({ where: { appId } });
    if (!app) {
      return NextResponse.json({ error: 'App not found' }, { status: 404 });
    }
    if (app.category === 'core') {
      return NextResponse.json({ error: 'Core apps cannot be toggled' }, { status: 400 });
    }

    const updated = await prisma.appToggle.update({
      where: { appId },
      data: { enabled },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Apps PATCH error:', error);
    return NextResponse.json({ error: 'Failed to update app' }, { status: 500 });
  }
}
