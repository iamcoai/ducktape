/**
 * POST /api/portrait-studio/identity/[characterId]/preview
 * Body: { variant: VariantIntent, mode: 'new_employee' | 'existing_character_variant' }
 *
 * Returns the assembled structured prompt + overlap warnings without firing
 * a generation. Powers the "Prompt preview" panel in the Character Creator.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  buildIdentityPrompt,
  summarizeIntent,
  type GenerationMode,
  type VariantIntent,
} from '@/lib/portrait-studio/identity-prompt';

export const runtime = 'nodejs';

const BodySchema = z.object({
  mode: z.enum(['new_employee', 'existing_character_variant']).default('existing_character_variant'),
  variant: z
    .object({
      pose: z.string().nullable().optional(),
      crop: z.string().nullable().optional(),
      cameraAngle: z.string().nullable().optional(),
      expressionIntensity: z.string().nullable().optional(),
      action: z.string().nullable().optional(),
      objectPresentation: z.string().nullable().optional(),
      mood: z.string().nullable().optional(),
      lighting: z.string().nullable().optional(),
      backgroundGradient: z.array(z.string()).nullable().optional(),
      gradientStyle: z.string().nullable().optional(),
      outfitVariation: z.string().nullable().optional(),
    })
    .default({}),
});

function parseJsonArray(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter((x): x is string => typeof x === 'string');
  if (typeof raw === 'string') {
    try {
      const p = JSON.parse(raw);
      return Array.isArray(p) ? p.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ characterId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user.role !== 'ADMIN')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { characterId } = await params;

  const parsed = BodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body', details: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const identity = await prisma.characterIdentity.findUnique({ where: { characterId } });
  if (!identity) {
    return NextResponse.json({ error: 'Not seeded', characterId }, { status: 404 });
  }

  // Build overlap warnings by comparing this character's differentiation
  // signals with the must_not_overlap_with set.
  const overlaps = parseJsonArray(identity.mustNotOverlapWith);
  const otherIdentities = overlaps.length
    ? await prisma.characterIdentity.findMany({
        where: { characterId: { in: overlaps } },
        select: {
          characterId: true,
          displayName: true,
          silhouetteType: true,
          hairUniqueness: true,
          outfitUniqueness: true,
          objectUniqueness: true,
          roleObjectVariant: true,
        },
      })
    : [];

  const warnings: string[] = [];
  for (const o of otherIdentities) {
    if (identity.silhouetteType && identity.silhouetteType === o.silhouetteType) {
      warnings.push(`${identity.displayName} shares silhouette "${identity.silhouetteType}" with ${o.displayName} — differentiate.`);
    }
    if (identity.hairUniqueness && identity.hairUniqueness === o.hairUniqueness) {
      warnings.push(`Hair collides with ${o.displayName} (${o.hairUniqueness}).`);
    }
    if (identity.outfitUniqueness && identity.outfitUniqueness === o.outfitUniqueness) {
      warnings.push(`Outfit collides with ${o.displayName}.`);
    }
    if (identity.roleObjectVariant && identity.roleObjectVariant === o.roleObjectVariant) {
      warnings.push(`Role object "${identity.roleObjectVariant}" duplicates ${o.displayName}.`);
    }
  }

  const variant: VariantIntent = parsed.data.variant ?? {};
  const mode = parsed.data.mode as GenerationMode;
  const prompt = buildIdentityPrompt({
    identity,
    variant,
    mode,
    overlapWarnings: warnings,
  });

  return NextResponse.json({
    identity,
    prompt,
    summary: summarizeIntent(identity, variant, mode),
    overlapWarnings: warnings,
    styleLockVersion: identity.styleLockVersion,
  });
}
