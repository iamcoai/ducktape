/**
 * Character Turnaround Generator — shot taxonomy + BASE prompt pattern.
 *
 * Goal: produce a Higgsfield-ready identity pack (3 / 5 / 8 angles ×
 * 1 / 3 / 5 expressions) from ONE identity lock. Each shot shares the same
 * BASE prompt (identity-locked) and only varies {angle, pose, expression}.
 *
 * This module does NOT call adapters directly. It emits a `TurnaroundPlan`
 * that the batch generate-kit route iterates over.
 */

import type { CharacterIdentity } from '@prisma/client';
import { STYLE_LOCK_V3, GLOBAL_NEGATIVE_CONSTRAINTS } from './style-lock';

export type AnglePreset = 'basic' | 'standard' | 'full_turnaround';
export type ExpressionPreset = 'minimal' | 'standard' | 'full';
export type OutputMode = 'portrait' | 'fullbody' | 'higgsfield';

export interface AngleSpec {
  name: string;         // slug, e.g. "front"
  label: string;        // human label
  angleClause: string;  // appended to prompt, describes camera/subject angle
  crop: string;         // matches option from identity-options.ts CROPS
  pose: string;         // matches POSES
}

export const ANGLES: Record<string, AngleSpec> = {
  front: {
    name: 'front',
    label: 'Front · eye-level',
    angleClause:
      'front facing, looking straight at camera, both eyes visible, shoulders square to camera',
    crop: 'portrait_upper_body',
    pose: 'open_upright_stance',
  },
  three_quarter_left: {
    name: 'three_quarter_left',
    label: '3/4 left',
    angleClause:
      'three-quarter view, body slightly turned so camera-left shoulder is closer, head facing camera',
    crop: 'portrait_upper_body',
    pose: 'relaxed_professional_stance',
  },
  three_quarter_right: {
    name: 'three_quarter_right',
    label: '3/4 right',
    angleClause:
      'three-quarter view, body slightly turned so camera-right shoulder is closer, head facing camera',
    crop: 'portrait_upper_body',
    pose: 'relaxed_professional_stance',
  },
  profile_left: {
    name: 'profile_left',
    label: 'Side profile left',
    angleClause: 'strict side profile facing camera-left, 90 degree turn, nose and chin clearly defined',
    crop: 'head_and_shoulders',
    pose: 'open_upright_stance',
  },
  profile_right: {
    name: 'profile_right',
    label: 'Side profile right',
    angleClause: 'strict side profile facing camera-right, 90 degree turn, nose and chin clearly defined',
    crop: 'head_and_shoulders',
    pose: 'open_upright_stance',
  },
  slight_low: {
    name: 'slight_low',
    label: 'Slight low angle',
    angleClause:
      'camera just below eye level tilted up slightly, subject looking straight at camera, confident feel',
    crop: 'portrait_upper_body',
    pose: 'open_upright_stance',
  },
  full_body_front: {
    name: 'full_body_front',
    label: 'Full body front',
    angleClause:
      'full body visible, head to feet, subject facing camera, neutral stance, feet on ground',
    crop: 'full_body',
    pose: 'open_upright_stance',
  },
  half_body_seated: {
    name: 'half_body_seated',
    label: 'Seated half body',
    angleClause:
      'subject seated on modern office chair, upper body and hands visible, body slightly angled to camera-left',
    crop: 'seated_half_body',
    pose: 'seated_desk_pose',
  },
};

export const ANGLE_PRESETS: Record<AnglePreset, string[]> = {
  basic: ['front', 'three_quarter_left', 'three_quarter_right'],
  standard: [
    'front',
    'three_quarter_left',
    'three_quarter_right',
    'profile_left',
    'profile_right',
  ],
  full_turnaround: [
    'front',
    'three_quarter_left',
    'three_quarter_right',
    'profile_left',
    'profile_right',
    'slight_low',
    'full_body_front',
    'half_body_seated',
  ],
};

export interface ExpressionSpec {
  name: string;
  label: string;
  clause: string;
  expressionIntensity: string; // matches identity-options EXPRESSION_INTENSITIES
}

