/**
 * Scene Variant presets + Surprise Me helper.
 *
 * Each preset is a full {pose, action, crop, lighting, mood, cameraAngle,
 * expressionIntensity, objectPresentation} tuple that slots in as the
 * "presentatie-regie" of the current character. The preset does NOT touch
 * Identity DNA or Identity Lock.
 *
 * Surprise Me randomizes ONLY within `allowed_scene_options` from the
 * character's CharacterIdentity row, so team-safety is preserved.
 */

export interface ScenePreset {
  id: string;
  name: string;
  emoji: string;
  description: string;
  pose: string;
  action: string;
  crop: string;
  cameraAngle: string;
  mood: string;
  lighting: string;
  expressionIntensity: string;
  objectPresentation: string;
  gradientStyle: string;
}

export const SCENE_PRESETS: ScenePreset[] = [
  {
    id: 'profile_portrait',
    name: 'Profile Portrait',
    emoji: '🎯',
    description: 'Clean headshot — site hero, team card.',
    pose: 'open_upright_stance',
    action: 'holding_object_naturally',
    crop: 'portrait_upper_body',
    cameraAngle: 'eye_level',
    mood: 'approachable_competent',
    lighting: 'balanced_front_studio_light',
    expressionIntensity: 'warm_smile',
    objectPresentation: 'subtle_hold',
    gradientStyle: 'vertical_soft_gradient',
  },
  {
    id: 'friendly_intro',
    name: 'Friendly Intro',
    emoji: '👋',
    description: 'Warm welcome shot — onboarding, landing page.',
    pose: 'relaxed_professional_stance',
    action: 'presenting_object_to_camera',
    crop: 'waist_up',
    cameraAngle: 'three_quarter_left',
    mood: 'friendly_confident',
    lighting: 'bright_clean_saas_lighting',
    expressionIntensity: 'warm_smile',
    objectPresentation: 'front_presentation',
    gradientStyle: 'radial_glow_gradient',
  },
  {
    id: 'working_moment',
    name: 'Working Moment',
    emoji: '💻',
    description: 'In-action — case pages, blog thumbnails.',
    pose: 'slight_forward_lean',
    action: 'typing_on_laptop',
    crop: 'three_quarter_body',
    cameraAngle: 'eye_level',
    mood: 'focused_analytical',
    lighting: 'natural_window_light',
    expressionIntensity: 'focused_calm',
    objectPresentation: 'active_use',
    gradientStyle: 'subtle_spotlight_gradient',
  },
  {
    id: 'thought_leader',
    name: 'Thought Leader',
    emoji: '🧠',
    description: 'Reflective — keynote, editorial.',
    pose: 'reflective_looking_down_pose',
    action: 'looking_at_object_thoughtfully',
    crop: 'head_and_shoulders',
    cameraAngle: 'slight_low_angle',
    mood: 'calm_strategic',
    lighting: 'soft_key_light_camera_right',
    expressionIntensity: 'thoughtful',
    objectPresentation: 'resting_against_body',
    gradientStyle: 'dark_to_light_contrast_gradient',
  },
  {
    id: 'customer_ready',
    name: 'Customer Ready',
    emoji: '🤝',
    description: 'Trust + service — CS page, testimonial.',
    pose: 'open_hand_presentation',
    action: 'showing_screen_proudly',
    crop: 'waist_up',
    cameraAngle: 'straight_on',
    mood: 'trustworthy_reassuring',
    lighting: 'high_key_minimal_light',
    expressionIntensity: 'reassuring_attention',
    objectPresentation: 'front_presentation',
    gradientStyle: 'brand_wash_gradient',
  },
  {
    id: 'team_card',
    name: 'Team Card',
    emoji: '🪪',
    description: 'Square team tile — About / org chart.',
    pose: 'relaxed_professional_stance',
    action: 'holding_object_naturally',
    crop: 'square_social_portrait',
    cameraAngle: 'eye_level',
    mood: 'warm_supportive',
    lighting: 'calm_neutral_product_light',
    expressionIntensity: 'soft_smile',
    objectPresentation: 'subtle_hold',
    gradientStyle: 'horizontal_soft_gradient',
  },
];

export interface AllowedSceneOptions {
  poses?: string[] | null;
  actions?: string[] | null;
  lightings?: string[] | null;
  crops?: string[] | null;
  moods?: string[] | null;
  cameraAngles?: string[] | null;
  expressionIntensities?: string[] | null;
  objectPresentations?: string[] | null;
}

export interface SurpriseOutput {
  pose: string;
  action: string;
  crop: string;
  cameraAngle: string;
  mood: string;
  lighting: string;
  expressionIntensity: string;
  objectPresentation: string;
}

function pickOne<T>(candidates: readonly T[] | null | undefined, fallback: readonly T[]): T {
  const pool = candidates && candidates.length > 0 ? candidates : fallback;
  return pool[Math.floor(Math.random() * pool.length)]!;
}

/**
 * Returns a random scene variant that stays within the character's
 * allowed_scene_options. Falls back to preset pool if a field has no
 * per-character whitelist.
 */
export function surpriseMe(
  allowed: AllowedSceneOptions,
  defaultPool: {
    poses: readonly string[];
    actions: readonly string[];
    crops: readonly string[];
    cameraAngles: readonly string[];
    moods: readonly string[];
    lightings: readonly string[];
    expressionIntensities: readonly string[];
    objectPresentations: readonly string[];
  }
): SurpriseOutput {
  return {
    pose: pickOne(allowed.poses ?? null, defaultPool.poses),
    action: pickOne(allowed.actions ?? null, defaultPool.actions),
    crop: pickOne(allowed.crops ?? null, defaultPool.crops),
    cameraAngle: pickOne(allowed.cameraAngles ?? null, defaultPool.cameraAngles),
    mood: pickOne(allowed.moods ?? null, defaultPool.moods),
    lighting: pickOne(allowed.lightings ?? null, defaultPool.lightings),
    expressionIntensity: pickOne(
      allowed.expressionIntensities ?? null,
      defaultPool.expressionIntensities
    ),
    objectPresentation: pickOne(
      allowed.objectPresentations ?? null,
      defaultPool.objectPresentations
    ),
  };
}
