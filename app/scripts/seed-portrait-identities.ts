#!/usr/bin/env tsx
/**
 * Seed CharacterIdentity rows for the 12 business-team characters.
 * Idempotent: uses upsert keyed on characterId.
 *
 * Run: cd app && npx tsx scripts/seed-portrait-identities.ts
 */

import { PrismaClient, Prisma } from '@prisma/client';
import {
  IDENTITY_SEEDS,
  SCENE_OVERRIDES,
} from '../src/lib/portrait-studio/identity-seeds';

const prisma = new PrismaClient();

const JSON_NULL = Prisma.JsonNull;
/** Convert a string[] or undefined into a Prisma JSON input (null-safe). */
function jsonArr(arr?: string[]): string[] | typeof JSON_NULL {
  return arr && arr.length > 0 ? arr : JSON_NULL;
}
/** Optional string → undefined (omit from payload when absent). */
function optStr(s?: string | null): string | undefined {
  return s ?? undefined;
}

async function main() {
  console.log(`[seed] Seeding ${IDENTITY_SEEDS.length} CharacterIdentity rows…`);

  for (const s of IDENTITY_SEEDS) {
    const overrides = SCENE_OVERRIDES[s.characterId] ?? {};
    const overrideDefaults = overrides.defaults ?? {};
    const allowed = overrides.allowed ?? {};
    const data = {
      characterId: s.characterId,
      styleLockVersion: 'cocreators-mkb-clay-v3',
      displayName: s.displayName,
      role: s.role,
      department: s.department,
      ageBand: s.identityProfile.ageBand,
      genderExpression: s.identityProfile.genderExpression,
      culturalSignal: s.identityProfile.culturalSignal,
      faceShape: s.identityProfile.faceShape,
      skinTone: s.identityProfile.skinTone,
      hairColor: s.identityProfile.hairColor,
      hairStyle: s.identityProfile.hairStyle,
      hairTexture: s.identityProfile.hairTexture,
      eyesDescription: s.identityProfile.eyesDescription,
      expressionBaseline: s.identityProfile.expressionBaseline,
      buildType: s.identityProfile.buildType,
      presence: s.identityProfile.presence,
      wardrobeArchetype: s.identityProfile.wardrobeArchetype,
      signaturePalettePrimary: s.identityProfile.signaturePalette.primary,
      signaturePaletteSecondary: s.identityProfile.signaturePalette.secondary,
      signaturePaletteAccent: s.identityProfile.signaturePalette.accent,
      lockFace: s.identityLock.face,
      lockHair: s.identityLock.hair,
      lockBuild: s.identityLock.build,
      lockWardrobe: s.identityLock.wardrobe,
      lockPalette: s.identityLock.palette,
      lockExpression: s.identityLock.expression,
      mustNotOverlapWith: s.differentiationRules.mustNotOverlapWith,
      silhouetteType: s.differentiationRules.silhouetteType,
      hairUniqueness: s.differentiationRules.hairUniqueness,
      outfitUniqueness: s.differentiationRules.outfitUniqueness,
      objectUniqueness: s.differentiationRules.objectUniqueness,
      roleObjectRequired: s.roleObject.required,
      roleObjectExactCount: s.roleObject.exactCount,
      roleObjectName: s.roleObject.objectName,
      roleObjectVariant: s.roleObject.objectVariant,
      roleObjectMustBeHeld: s.roleObject.mustBeHeld,
      defaultPose: s.variantIntentDefaults.pose,
      defaultAction: s.variantIntentDefaults.action,
      defaultCrop: s.variantIntentDefaults.crop,
      defaultLighting: s.variantIntentDefaults.lighting,
      defaultBackgroundGradient: s.variantIntentDefaults.backgroundGradient,
      defaultMood: s.variantIntentDefaults.mood,
      defaultCameraAngle: optStr(overrideDefaults.cameraAngle),
      defaultExpressionIntensity: optStr(overrideDefaults.expressionIntensity),
      defaultObjectPresentation: optStr(overrideDefaults.objectPresentation),
      defaultGradientStyle: optStr(overrideDefaults.gradientStyle),
      defaultOutfitVariation: optStr(overrideDefaults.outfitVariation),
      allowedPoses: jsonArr(allowed.poses),
      allowedActions: jsonArr(allowed.actions),
      allowedCrops: jsonArr(allowed.crops),
      allowedLightings: jsonArr(allowed.lightings),
      allowedMoods: jsonArr(allowed.moods),
      allowedCameraAngles: jsonArr(allowed.cameraAngles),
      allowedExpressionIntensities: jsonArr(allowed.expressionIntensities),
      allowedObjectPresentations: jsonArr(allowed.objectPresentations),
      extraNegativeConstraints: s.extraNegativeConstraints ?? [],
    };

    await prisma.characterIdentity.upsert({
      where: { characterId: s.characterId },
      create: data,
      update: data,
    });
    console.log(`  ✓ ${s.characterId} — ${s.displayName} (${s.department})`);
  }

  const count = await prisma.characterIdentity.count();
  console.log(`[seed] Done. ${count} CharacterIdentity rows in DB.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
