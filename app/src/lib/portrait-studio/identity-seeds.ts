/**
 * Team Identity Spec v2 — 1:1 port of the JSON set Chris dictated.
 *
 * 12 business-team characters (2 founders + 10 specialists). Dev team
 * (Ravi/Daan/Eva/Nina) is NOT in this layer — they live on team.ts only.
 *
 * This is the source-of-truth for seeding CharacterIdentity rows. The
 * Character Creator UI edits these fields; buildIdentityPrompt() reads the
 * persisted row.
 */

export interface IdentitySeed {
  characterId: string;
  displayName: string;
  role: string;
  department: string;

  identityProfile: {
    ageBand: string;
    genderExpression: string;
    culturalSignal: string;
    faceShape: string;
    skinTone: string;
    hairColor: string;
    hairStyle: string;
    hairTexture: string;
    eyesDescription: string;
    expressionBaseline: string;
    buildType: string;
    presence: string;
    wardrobeArchetype: string;
    signaturePalette: { primary: string; secondary: string; accent: string };
  };

  identityLock: {
    face: 'strict' | 'medium' | 'soft';
    hair: 'strict' | 'medium' | 'soft';
    build: 'strict' | 'medium' | 'soft';
    wardrobe: 'strict' | 'medium' | 'soft';
    palette: 'strict' | 'medium' | 'soft';
    expression: 'strict' | 'medium' | 'soft';
  };

  differentiationRules: {
    mustNotOverlapWith: string[];
    silhouetteType: string;
    hairUniqueness: string;
    outfitUniqueness: string;
    objectUniqueness: string;
  };

  roleObject: {
    required: boolean;
    exactCount: number;
    objectName: string;
    objectVariant: string;
    mustBeHeld: boolean;
  };

  variantIntentDefaults: {
    pose: string;
    action: string;
    crop: string;
    lighting: string;
    backgroundGradient: [string, string];
    mood: string;
    cameraAngle?: string;
    expressionIntensity?: string;
    objectPresentation?: string;
    gradientStyle?: string;
    outfitVariation?: string;
  };

  /** Role-safe whitelists — Surprise Me + team-safe renders stay inside these. */
  allowedSceneOptions?: {
    poses?: string[];
    actions?: string[];
    crops?: string[];
    lightings?: string[];
    moods?: string[];
    cameraAngles?: string[];
    expressionIntensities?: string[];
    objectPresentations?: string[];
  };

  extraNegativeConstraints?: string[];
}

// Broad defaults used when a character has no per-field whitelist.
// Curated from the option lists Chris specified — non-heroic, MKB-safe.
export const BASE_ALLOWED_SCENE_OPTIONS = {
  poses: [
    'open_upright_stance',
    'relaxed_professional_stance',
    'slight_forward_lean',
    'mid_conversation_gesture',
    'casual_team_intro_pose',
  ],
  actions: [
    'holding_object_naturally',
    'presenting_object_to_camera',
    'mid_explanation_with_object',
    'reviewing_object',
  ],
  crops: ['portrait_upper_body', 'head_and_shoulders', 'waist_up'],
  lightings: [
    'balanced_front_studio_light',
    'natural_window_light',
    'bright_clean_saas_lighting',
    'calm_neutral_product_light',
  ],
  moods: ['approachable_competent', 'friendly_confident', 'warm_supportive'],
  cameraAngles: ['eye_level', 'three_quarter_left', 'three_quarter_right', 'straight_on'],
  expressionIntensities: ['soft_smile', 'warm_smile', 'neutral_friendly'],
  objectPresentations: ['subtle_hold', 'front_presentation', 'casual_one_hand_hold'],
};

