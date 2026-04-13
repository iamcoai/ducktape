/**
 * POST /api/wiki/maintain
 *
 * Triggert de Wiki Maintainer agent manueel. Admin-only voor nu.
 *
 * Optionele body:
 *   { sinceIso?: string, dryRun?: boolean }
 *
 * Returnt een overzicht van geraakte pages en fouten.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { runMaintainer } from '@/lib/wiki/maintainer';

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    }

    let body: { sinceIso?: string; dryRun?: boolean } = {};
    try {
      body = await req.json();
    } catch {
      /* no body is fine */
    }

    const sinceOverride = body.sinceIso ? new Date(body.sinceIso) : undefined;
    if (body.sinceIso && Number.isNaN(sinceOverride!.getTime())) {
      return NextResponse.json(
        { error: 'Invalid sinceIso timestamp' },
        { status: 400 }
      );
    }

    const result = await runMaintainer({
      sinceOverride,
      dryRun: body.dryRun ?? false,
    });

    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[WIKI_MAINTAIN]', err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
