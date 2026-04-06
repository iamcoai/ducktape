import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { seedBaseTemplates } from '@/lib/module-system';

export async function POST() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    /* Only admins can seed base templates */
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Alleen beheerders kunnen templates aanmaken' },
        { status: 403 }
      );
    }

    await seedBaseTemplates(session.user.id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[MODULES_SEED]', error);
    return NextResponse.json(
      { error: 'Templates seeden mislukt' },
      { status: 500 }
    );
  }
}
