/**
 * Structured Identity Prompt Builder — v2.
 *
 * Replaces buildFullImagePrompt() (natural-language prompt_character +
 * prompt_scene) with a 7-block composition from the CharacterIdentity DB row:
 *
 *   1. STYLE LOCK      (versioned, read-only)
 *   2. IDENTITY DNA    (structured fields, from DB)
 *   3. IDENTITY LOCK   (preservation strength per axis)
 *   4. DIFFERENTIATION (must_not_overlap_with + silhouette/hair/outfit/object)
 *   5. ROLE OBJECT     (exact count=1, held, name+variant)
 *   6. SCENE VARIANT   (pose/action/crop/lighting/gradient/mood — editable)
 *   7. NEGATIVE        (global + per-character constraints)
 *
 * Mode-aware: `new_employee` drops reference-identity lock; `existing_character_variant`
 * enforces it.
 */

import type { CharacterIdentity } from '@prisma/client';
import { STYLE_LOCK_V3, GLOBAL_NEGATIVE_CONSTRAINTS } from './style-lock';

export type GenerationMode = 'new_employee' | 'existing_character_variant';

export interface VariantIntent {
  // Framing
  pose?: string | null;
  crop?: string | null;
  cameraAngle?: string | null;
  expressionIntensity?: string | null;
  // Interaction
  action?: string | null;
  objectPresentation?: string | null;
  // Atmosphere
  mood?: string | null;
  lighting?: string | null;
  backgroundGradient?: string[] | null;
  gradientStyle?: string | null;
  // Outfit (stays within wardrobe archetype)
  outfitVariation?: string | null;
}

export interface BuildPromptInput {
  identity: CharacterIdentity;
  variant: VariantIntent;
  mode: GenerationMode;
  /** Optional per-mention overlap warnings from the Character Creator panel. */
  overlapWarnings?: string[];
}

function stringifyBlock(title: string, data: unknown): string {
  return `## ${title}\n${JSON.stringify(data, null, 2)}`;
}

function parseJsonArray(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter((x): x is string => typeof x === 'string');
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === 'string')
        : [];
    } catch {
      return [];
    }
  }
  return [];
}

/** Compose the identity DNA object — only non-empty fields. */
function identityDna(identity: CharacterIdentity) {
  return {
    name: identity.displayName,
    role: identity.role,
    department: identity.department ?? undefined,
    age_band: identity.ageBand ?? undefined,
    gender_expression: identity.genderExpression ?? undefined,
    cultural_signal: identity.culturalSignal ?? undefined,
    face_shape: identity.faceShape ?? undefined,
    skin_tone: identity.skinTone ?? undefined,
    hair: {
      color: identity.hairColor ?? undefined,
      style: identity.hairStyle ?? undefined,
      texture: identity.hairTexture ?? undefined,
    },
    eyes: identity.eyesDescription ?? undefined,
    expression_baseline: identity.expressionBaseline ?? undefined,
    build: identity.buildType ?? undefined,
    presence: identity.presence ?? undefined,
    wardrobe_archetype: identity.wardrobeArchetype ?? undefined,
    signature_palette: {
      primary: identity.signaturePalettePrimary ?? undefined,
      secondary: identity.signaturePaletteSecondary ?? undefined,
      accent: identity.signaturePaletteAccent ?? undefined,
    },
  };
}

function identityLock(identity: CharacterIdentity) {
  return {
    face_preservation: identity.lockFace,
    hair_preservation: identity.lockHair,
    body_build_preservation: identity.lockBuild,
    wardrobe_archetype_preservation: identity.lockWardrobe,
    palette_preservation: identity.lockPalette,
    expression_preservation: identity.lockExpression,
  };
}

function differentiationRules(identity: CharacterIdentity) {
  return {
    must_not_overlap_with: parseJsonArray(identity.mustNotOverlapWith),
    silhouette_type: identity.silhouetteType ?? undefined,
    hair_uniqueness: identity.hairUniqueness ?? undefined,
    outfit_uniqueness: identity.outfitUniqueness ?? undefined,
    object_uniqueness: identity.objectUniqueness ?? undefined,
  };
}

function roleObject(identity: CharacterIdentity) {
  return {
    required: identity.roleObjectRequired,
    exact_count: identity.roleObjectExactCount,
    object_name: identity.roleObjectName ?? undefined,
    object_variant: identity.roleObjectVariant ?? undefined,
    must_be_held: identity.roleObjectMustBeHeld,
  };
}

