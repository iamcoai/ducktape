import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { createNativeCompanySkill, listNativeCompanySkills } from '@/lib/paperclip-native';

function normalizeSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    return NextResponse.json(await listNativeCompanySkills());
  } catch (error) {
    console.error('[PAPERCLIP_SKILLS_NATIVE_GET]', error);
    return NextResponse.json({ error: 'Company skills niet beschikbaar' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const body = await req.json();
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const markdown = typeof body?.markdown === 'string' ? body.markdown : '';
    if (!name) return NextResponse.json({ error: 'name verplicht' }, { status: 400 });
    if (!markdown) return NextResponse.json({ error: 'markdown verplicht' }, { status: 400 });

    const slug = typeof body?.slug === 'string' && body.slug.trim()
      ? normalizeSlug(body.slug)
      : normalizeSlug(name);
    const key = typeof body?.key === 'string' && body.key.trim()
      ? body.key.trim()
      : `company/native/${slug}`;

    const created = await createNativeCompanySkill({
      key,
      slug,
      name,
      description: typeof body?.description === 'string' ? body.description : null,
      markdown,
      sourceType: typeof body?.sourceType === 'string' ? body.sourceType : 'local_path',
      sourceLocator: typeof body?.sourceLocator === 'string' ? body.sourceLocator : null,
      sourceRef: typeof body?.sourceRef === 'string' ? body.sourceRef : null,
      trustLevel: typeof body?.trustLevel === 'string' ? body.trustLevel : 'markdown_only',
      compatibility: typeof body?.compatibility === 'string' ? body.compatibility : 'compatible',
      fileInventory: typeof body?.fileInventory === 'string' ? body.fileInventory : '[]',
      metadata: typeof body?.metadata === 'string' ? body.metadata : null,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error('[PAPERCLIP_SKILLS_NATIVE_POST]', error);
    return NextResponse.json({ error: 'Company skill aanmaken mislukt' }, { status: 500 });
  }
}
