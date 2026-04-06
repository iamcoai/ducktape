import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseBody, z } from '@/lib/validate';
import { installTemplate } from '@/lib/module-system';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    /* Templates are global — query directly since listModules doesn't support isTemplate filter */
    const templates = await prisma.platformModule.findMany({
      where: {
        isTemplate: true,
        state: 'installed',
      },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        name: true,
        displayName: true,
        version: true,
        description: true,
        state: true,
        category: true,
        isTemplate: true,
        parentId: true,
        entityIds: true,
        installedAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(templates);
  } catch (error) {
    console.error('[TEMPLATES_GET]', error);
    return NextResponse.json(
      { error: 'Templates ophalen mislukt' },
      { status: 500 }
    );
  }
}

const InstallTemplateSchema = z.object({
  templateId: z.string().trim().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = parseBody(InstallTemplateSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const { templateId } = parsed.data;

    const mod = await installTemplate(templateId, session.user.id);

    return NextResponse.json(mod, { status: 201 });
  } catch (error) {
    console.error('[TEMPLATE_INSTALL]', error);

    const message = error instanceof Error ? error.message : 'Template installeren mislukt';
    const status = message.includes('niet gevonden') ? 404 : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
