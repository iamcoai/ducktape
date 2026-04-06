import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { parseBody, z } from '@/lib/validate';
import {
  listModules,
  createModule,
} from '@/lib/module-system';

const ModuleCreateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  displayName: z.string().trim().min(1).max(255),
  category: z.enum(['agents', 'knowledge', 'projects', 'workflows', 'custom']).optional(),
  description: z.string().trim().max(2000).optional(),
  entityType: z.string().trim().optional().or(z.null()),
  entityIds: z.array(z.string()).optional(),
  templateId: z.string().optional().or(z.null()),
  manifest: z.record(z.unknown()).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category') ?? undefined;
    const state = searchParams.get('state') ?? undefined;

    const modules = await listModules(session.user.id, { category, state });

    return NextResponse.json(modules);
  } catch (error) {
    console.error('[MODULES_GET]', error);
    return NextResponse.json(
      { error: 'Modules ophalen mislukt' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = parseBody(ModuleCreateSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const { name, displayName, category, description, entityType, entityIds, templateId, manifest } = parsed.data;

    const mod = await createModule({
      name,
      displayName,
      category: category ?? 'custom',
      description: description ?? '',
      entityType: entityType ?? undefined,
      entityIds: entityIds ?? [],
      templateId: templateId ?? undefined,
      manifest: manifest ?? {},
      userId: session.user.id,
    });

    return NextResponse.json(mod, { status: 201 });
  } catch (error) {
    console.error('[MODULES_POST]', error);
    return NextResponse.json(
      { error: 'Module aanmaken mislukt' },
      { status: 500 }
    );
  }
}
