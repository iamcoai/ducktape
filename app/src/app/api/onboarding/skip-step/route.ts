import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/**
 * POST /api/onboarding/skip-step
 *
 * Registreert dat de gebruiker een onboarding-fase heeft overgeslagen.
 * Geen schade aan lopende data — alleen een tracking-record zodat de
 * Co-CEO Overlay later deze stappen alsnog kan heropnemen (toekomstige feature).
 *
 * Body:
 *   { step: string, reason?: string }
 *
 * Response:
 *   { ok: true, skipped: [{ step, skippedAt, reason }] }
 */

interface SkippedStep {
  step: string;
  skippedAt: string;
  reason?: string;
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  let body: { step?: unknown; reason?: unknown };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400 });
  }

  const step = typeof body.step === 'string' ? body.step.trim() : '';
  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : undefined;

  if (!step) {
    return new Response(JSON.stringify({ error: 'Missing step identifier' }), { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { skippedOnboardingSteps: true },
  });

  const existing: SkippedStep[] = (() => {
    if (!user?.skippedOnboardingSteps) return [];
    try {
      const parsed = JSON.parse(user.skippedOnboardingSteps);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  })();

  // Replace existing entry for same step (latest wins) or append
  const filtered = existing.filter((s) => s.step !== step);
  const updated: SkippedStep[] = [
    ...filtered,
    {
      step,
      skippedAt: new Date().toISOString(),
      ...(reason ? { reason } : {}),
    },
  ];

  await prisma.user.update({
    where: { id: session.user.id },
    data: { skippedOnboardingSteps: JSON.stringify(updated) },
  });

  console.log(`[onboarding] user ${session.user.id} skipped step "${step}"${reason ? ` (reden: ${reason})` : ''}`);

  return new Response(
    JSON.stringify({ ok: true, skipped: updated }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { skippedOnboardingSteps: true },
  });

  let skipped: SkippedStep[] = [];
  if (user?.skippedOnboardingSteps) {
    try {
      const parsed = JSON.parse(user.skippedOnboardingSteps);
      if (Array.isArray(parsed)) skipped = parsed;
    } catch {
      /* ignore */
    }
  }

  return new Response(
    JSON.stringify({ skipped }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}