export const IDENTITY_SEEDS: IdentitySeed[] = [
  {
    characterId: 'alex',
    displayName: 'Alex',
    role: 'CEO / AI Co-Founder',
    department: 'Leadership',
    identityProfile: {
      ageBand: 'early_30s',
      genderExpression: 'male',
      culturalSignal: 'Dutch / European professional, subtle',
      faceShape: 'friendly_defined_jawline',
      skinTone: 'light_medium',
      hairColor: 'dark_blonde',
      hairStyle: 'short_clean_side_part',
      hairTexture: 'straight',
      eyesDescription: 'warm_attentive_confident',
      expressionBaseline: 'warm_confident_smile',
      buildType: 'approachable_athletic',
      presence: 'calm_pragmatic_leadership',
      wardrobeArchetype: 'smart_casual_founderwear',
      signaturePalette: { primary: '#3BA7E0', secondary: '#6EC1E4', accent: '#1F3A5F' },
    },
    identityLock: { face: 'strict', hair: 'strict', build: 'medium', wardrobe: 'medium', palette: 'medium', expression: 'soft' },
    differentiationRules: {
      mustNotOverlapWith: ['linn', 'tim', 'mark'],
      silhouetteType: 'clean_upright_founder',
      hairUniqueness: 'short_side_part_founder_hair',
      outfitUniqueness: 'light_blue_rolled_sleeve_shirt_or_equivalent_founderwear',
      objectUniqueness: 'strategy_tablet_only',
    },
    roleObject: {
      required: true,
      exactCount: 1,
      objectName: 'tablet',
      objectVariant: 'strategy_roadmap_tablet',
      mustBeHeld: true,
    },
    variantIntentDefaults: {
      pose: 'open_upright_stance',
      action: 'holding_tablet_naturally',
      crop: 'portrait_upper_body',
      lighting: 'soft_key_light_camera_left',
      backgroundGradient: ['#3BA7E0', '#6EC1E4'],
      mood: 'approachable_competent',
    },
  },
  {
    characterId: 'linn',
    displayName: 'Linn',
    role: 'CEO / AI Co-Founder',
    department: 'Leadership',
    identityProfile: {
      ageBand: 'early_30s',
      genderExpression: 'female',
      culturalSignal: 'Dutch / European professional, subtle',
      faceShape: 'elegant_soft_oval',
      skinTone: 'light',
      hairColor: 'medium_brown',
      hairStyle: 'shoulder_length_soft_part',
      hairTexture: 'smooth',
      eyesDescription: 'empathetic_sharp_observant',
      expressionBaseline: 'attentive_warm_smile',
      buildType: 'poised_balanced',
      presence: 'empathetic_strategic_clarity',
      wardrobeArchetype: 'smart_casual_cofounder_tailoring',
      signaturePalette: { primary: '#7ED957', secondary: '#3B82F6', accent: '#F5F7FA' },
    },
    identityLock: { face: 'strict', hair: 'strict', build: 'medium', wardrobe: 'medium', palette: 'medium', expression: 'soft' },
    differentiationRules: {
      mustNotOverlapWith: ['alex', 'sophie', 'lisa'],
      silhouetteType: 'soft_structured_cofounder',
      hairUniqueness: 'shoulder_length_soft_brown_hair',
      outfitUniqueness: 'blazer_over_soft_top',
      objectUniqueness: 'founder_notebook_only',
    },
    roleObject: {
      required: true,
      exactCount: 1,
      objectName: 'notebook',
      objectVariant: 'founder_notebook',
      mustBeHeld: true,
    },
    variantIntentDefaults: {
      pose: 'thoughtful_open_stance',
      action: 'holding_notebook_mid_thought',
      crop: 'portrait_upper_body',
      lighting: 'soft_window_like_key_light',
      backgroundGradient: ['#7ED957', '#3B82F6'],
      mood: 'curious_supportive_competent',
    },
  },
  {
    characterId: 'sanne',
    displayName: 'Sanne',
    role: 'Growth Lead',
    department: 'Growth',
    identityProfile: {
      ageBand: 'late_20s',
      genderExpression: 'female',
      culturalSignal: 'Dutch / European professional, subtle',
      faceShape: 'focused_compact',
      skinTone: 'light',
      hairColor: 'brown',
      hairStyle: 'medium_length_natural_volume',
      hairTexture: 'curly',
      eyesDescription: 'analytical_fast_friendly',
      expressionBaseline: 'experimental_smile',
      buildType: 'compact_energetic',
      presence: 'analytical_optimistic_motion',
      wardrobeArchetype: 'casual_performance_workwear',
      signaturePalette: { primary: '#0F4C5C', secondary: '#3AAFA9', accent: '#C7F464' },
    },
    identityLock: { face: 'strict', hair: 'strict', build: 'medium', wardrobe: 'medium', palette: 'medium', expression: 'soft' },
    differentiationRules: {
      mustNotOverlapWith: ['lisa', 'jess', 'sophie'],
      silhouetteType: 'compact_energetic_operator',
      hairUniqueness: 'medium_curly_growth_hair',
      outfitUniqueness: 'performance_growth_sweater',
      objectUniqueness: 'funnel_laptop_only',
    },
    roleObject: {
      required: true,
      exactCount: 1,
      objectName: 'laptop',
      objectVariant: 'funnel_dashboard_laptop',
      mustBeHeld: true,
    },
    variantIntentDefaults: {
      pose: 'slight_forward_energy',
      action: 'holding_growth_laptop_open',
      crop: 'portrait_upper_body',
      lighting: 'soft_studio_key_light',
      backgroundGradient: ['#0F4C5C', '#3AAFA9'],
      mood: 'fast_clear_experimental',
    },
    extraNegativeConstraints: ['not_warm_storyteller_styling'],
  },
  {
    characterId: 'lisa',
    displayName: 'Lisa',
    role: 'Marketing Lead',
    department: 'Marketing',
    identityProfile: {
      ageBand: 'early_30s',
      genderExpression: 'female',
      culturalSignal: 'Dutch / European professional, subtle',
      faceShape: 'warm_expressive_round_oval',
      skinTone: 'light_warm',
      hairColor: 'dark_blonde_brown',
      hairStyle: 'long_soft_side_part',
      hairTexture: 'wavy',
      eyesDescription: 'creative_kind_observant',
      expressionBaseline: 'warm_creative_smile',
      buildType: 'balanced_approachable',
      presence: 'human_storytelling_clarity',
      wardrobeArchetype: 'stylish_approachable_brand_workwear',
      signaturePalette: { primary: '#EC4899', secondary: '#FDE047', accent: '#7C3AED' },
    },
    identityLock: { face: 'strict', hair: 'strict', build: 'medium', wardrobe: 'medium', palette: 'soft', expression: 'soft' },
    differentiationRules: {
      mustNotOverlapWith: ['sanne', 'jess', 'linn'],
      silhouetteType: 'soft_creative_brand_lead',
      hairUniqueness: 'long_wavy_storyteller_hair',
      outfitUniqueness: 'stylish_brand_workwear',
      objectUniqueness: 'brand_notebook_only',
    },
    roleObject: {
      required: true,
      exactCount: 1,
      objectName: 'notebook',
      objectVariant: 'brand_notebook_with_color_tabs',
      mustBeHeld: true,
    },
    variantIntentDefaults: {
      pose: 'open_relaxed_creative_stance',
      action: 'holding_brand_notebook_gently',
      crop: 'portrait_upper_body',
      lighting: 'soft_studio_key_light',
      backgroundGradient: ['#EC4899', '#FDE047'],
      mood: 'warm_human_creative',
    },
    extraNegativeConstraints: ['not_growth_operator_styling'],
  },
  {
    characterId: 'max',
    displayName: 'Max',
    role: 'Sales Lead',
    department: 'Sales',
    identityProfile: {
      ageBand: 'early_30s',
      genderExpression: 'male',
      culturalSignal: 'Dutch / European professional, subtle',
      faceShape: 'open_rectangular_friendly',
      skinTone: 'medium',
      hairColor: 'dark_brown',
      hairStyle: 'short_open_natural',
      hairTexture: 'soft_wave',
      eyesDescription: 'steady_warm_listening',
      expressionBaseline: 'friendly_confident_smile',
      buildType: 'lean_open_professional',
      presence: 'structured_trustworthy_sales',
      wardrobeArchetype: 'polished_smart_casual_saleswear',
      signaturePalette: { primary: '#14B8A6', secondary: '#0F766E', accent: '#F97316' },
    },
    identityLock: { face: 'strict', hair: 'strict', build: 'medium', wardrobe: 'medium', palette: 'soft', expression: 'soft' },
    differentiationRules: {
      mustNotOverlapWith: ['alex', 'tim', 'kevin'],
      silhouetteType: 'open_sales_professional',
      hairUniqueness: 'short_open_sales_hair',
      outfitUniqueness: 'rolled_sleeve_sales_shirt',
      objectUniqueness: 'contract_folder_only',
    },
    roleObject: {
      required: true,
      exactCount: 1,
      objectName: 'folder',
      objectVariant: 'contract_folder',
      mustBeHeld: true,
    },
    variantIntentDefaults: {
      pose: 'open_conversational_stance',
      action: 'holding_contract_folder_naturally',
      crop: 'portrait_upper_body',
      lighting: 'soft_studio_key_light',
      backgroundGradient: ['#14B8A6', '#F97316'],
      mood: 'friendly_direct_trustworthy',
    },
  },
  {
    characterId: 'tim',
    displayName: 'Tim',
    role: 'Lead Generation',
    department: 'Revenue',
    identityProfile: {
      ageBand: 'early_30s',
      genderExpression: 'male',
      culturalSignal: 'Dutch / European professional, subtle',
      faceShape: 'thoughtful_narrow',
      skinTone: 'light',
      hairColor: 'dark_brown',
      hairStyle: 'short_tidy',
      hairTexture: 'straight',
      eyesDescription: 'methodical_patient_curious',
      expressionBaseline: 'calm_interested_smile',
      buildType: 'slim_layered',
      presence: 'patient_research_oriented',
      wardrobeArchetype: 'layered_casual_prospecting_workwear',
      signaturePalette: { primary: '#1E1B4B', secondary: '#7DD3FC', accent: '#94A3B8' },
    },
    identityLock: { face: 'strict', hair: 'strict', build: 'medium', wardrobe: 'medium', palette: 'soft', expression: 'soft' },
    differentiationRules: {
      mustNotOverlapWith: ['alex', 'victor', 'mark'],
      silhouetteType: 'researcher_explorer',
      hairUniqueness: 'tidy_short_research_hair',
      outfitUniqueness: 'layered_casual_prospecting_shirt',
      objectUniqueness: 'prospect_tablet_only',
    },
    roleObject: {
      required: true,
      exactCount: 1,
      objectName: 'tablet',
      objectVariant: 'prospect_data_tablet',
      mustBeHeld: true,
    },
    variantIntentDefaults: {
      pose: 'quiet_open_stance',
      action: 'holding_small_tablet_with_prospect_data',
      crop: 'portrait_upper_body',
      lighting: 'soft_key_light',
      backgroundGradient: ['#1E1B4B', '#7DD3FC'],
      mood: 'patient_precise_accessible',
    },
  },
  {
    characterId: 'mark',
    displayName: 'Mark',
    role: 'Project Manager',
    department: 'Operations',
    identityProfile: {
      ageBand: 'late_30s',
      genderExpression: 'male',
      culturalSignal: 'Dutch / European professional, subtle',
      faceShape: 'solid_no_nonsense',
      skinTone: 'light_medium',
      hairColor: 'dark_brown',
      hairStyle: 'shaved_or_very_short',
      hairTexture: 'close_cut',
      eyesDescription: 'steady_practical_composed',
      expressionBaseline: 'calm_no_nonsense_half_smile',
      buildType: 'stable_grounded',
      presence: 'structured_reliable_coordination',
      wardrobeArchetype: 'minimal_dark_pm_workwear',
      signaturePalette: { primary: '#3F3F46', secondary: '#22C55E', accent: '#CBD5E1' },
    },
    identityLock: { face: 'strict', hair: 'strict', build: 'medium', wardrobe: 'strict', palette: 'medium', expression: 'soft' },
    differentiationRules: {
      mustNotOverlapWith: ['alex', 'tim', 'kevin'],
      silhouetteType: 'grounded_project_lead',
      hairUniqueness: 'very_short_or_shaved_head',
      outfitUniqueness: 'simple_dark_jumper',
      objectUniqueness: 'timeline_tablet_only',
    },
    roleObject: {
      required: true,
      exactCount: 1,
      objectName: 'tablet',
      objectVariant: 'timeline_chart_tablet',
      mustBeHeld: true,
    },
    variantIntentDefaults: {
      pose: 'stable_front_facing_stance',
      action: 'holding_timeline_tablet_securely',
      crop: 'portrait_upper_body',
      lighting: 'soft_studio_key_light',
      backgroundGradient: ['#3F3F46', '#22C55E'],
      mood: 'reliable_clear_grounded',
    },
  },
  {
    characterId: 'kevin',
    displayName: 'Kevin',
    role: 'Execution Lead',
    department: 'Operations',
    identityProfile: {
      ageBand: 'late_20s',
      genderExpression: 'male',
      culturalSignal: 'Dutch / European professional, subtle',
      faceShape: 'direct_practical',
      skinTone: 'light_medium',
      hairColor: 'brown',
      hairStyle: 'short_practical',
      hairTexture: 'straight',
      eyesDescription: 'direct_friendly_action_oriented',
      expressionBaseline: 'ready_to_help_smile',
      buildType: 'hands_on_compact',
      presence: 'practical_doer_energy',
      wardrobeArchetype: 'casual_execution_workwear',
      signaturePalette: { primary: '#556B2F', secondary: '#8B9A46', accent: '#EA580C' },
    },
    identityLock: { face: 'strict', hair: 'strict', build: 'medium', wardrobe: 'medium', palette: 'soft', expression: 'soft' },
    differentiationRules: {
      mustNotOverlapWith: ['max', 'mark', 'tom'],
      silhouetteType: 'hands_on_executor',
      hairUniqueness: 'short_practical_executor_hair',
      outfitUniqueness: 'casual_hoodie_or_execution_top',
      objectUniqueness: 'execution_board_only',
    },
    roleObject: {
      required: true,
      exactCount: 1,
      objectName: 'board',
      objectVariant: 'execution_task_board',
      mustBeHeld: true,
    },
    variantIntentDefaults: {
      pose: 'active_open_stance',
      action: 'holding_execution_board_clearly',
      crop: 'portrait_upper_body',
      lighting: 'soft_key_light',
      backgroundGradient: ['#556B2F', '#EA580C'],
      mood: 'practical_fast_friendly',
    },
  },
  {
    characterId: 'jess',
    displayName: 'Jess',
    role: 'Automation Architect',
    department: 'Systems',
    identityProfile: {
      ageBand: 'around_30',
      genderExpression: 'female',
      culturalSignal: 'Dutch / European professional, subtle',
      faceShape: 'sharp_intelligent_softened',
      skinTone: 'light',
      hairColor: 'dark_brown',
      hairStyle: 'short_bob',
      hairTexture: 'smooth',
      eyesDescription: 'playful_systemic_precise',
      expressionBaseline: 'smart_playful_smile',
      buildType: 'slim_structured',
      presence: 'systemic_controlled_clarity',
      wardrobeArchetype: 'minimal_technical_professional',
      signaturePalette: { primary: '#1A0F2E', secondary: '#7C3AED', accent: '#A78BFA' },
    },
    identityLock: { face: 'strict', hair: 'strict', build: 'medium', wardrobe: 'medium', palette: 'medium', expression: 'soft' },
    differentiationRules: {
      mustNotOverlapWith: ['lisa', 'sanne', 'sophie'],
      silhouetteType: 'minimal_automation_architect',
      hairUniqueness: 'short_bob_with_angular_glasses',
      outfitUniqueness: 'minimal_technical_top',
      objectUniqueness: 'workflow_laptop_only',
    },
    roleObject: {
      required: true,
      exactCount: 1,
      objectName: 'laptop',
      objectVariant: 'workflow_diagram_laptop',
      mustBeHeld: true,
    },
    variantIntentDefaults: {
      pose: 'composed_open_stance',
      action: 'holding_workflow_laptop_naturally',
      crop: 'portrait_upper_body',
      lighting: 'soft_studio_key_light',
      backgroundGradient: ['#1A0F2E', '#7C3AED'],
      mood: 'smart_clear_friendly',
    },
  },
  {
    characterId: 'sophie',
    displayName: 'Sophie',
    role: 'Customer Success',
    department: 'Customer',
    identityProfile: {
      ageBand: 'late_20s',
      genderExpression: 'female',
      culturalSignal: 'Dutch / European professional, subtle',
      faceShape: 'soft_warm_oval',
      skinTone: 'light',
      hairColor: 'light_brown',
      hairStyle: 'long_natural',
      hairTexture: 'soft_wave',
      eyesDescription: 'empathetic_reassuring_present',
      expressionBaseline: 'warm_supportive_smile',
      buildType: 'gentle_balanced',
      presence: 'safe_retentive_caring',
      wardrobeArchetype: 'soft_customer_success_knitwear',
      signaturePalette: { primary: '#F9A8D4', secondary: '#FDE68A', accent: '#C084FC' },
    },
    identityLock: { face: 'strict', hair: 'strict', build: 'medium', wardrobe: 'medium', palette: 'soft', expression: 'soft' },
    differentiationRules: {
      mustNotOverlapWith: ['linn', 'lisa', 'jess'],
      silhouetteType: 'warm_customer_partner',
      hairUniqueness: 'long_light_brown_success_hair',
      outfitUniqueness: 'light_knit_cardigan_style',
      objectUniqueness: 'customer_notebook_only',
    },
    roleObject: {
      required: true,
      exactCount: 1,
      objectName: 'notebook',
      objectVariant: 'customer_success_notebook',
      mustBeHeld: true,
    },
    variantIntentDefaults: {
      pose: 'open_supportive_stance',
      action: 'holding_customer_notebook_calmly',
      crop: 'portrait_upper_body',
      lighting: 'soft_warm_key_light',
      backgroundGradient: ['#F9A8D4', '#FDE68A'],
      mood: 'warm_safe_reassuring',
    },
  },
  {
    characterId: 'tom',
    displayName: 'Tom',
    role: 'Support Engineer',
    department: 'Customer',
    identityProfile: {
      ageBand: 'around_30',
      genderExpression: 'male',
      culturalSignal: 'Dutch / European professional, subtle',
      faceShape: 'calm_helpful',
      skinTone: 'light_medium',
      hairColor: 'dark_brown',
      hairStyle: 'short_simple',
      hairTexture: 'straight',
      eyesDescription: 'patient_clear_helpful',
      expressionBaseline: 'friendly_patient_smile',
      buildType: 'practical_balanced',
      presence: 'fast_reliable_support',
      wardrobeArchetype: 'casual_technical_supportwear',
      signaturePalette: { primary: '#2563EB', secondary: '#8B5CF6', accent: '#CBD5E1' },
    },
    identityLock: { face: 'strict', hair: 'strict', build: 'medium', wardrobe: 'medium', palette: 'medium', expression: 'soft' },
    differentiationRules: {
      mustNotOverlapWith: ['kevin', 'victor', 'tim'],
      silhouetteType: 'technical_support_professional',
      hairUniqueness: 'short_simple_support_hair',
      outfitUniqueness: 'casual_polo_supportwear',
      objectUniqueness: 'ticket_laptop_only',
    },
    roleObject: {
      required: true,
      exactCount: 1,
      objectName: 'laptop',
      objectVariant: 'ticket_queue_laptop',
      mustBeHeld: true,
    },
    variantIntentDefaults: {
      pose: 'open_helpful_stance',
      action: 'holding_support_laptop',
      crop: 'portrait_upper_body',
      lighting: 'soft_studio_key_light',
      backgroundGradient: ['#2563EB', '#8B5CF6'],
      mood: 'patient_fast_accessible',
    },
  },
  {
    characterId: 'victor',
    displayName: 'Victor',
    role: 'Analytics Lead',
    department: 'Analytics',
    identityProfile: {
      ageBand: 'mid_30s',
      genderExpression: 'male',
      culturalSignal: 'Dutch / European professional, subtle',
      faceShape: 'precise_reflective',
      skinTone: 'medium',
      hairColor: 'dark_brown_with_grey_temples',
      hairStyle: 'short_neat',
      hairTexture: 'soft_wave',
      eyesDescription: 'reflective_precise_composed',
      expressionBaseline: 'subtle_knowing_smile',
      buildType: 'lean_structured',
      presence: 'quiet_intelligence',
      wardrobeArchetype: 'clean_analyst_buttondown',
      signaturePalette: { primary: '#0A0A0A', secondary: '#FACC15', accent: '#94A3B8' },
    },
    identityLock: { face: 'strict', hair: 'strict', build: 'medium', wardrobe: 'medium', palette: 'medium', expression: 'soft' },
    differentiationRules: {
      mustNotOverlapWith: ['tim', 'tom', 'mark'],
      silhouetteType: 'quiet_data_specialist',
      hairUniqueness: 'grey_temples_analyst_hair',
      outfitUniqueness: 'clean_button_down_analystwear',
      objectUniqueness: 'kpi_tablet_only',
    },
    roleObject: {
      required: true,
      exactCount: 1,
      objectName: 'tablet',
      objectVariant: 'kpi_chart_tablet',
      mustBeHeld: true,
    },
    variantIntentDefaults: {
      pose: 'composed_reflective_stance',
      action: 'holding_kpi_tablet_calmly',
      crop: 'portrait_upper_body',
      lighting: 'soft_low_contrast_key_light',
      backgroundGradient: ['#0A0A0A', '#FACC15'],
      mood: 'precise_thoughtful_clear',
    },
  },
];

