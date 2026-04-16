export const maxDuration = 600;

import { auth } from '@/lib/auth';

/**
 * POST /api/onboarding/seed-documents/background
 *
 * Fire-and-forget variant van `/api/onboarding/seed-documents`. Start de wiki
 * synthese in de achtergrond en returnt direct HTTP 202. De gebruiker hoeft
 * niet te wachten — de specialists schrijven verder terwijl de UI doorgaat
 * naar het first-action scherm. Progress wordt gepollt via
 * `/api/onboarding/seed-documents/status`.
 *
 * Implementatie: we roepen intern de bestaande SSE-endpoint aan, lezen de
 * stream chunk-voor-chunk (gooien weg — alleen backpressure-release) en
 * laten deze async IIFE doorlopen totdat de synthese compleet is. De Node
 * server-process houdt het draaiend; de HTTP-response keert al 202 zodra
 * de achtergrondfetch is gestart.
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const cookieHeader = req.headers.get('cookie') ?? '';
  const origin = new URL(req.url).origin;
  const internalUrl = `${origin}/api/onboarding/seed-documents`;

  // Fire-and-forget: internal fetch + drain body to avoid backpressure.
  (async () => {
    const t0 = Date.now();
    try {
      const res = await fetch(internalUrl, {
        method: 'POST',
        headers: { cookie: cookieHeader },
      });
      if (!res.body) {
        console.warn('[onboarding/background] internal fetch produced no body');
        return;
      }
      const reader = res.body.getReader();
      // Drain events without parsing — server-side SSE logic heeft alles al gedaan.
      while (true) {
        const { done } = await reader.read();
        if (done) break;
      }
      const elapsed = Math.round((Date.now() - t0) / 1000);
      console.log(`[onboarding/background] wiki synthesis fully drained (${elapsed}s)`);
    } catch (err) {
      console.error('[onboarding/background] internal fetch failed:', err instanceof Error ? err.message : err);
    }
  })();

  return new Response(
    JSON.stringify({ started: true, totalSpecialists: 8 }),
    { status: 202, headers: { 'Content-Type': 'application/json' } },
  );
}
