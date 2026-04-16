/**
 * Style Lock v3 — the globally locked render contract.
 * Read-only. Never shown as an edit field in the UI. Embedded verbatim in
 * every generation prompt (image + video).
 */

export const STYLE_LOCK_V3 = {
  style_lock_version: 'cocreators-mkb-clay-v3',
  render_style: 'stylized_3d_clay_like',
  materials: 'smooth_matte',
  realism_level: 'stylized_professional',
  world: 'modern_mkb_professional',
  tone: ['open', 'friendly', 'spontaneous', 'competent'],
  background_rule: 'gradient_only',
  lighting_rule: 'soft_studio_or_soft_natural_key',
  composition_defaults: {
    single_character_only: true,
    default_crop: 'portrait_upper_body',
    camera_feel: 'clean_product_style',
  },
  hard_rules: {
    exactly_one_role_object: true,
    no_extra_objects: true,
    no_text: true,
    no_logos: true,
    no_multiple_people: true,
  },
  forbidden: [
    'gaming_aesthetics',
    'fantasy',
    'cyberpunk',
    'armor',
    'heroic_pose',
    'busy_office_background',
    'floating_ui',
    'cartoon_chaotic',
  ],
} as const;

export type StyleLock = typeof STYLE_LOCK_V3;

/** Global negative constraints — injected into every prompt. */
export const GLOBAL_NEGATIVE_CONSTRAINTS: readonly string[] = [
  'no_gaming_aesthetics',
  'no_fantasy',
  'no_cyberpunk',
  'no_armor',
  'no_heroic_pose',
  'no_extra_objects',
  'no_text',
  'no_logos',
  'no_multiple_people',
  'no_busy_background',
  'no_floating_ui',
  'no_cartoon_chaotic',
  'no_exaggerated_fashion_styling_unless_role_requires_it',
];