/** Stable list of character IDs in the business-team layer (12). */
export const TEAM_12_CHARACTER_IDS = IDENTITY_SEEDS.map((s) => s.characterId);

/**
 * Per-character overrides for the rich Scene Variant layer (v3).
 * Everything here goes on top of the base IdentitySeed; untouched characters
 * fall back to BASE_ALLOWED_SCENE_OPTIONS.
 *
 * Chris's explicit spec (Alex/Kevin/Sophie) is baked in 1:1. The other 9
 * get role-appropriate curations.
 */
type SceneOverride = {
  defaults?: Partial<IdentitySeed['variantIntentDefaults']>;
  allowed?: IdentitySeed['allowedSceneOptions'];
};

export const SCENE_OVERRIDES: Record<string, SceneOverride> = {
  alex: {
    defaults: {
      cameraAngle: 'eye_level',
      expressionIntensity: 'warm_smile',
      objectPresentation: 'subtle_hold',
      gradientStyle: 'vertical_soft_gradient',
      outfitVariation: 'sleeves_rolled',
    },
    allowed: {
      moods: ['calm_strategic', 'friendly_confident', 'executive_calm', 'approachable_competent'],
      actions: ['presenting_object_to_camera', 'holding_object_naturally', 'mid_explanation_with_object'],
      crops: ['head_and_shoulders', 'portrait_upper_body', 'waist_up'],
      poses: ['open_upright_stance', 'relaxed_professional_stance', 'mid_conversation_gesture'],
      cameraAngles: ['eye_level', 'three_quarter_left', 'straight_on'],
      lightings: ['balanced_front_studio_light', 'cool_executive_studio_light', 'natural_window_light'],
      expressionIntensities: ['warm_smile', 'quiet_confidence', 'reassuring_attention'],
      objectPresentations: ['subtle_hold', 'front_presentation', 'casual_one_hand_hold'],
    },
  },
  linn: {
    defaults: {
      cameraAngle: 'three_quarter_left',
      expressionIntensity: 'warm_smile',
      objectPresentation: 'two_hand_support',
      gradientStyle: 'corner_glow_gradient',
      outfitVariation: 'jacket_on',
    },
    allowed: {
      moods: ['curious_attentive', 'warm_supportive', 'calm_strategic', 'thoughtful_reflective'],
      actions: ['holding_object_naturally', 'mid_explanation_with_object', 'looking_at_object_thoughtfully', 'writing_in_notebook'],
      crops: ['portrait_upper_body', 'waist_up', 'head_and_shoulders'],
      poses: ['open_upright_stance', 'relaxed_professional_stance', 'reflective_looking_down_pose'],
      cameraAngles: ['three_quarter_left', 'three_quarter_right', 'eye_level'],
      lightings: ['soft_key_light_camera_left', 'natural_window_light', 'warm_late_afternoon_light'],
      expressionIntensities: ['warm_smile', 'thoughtful', 'reassuring_attention'],
      objectPresentations: ['subtle_hold', 'two_hand_support', 'resting_against_body'],
    },
  },
  sanne: {
    defaults: {
      cameraAngle: 'three_quarter_right',
      expressionIntensity: 'light_enthusiasm',
      objectPresentation: 'active_use',
      gradientStyle: 'radial_glow_gradient',
      outfitVariation: 'default_outfit',
    },
    allowed: {
      moods: ['energetic_optimistic', 'focused_analytical', 'friendly_confident'],
      actions: ['typing_on_laptop', 'showing_screen_proudly', 'presenting_object_to_camera'],
      crops: ['portrait_upper_body', 'waist_up', 'three_quarter_body'],
      poses: ['slight_forward_lean', 'open_upright_stance', 'relaxed_professional_stance'],
      cameraAngles: ['three_quarter_right', 'eye_level', 'slight_low_angle'],
      lightings: ['bright_clean_saas_lighting', 'balanced_front_studio_light', 'natural_window_light'],
      expressionIntensities: ['light_enthusiasm', 'focused_calm', 'warm_smile'],
      objectPresentations: ['active_use', 'front_presentation', 'mid_demo_position'],
    },
  },
  lisa: {
    defaults: {
      cameraAngle: 'three_quarter_left',
      expressionIntensity: 'warm_smile',
      objectPresentation: 'two_hand_support',
      gradientStyle: 'soft_pastel_gradient',
      outfitVariation: 'layer_added',
    },
    allowed: {
      moods: ['creative_expressive', 'warm_supportive', 'approachable_competent', 'friendly_confident'],
      actions: ['writing_in_notebook', 'holding_object_naturally', 'mid_explanation_with_object'],
      crops: ['head_and_shoulders', 'portrait_upper_body', 'waist_up'],
      poses: ['relaxed_professional_stance', 'open_hand_presentation', 'mid_conversation_gesture'],
      cameraAngles: ['three_quarter_left', 'eye_level'],
      lightings: ['warm_late_afternoon_light', 'natural_window_light', 'balanced_front_studio_light'],
      expressionIntensities: ['warm_smile', 'soft_smile', 'curious_attention'],
      objectPresentations: ['two_hand_support', 'subtle_hold', 'front_presentation'],
    },
  },
  max: {
    defaults: {
      cameraAngle: 'three_quarter_right',
      expressionIntensity: 'warm_smile',
      objectPresentation: 'front_presentation',
      gradientStyle: 'dual_tone_flat_gradient',
      outfitVariation: 'sleeves_rolled',
    },
    allowed: {
      moods: ['trustworthy_reassuring', 'friendly_confident', 'approachable_competent'],
      actions: ['offering_document_forward', 'presenting_object_to_camera', 'holding_object_naturally'],
      crops: ['portrait_upper_body', 'waist_up', 'head_and_shoulders'],
      poses: ['open_hand_presentation', 'relaxed_professional_stance', 'open_upright_stance'],
      cameraAngles: ['eye_level', 'three_quarter_right', 'straight_on'],
      lightings: ['balanced_front_studio_light', 'bright_clean_saas_lighting', 'natural_window_light'],
      expressionIntensities: ['warm_smile', 'reassuring_attention', 'quiet_confidence'],
      objectPresentations: ['front_presentation', 'subtle_hold', 'two_hand_support'],
    },
  },
  tim: {
    defaults: {
      cameraAngle: 'three_quarter_left',
      expressionIntensity: 'focused_calm',
      objectPresentation: 'two_hand_support',
      gradientStyle: 'subtle_spotlight_gradient',
      outfitVariation: 'layer_added',
    },
    allowed: {
      moods: ['focused_analytical', 'curious_attentive', 'quiet_precision'],
      actions: ['reviewing_object', 'scrolling_on_tablet', 'looking_at_object_thoughtfully'],
      crops: ['portrait_upper_body', 'head_and_shoulders', 'waist_up'],
      poses: ['slight_forward_lean', 'open_upright_stance', 'reflective_looking_down_pose'],
      cameraAngles: ['three_quarter_left', 'eye_level'],
      lightings: ['natural_window_light', 'cool_executive_studio_light', 'soft_overcast_light'],
      expressionIntensities: ['focused_calm', 'thoughtful', 'neutral_friendly'],
      objectPresentations: ['two_hand_support', 'subtle_hold', 'desk_rest_interaction'],
    },
  },
  mark: {
    defaults: {
      cameraAngle: 'straight_on',
      expressionIntensity: 'neutral_friendly',
      objectPresentation: 'two_hand_support',
      gradientStyle: 'neutral_studio_gradient',
      outfitVariation: 'default_outfit',
    },
    allowed: {
      moods: ['reliable_clear_grounded', 'clear_no_nonsense', 'approachable_competent', 'executive_calm'],
      actions: ['reviewing_object', 'pointing_at_object', 'holding_object_naturally'],
      crops: ['portrait_upper_body', 'waist_up', 'three_quarter_body'],
      poses: ['open_upright_stance', 'relaxed_professional_stance', 'confident_two_hand_hold'],
      cameraAngles: ['straight_on', 'eye_level', 'three_quarter_right'],
      lightings: ['balanced_front_studio_light', 'cool_executive_studio_light', 'calm_neutral_product_light'],
      expressionIntensities: ['neutral_friendly', 'quiet_confidence', 'soft_smile'],
      objectPresentations: ['two_hand_support', 'front_presentation', 'desk_rest_interaction'],
    },
  },
  kevin: {
    defaults: {
      cameraAngle: 'eye_level',
      expressionIntensity: 'light_enthusiasm',
      objectPresentation: 'active_use',
      gradientStyle: 'horizontal_soft_gradient',
      outfitVariation: 'default_outfit',
    },
    allowed: {
      moods: ['energetic_optimistic', 'friendly_confident', 'clear_no_nonsense'],
      actions: ['carrying_object_while_walking', 'active_use', 'holding_object_under_arm'],
      crops: ['portrait_upper_body', 'three_quarter_body', 'waist_up'],
      poses: ['slight_forward_lean', 'walking_light_step', 'open_upright_stance', 'active_open_stance'],
      cameraAngles: ['eye_level', 'three_quarter_right', 'slight_low_angle'],
      lightings: ['bright_clean_saas_lighting', 'balanced_front_studio_light', 'warm_late_afternoon_light'],
      expressionIntensities: ['light_enthusiasm', 'warm_smile', 'mid_speech_friendly'],
      objectPresentations: ['active_use', 'subtle_hold', 'side_carry'],
    },
  },
  jess: {
    defaults: {
      cameraAngle: 'three_quarter_left',
      expressionIntensity: 'quiet_confidence',
      objectPresentation: 'active_use',
      gradientStyle: 'corner_glow_gradient',
      outfitVariation: 'jacket_off',
    },
    allowed: {
      moods: ['focused_analytical', 'quiet_precision', 'creative_expressive'],
      actions: ['typing_on_laptop', 'reviewing_object', 'showing_screen_proudly'],
      crops: ['portrait_upper_body', 'head_and_shoulders', 'waist_up'],
      poses: ['slight_forward_lean', 'relaxed_professional_stance', 'open_upright_stance'],
      cameraAngles: ['three_quarter_left', 'eye_level'],
      lightings: ['cool_executive_studio_light', 'balanced_front_studio_light', 'natural_window_light'],
      expressionIntensities: ['quiet_confidence', 'focused_calm', 'thoughtful'],
      objectPresentations: ['active_use', 'front_presentation', 'casual_one_hand_hold'],
    },
  },
  sophie: {
    defaults: {
      cameraAngle: 'eye_level',
      expressionIntensity: 'warm_smile',
      objectPresentation: 'two_hand_support',
      gradientStyle: 'soft_pastel_gradient',
      outfitVariation: 'knitwear_variant',
    },
    allowed: {
      moods: ['warm_supportive', 'trustworthy_reassuring', 'helpful_patient'],
      actions: ['holding_customer_notebook_calmly', 'mid_explanation_with_object', 'writing_in_notebook', 'holding_object_naturally'],
      crops: ['portrait_upper_body', 'waist_up', 'seated_half_body'],
      poses: ['relaxed_professional_stance', 'open_hand_presentation', 'seated_desk_pose'],
      cameraAngles: ['eye_level', 'three_quarter_left'],
      lightings: ['warm_late_afternoon_light', 'natural_window_light', 'balanced_front_studio_light'],
      expressionIntensities: ['warm_smile', 'reassuring_attention', 'soft_smile'],
      objectPresentations: ['two_hand_support', 'subtle_hold', 'resting_against_body'],
    },
  },
  tom: {
    defaults: {
      cameraAngle: 'eye_level',
      expressionIntensity: 'soft_smile',
      objectPresentation: 'active_use',
      gradientStyle: 'vertical_soft_gradient',
      outfitVariation: 'polo_variant',
    },
    allowed: {
      moods: ['helpful_patient', 'friendly_confident', 'focused_analytical'],
      actions: ['typing_on_laptop', 'reviewing_object', 'mid_explanation_with_object'],
      crops: ['portrait_upper_body', 'waist_up', 'head_and_shoulders'],
      poses: ['relaxed_professional_stance', 'open_upright_stance', 'slight_forward_lean'],
      cameraAngles: ['eye_level', 'three_quarter_right'],
      lightings: ['bright_clean_saas_lighting', 'balanced_front_studio_light', 'natural_window_light'],
      expressionIntensities: ['soft_smile', 'neutral_friendly', 'warm_smile'],
      objectPresentations: ['active_use', 'subtle_hold', 'casual_one_hand_hold'],
    },
  },
  victor: {
    defaults: {
      cameraAngle: 'three_quarter_right',
      expressionIntensity: 'thoughtful',
      objectPresentation: 'two_hand_support',
      gradientStyle: 'dark_to_light_contrast_gradient',
      outfitVariation: 'default_outfit',
    },
    allowed: {
      moods: ['quiet_precision', 'thoughtful_reflective', 'focused_analytical', 'executive_calm'],
      actions: ['reviewing_object', 'looking_at_object_thoughtfully', 'pointing_at_object'],
      crops: ['head_and_shoulders', 'portrait_upper_body', 'waist_up'],
      poses: ['reflective_looking_down_pose', 'open_upright_stance', 'relaxed_professional_stance'],
      cameraAngles: ['slight_low_angle', 'three_quarter_right', 'eye_level'],
      lightings: ['cool_executive_studio_light', 'subtle_rim_light', 'soft_key_light_camera_right'],
      expressionIntensities: ['thoughtful', 'quiet_confidence', 'focused_calm'],
      objectPresentations: ['two_hand_support', 'subtle_hold', 'resting_against_body'],
    },
  },
};