export const EXPRESSIONS: Record<string, ExpressionSpec> = {
  neutral: {
    name: 'neutral',
    label: 'Neutral',
    clause: 'neutral calm expression, lips gently closed, eyes relaxed',
    expressionIntensity: 'neutral_friendly',
  },
  friendly_smile: {
    name: 'friendly_smile',
    label: 'Friendly smile',
    clause: 'warm friendly smile, teeth slightly visible, kind eyes',
    expressionIntensity: 'warm_smile',
  },
  focused: {
    name: 'focused',
    label: 'Focused',
    clause: 'focused attentive expression, slight brow engagement, calm intensity',
    expressionIntensity: 'focused_calm',
  },
  mid_speech: {
    name: 'mid_speech',
    label: 'Talking',
    clause: 'mid-speech expression, mouth slightly open, gesturing with subtle energy',
    expressionIntensity: 'mid_speech_friendly',
  },
  warm_smile: {
    name: 'warm_smile',
    label: 'Warm smile',
    clause: 'wide warm smile, engaged eyes, approachable energy',
    expressionIntensity: 'warm_smile',
  },
};

export const EXPRESSION_PRESETS: Record<ExpressionPreset, string[]> = {
  minimal: ['neutral'],
  standard: ['neutral', 'friendly_smile', 'focused'],
  full: ['neutral', 'friendly_smile', 'focused', 'mid_speech', 'warm_smile'],
};

/** Output-mode tweaks the final prompt to suit the downstream tool. */
export const OUTPUT_MODE_TWEAKS: Record<OutputMode, {
  extraClauses: string[];
  extraNegatives: string[];
  preferredLighting: string;
  preferredGradient: string;
}> = {
  portrait: {
    extraClauses: ['photographic portrait framing', 'subject centered, tight crop'],
    extraNegatives: [],
    preferredLighting: 'balanced_front_studio_light',
    preferredGradient: 'vertical_soft_gradient',
  },
  fullbody: {
    extraClauses: ['full-body visibility when angle allows', 'consistent body proportions'],
    extraNegatives: [],
    preferredLighting: 'balanced_front_studio_light',
    preferredGradient: 'vertical_soft_gradient',
  },
  higgsfield: {
    // Chris's constraint list for the downstream character rig
    extraClauses: [
      'consistent identical background across all images',
      'consistent identical outfit across all images',
      'consistent hair volume and color across all images',
      'neutral non-distorted perspective, no fisheye',
      'sharp stable focus, no motion blur',
      'uniform lighting across shots, same key source direction',
    ],
    extraNegatives: [
      'no motion blur',
      'no extreme perspective distortion',
      'no background changes between images',
      'no outfit changes between images',
      'no dynamic action poses',
      'no cinematic depth of field',
    ],
    preferredLighting: 'balanced_front_studio_light',
    preferredGradient: 'neutral_studio_gradient',
  },
};

export interface TurnaroundShotPlan {
  shotName: string;           // unique slug e.g. "front__neutral"
  ordinal: number;
  angle: string;              // key in ANGLES
  pose: string;
  expression: string;         // key in EXPRESSIONS
  crop: string;
  prompt: string;             // fully composed prompt for this shot
}

export interface TurnaroundConfig {
  anglePreset: AnglePreset;
  expressionPreset: ExpressionPreset;
  outputMode: OutputMode;
  higgsfieldOptimized: boolean;
}

function stylizeHeader() {
  return [
    '# Turnaround Shot — identity-locked',
    '',
    '## STYLE LOCK',
    JSON.stringify(STYLE_LOCK_V3, null, 2),
  ].join('\n');
}

function identityDnaForTurnaround(identity: CharacterIdentity) {
  // Compact DNA — we want the model focused on identity preservation, not bio.
  return {
    name: identity.displayName,
    age_band: identity.ageBand,
    gender_expression: identity.genderExpression,
    cultural_signal: identity.culturalSignal,
    face_shape: identity.faceShape,
    skin_tone: identity.skinTone,
    hair: {
      color: identity.hairColor,
      style: identity.hairStyle,
      texture: identity.hairTexture,
    },
    build: identity.buildType,
    wardrobe_archetype: identity.wardrobeArchetype,
    signature_palette: {
      primary: identity.signaturePalettePrimary,
      secondary: identity.signaturePaletteSecondary,
      accent: identity.signaturePaletteAccent,
    },
  };
}

function roleObject(identity: CharacterIdentity) {
  return {
    required: identity.roleObjectRequired,
    exact_count: identity.roleObjectExactCount,
    object_name: identity.roleObjectName,
    object_variant: identity.roleObjectVariant,
    must_be_held: identity.roleObjectMustBeHeld,
  };
}