function sceneVariant(identity: CharacterIdentity, variant: VariantIntent) {
  return {
    framing: {
      pose: variant.pose ?? identity.defaultPose ?? undefined,
      crop: variant.crop ?? identity.defaultCrop ?? 'portrait_upper_body',
      camera_angle: variant.cameraAngle ?? identity.defaultCameraAngle ?? 'eye_level',
      expression_intensity:
        variant.expressionIntensity ?? identity.defaultExpressionIntensity ?? undefined,
    },
    interaction: {
      action: variant.action ?? identity.defaultAction ?? undefined,
      object_presentation:
        variant.objectPresentation ?? identity.defaultObjectPresentation ?? 'subtle_hold',
    },
    atmosphere: {
      mood: variant.mood ?? identity.defaultMood ?? undefined,
      lighting:
        variant.lighting ?? identity.defaultLighting ?? 'balanced_front_studio_light',
      gradient_style:
        variant.gradientStyle ?? identity.defaultGradientStyle ?? 'vertical_soft_gradient',
      background_gradient:
        variant.backgroundGradient ?? parseJsonArray(identity.defaultBackgroundGradient),
    },
    outfit_variation:
      variant.outfitVariation ?? identity.defaultOutfitVariation ?? 'default_outfit',
  };
}

function referenceStackPolicy(identity: CharacterIdentity) {
  return {
    slot_1: identity.refSlot1Type,
    slot_2: identity.refSlot2Type,
    slot_3: identity.refSlot3Type,
    slot_4: identity.refSlot4Type,
  };
}

function negativeConstraints(identity: CharacterIdentity): string[] {
  const extras = parseJsonArray(identity.extraNegativeConstraints);
  return [...GLOBAL_NEGATIVE_CONSTRAINTS, ...extras];
}

/**
 * Builds the final prompt string that goes to the image adapter.
 * Format: JSON-annotated markdown. Each block is prefixed by `## NAME` so the
 * model can segment the contract.
 */
export function buildIdentityPrompt(input: BuildPromptInput): string {
  const { identity, variant, mode, overlapWarnings } = input;

  const blocks = [
    `# Character Render Request (mode=${mode})`,
    stringifyBlock('STYLE LOCK', STYLE_LOCK_V3),
    stringifyBlock('IDENTITY DNA', identityDna(identity)),
    mode === 'existing_character_variant'
      ? stringifyBlock('IDENTITY LOCK POLICY', identityLock(identity))
      : '## IDENTITY LOCK POLICY\n_skipped: new_employee mode — no identity anchor yet_',
    stringifyBlock('DIFFERENTIATION RULES', differentiationRules(identity)),
    stringifyBlock('REFERENCE STACK POLICY', referenceStackPolicy(identity)),
    stringifyBlock('ROLE OBJECT', roleObject(identity)),
    stringifyBlock('SCENE VARIANT', sceneVariant(identity, variant)),
    stringifyBlock('NEGATIVE CONSTRAINTS', negativeConstraints(identity)),
  ];

  if (overlapWarnings && overlapWarnings.length > 0) {
    blocks.push(
      `## TEAM OVERLAP WARNINGS\n${overlapWarnings.map((w) => `- ${w}`).join('\n')}`
    );
  }

  blocks.push(
    [
      '## RENDER DIRECTIVES',
      '- Follow STYLE LOCK verbatim. Any hard_rule violation is a failure.',
      '- The IDENTITY DNA fields define the subject. Render a single character that matches every field.',
      `- Identity anchor source: ${mode === 'existing_character_variant' ? 'reference image #1 (strict face + hair match)' : 'character DNA only (no anchor)'}.`,
      '- Exactly ONE role object as defined in ROLE OBJECT. Zero extra props.',
      '- Background = gradient defined in SCENE VARIANT. No other background content.',
      '- Ignore any textual elements, logos, or UI overlays even if hinted in references.',
    ].join('\n')
  );

  return blocks.join('\n\n');
}

/** Compact one-line summary for audit trail / UI preview. */
export function summarizeIntent(identity: CharacterIdentity, variant: VariantIntent, mode: GenerationMode): string {
  const pose = variant.pose ?? identity.defaultPose ?? 'default pose';
  const action = variant.action ?? identity.defaultAction ?? 'holding role object';
  const angle = variant.cameraAngle ?? identity.defaultCameraAngle ?? 'eye_level';
  const mood = variant.mood ?? identity.defaultMood ?? 'approachable';
  const obj = identity.roleObjectVariant ?? identity.roleObjectName ?? 'no object';
  return `${mode} · ${identity.displayName} · ${pose} · ${action} · ${angle} · ${mood} · [${obj}]`;
}
