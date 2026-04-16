/**
 * GET /api/portrait-studio/identity/[characterId] — full structured DNA
 * PUT /api/portrait-studio/identity/[characterId] — update any subset of fields
 *
 * No DELETE for the 12 built-in characters. v2 custom characters can be
 * deleted through the Character table once that ships.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

async function adminGate() {
  const session = await auth();
  if (!session?.user?.id)
    return { ok: false as const, res: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (session.user.role !== 'ADMIN')
    return { ok: false as const, res: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  return { ok: true as const, userId: session.user.id };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ characterId: string }> }
) {
  const g = await adminGate();
  if (!g.ok) return g.res;
  const { characterId } = await params;
  const row = await prisma.characterIdentity.findUnique({
    where: { characterId },
  });
  if (!row) {
    return NextResponse.json({ error: 'Not seeded', characterId }, { status: 404 });
  }
  return NextResponse.json({ identity: row });
}

const LockLevel = z.enum(['strict', 'medium', 'soft']);

const PatchSchema = z.object({
  // identity_profile
  displayName: z.string().optional(),
  role: z.string().optional(),
  department: z.string().nullable().optional(),
  ageBand: z.string().nullable().optional(),
  genderExpression: z.string().nullable().optional(),
  culturalSignal: z.string().nullable().optional(),
  faceShape: z.string().nullable().optional(),
  skinTone: z.string().nullable().optional(),
  hairColor: z.string().nullable().optional(),
  hairStyle: z.string().nullable().optional(),
  hairTexture: z.string().nullable().optional(),
  eyesDescription: z.string().nullable().optional(),
  expressionBaseline: z.string().nullable().optional(),
  buildType: z.string().nullable().optional(),
  presence: z.string().nullable().optional(),
  wardrobeArchetype: z.string().nullable().optional(),
  signaturePalettePrimary: z.string().nullable().optional(),
  signaturePaletteSecondary: z.string().nullable().optional(),
  signaturePaletteAccent: z.string().nullable().optional(),

  // identity_lock
  lockFace: LockLevel.optional(),
  lockHair: LockLevel.optional(),
  lockBuild: LockLevel.optional(),
  lockWardrobe: LockLevel.optional(),
  lockPalette: LockLevel.optional(),
  lockExpression: LockLevel.optional(),

  // differentiation
  mustNotOverlapWith: z.array(z.string()).optional(),
  silhouetteType: z.string().nullable().optional(),
  hairUniqueness: z.string().nullable().optional(),
  outfitUniqueness: z.string().nullable().optional(),
  objectUniqueness: z.string().nullable().optional(),

  // role_object
  roleObjectRequired: z.boolean().optional(),
  roleObjectExactCount: z.number().int().min(0).max(3).optional(),
  roleObjectName: z.string().nullable().optional(),
  roleObjectVariant: z.string().nullable().optional(),
  roleObjectMustBeHeld: z.boolean().optional(),

  // variant_intent_defaults
  defaultPose: z.string().nullable().optional(),
  defaultAction: z.string().nullable().optional(),
  defaultCrop: z.string().nullable().optional(),
  defaultLighting: z.string().nullable().optional(),
  defaultBackgroundGradient: z.array(z.string()).optional(),
  defaultMood: z.string().nullable().optional(),
  defaultCameraAngle: z.string().nullable().optional(),
  defaultExpressionIntensity: z.string().nullable().optional(),
  defaultObjectPresentation: z.string().nullable().optional(),
  defaultGradientStyle: z.string().nullable().optional(),
  defaultOutfitVariation: z.string().nullable().optional(),

  // allowed_scene_options
  allowedPoses: z.array(z.string()).optional(),
  allowedActions: z.array(z.string()).optional(),
  allowedCrops: z.array(z.string()).optional(),
  allowedLightings: z.array(z.string()).optional(),
  allowedMoods: z.array(z.string()).optional(),
  allowedCameraAngles: z.array(z.string()).optional(),
  allowedExpressionIntensities: z.array(z.string()).optional(),
  allowedObjectPresentations: z.array(z.string()).optional(),

  extraNegativeConstraints: z.array(z.string()).optional(),
  notes: z.string().nullable().optional(),
});

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ characterId: string }> }
) {
  const g = await adminGate();
  if (!g.ok) return g.res;
  const { characterId } = await params;
  const parsed = PatchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body', details: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const updated = await prisma.characterIdentity.upsert({
    where: { characterId },
    update: parsed.data,
    create: {
      characterId,
      displayName: parsed.data.displayName ?? characterId,
      role: parsed.data.role ?? 'Custom role',
      ...parsed.data,
    },
  });
  console.log(`[portrait-studio] identity updated for ${characterId}`);
  return NextResponse.json({ identity: updated });
}

/** POST /api/portrait-studio/identity/[characterId]/preview — build prompt preview without firing generation */