function buildShotPrompt(
  identity: CharacterIdentity,
  angle: AngleSpec,
  expression: ExpressionSpec,
  mode: OutputMode,
  higgsfieldOptimized: boolean
): string {
  const tweaks = OUTPUT_MODE_TWEAKS[mode];
  const higgsExtras = higgsfieldOptimized
    ? OUTPUT_MODE_TWEAKS.higgsfield.extraClauses
    : [];
  const higgsNegs = higgsfieldOptimized
    ? OUTPUT_MODE_TWEAKS.higgsfield.extraNegatives
    : [];

  const identityLine =
    `${identity.displayName}, same person, same identity, same face, ` +
    `same hairstyle, same clothing, same proportions. Do not change identity.`;

  const sections = [
    stylizeHeader(),
    '',
    '## IDENTITY DNA',
    JSON.stringify(identityDnaForTurnaround(identity), null, 2),
    '',
    '## ROLE OBJECT',
    JSON.stringify(roleObject(identity), null, 2),
    '',
    '## SHOT SPEC',
    JSON.stringify(
      {
        angle: angle.name,
        angle_description: angle.angleClause,
        pose: angle.pose,
        crop: angle.crop,
        expression: expression.name,
        expression_clause: expression.clause,
        expression_intensity: expression.expressionIntensity,
        output_mode: mode,
        preferred_lighting: tweaks.preferredLighting,
        preferred_gradient: tweaks.preferredGradient,
      },
      null,
      2
    ),
    '',
    '## NEGATIVE CONSTRAINTS',
    JSON.stringify([...GLOBAL_NEGATIVE_CONSTRAINTS, ...higgsNegs], null, 2),
    '',
    '## RENDER DIRECTIVES',
    identityLine,
    `Scene: ${angle.angleClause}. ${expression.clause}.`,
    tweaks.extraClauses.map((c) => `- ${c}`).join('\n'),
    ...higgsExtras.map((c) => `- ${c}`),
    '- Gradient background only, soft studio key lighting, no text or logos.',
    '- Reference image #1 is the strict identity anchor (face, hair, build).',
    '- The role object stays consistent across all angles.',
  ];

  return sections.join('\n');
}

export function planTurnaround(
  identity: CharacterIdentity,
  config: TurnaroundConfig
): TurnaroundShotPlan[] {
  const angleNames = ANGLE_PRESETS[config.anglePreset];
  const expressionNames = EXPRESSION_PRESETS[config.expressionPreset];
  const shots: TurnaroundShotPlan[] = [];
  let ordinal = 0;

  for (const angleName of angleNames) {
    const angle = ANGLES[angleName];
    if (!angle) continue;

    // In Higgsfield mode we keep ONE expression per angle (neutral or the
    // first one) to maximize visual consistency — that's how rigs want it.
    const angleExpressions =
      config.outputMode === 'higgsfield'
        ? [expressionNames[0] ?? 'neutral']
        : expressionNames;

    for (const expressionName of angleExpressions) {
      const expression = EXPRESSIONS[expressionName];
      if (!expression) continue;
      shots.push({
        shotName: `${angle.name}__${expression.name}`,
        ordinal: ordinal++,
        angle: angle.name,
        pose: angle.pose,
        expression: expression.name,
        crop: angle.crop,
        prompt: buildShotPrompt(
          identity,
          angle,
          expression,
          config.outputMode,
          config.higgsfieldOptimized
        ),
      });
    }
  }

  return shots;
}

export interface TurnaroundCostEstimate {
  shotCount: number;
  costCents: number;
  perShotCents: number;
}

/** Integer-cent estimate — reuses pricing from the single-shot flow. */
export function estimateTurnaroundCost(
  shotCount: number,
  provider: 'openai' | 'fal-seedream',
  quality: 'low' | 'medium' | 'high' | 'auto',
  size: '1024x1024' | '1024x1536' | '1536x1024' | 'auto' | 'auto_2k' | 'auto_4k'
): TurnaroundCostEstimate {
  // Import locally to avoid a cycle at module load
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { estimateImageCostCents } = require('./pricing') as typeof import('./pricing');
  const perShotCents = estimateImageCostCents(
    provider,
    provider === 'openai' ? 'gpt-image-1.5' : 'seedream-4.5',
    quality,
    size,
    1
  );
  return {
    shotCount,
    costCents: perShotCents * shotCount,
    perShotCents,
  };
}
