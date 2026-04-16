/**
 * Enumerable option lists for the Character Creator dropdowns.
 * Kept human-editable — add options here as team grows.
 */

export const AGE_BANDS = [
  'late_teens',
  'early_20s',
  'mid_20s',
  'late_20s',
  'around_30',
  'early_30s',
  'mid_30s',
  'late_30s',
  'early_40s',
  'mid_40s',
  'late_40s',
  'around_50',
  '50s_plus',
] as const;

export const GENDER_EXPRESSIONS = [
  'male',
  'female',
  'non_binary',
  'androgynous',
] as const;

export const SKIN_TONES = [
  'very_light',
  'light',
  'light_warm',
  'light_medium',
  'medium',
  'medium_warm',
  'medium_dark',
  'dark',
  'very_dark',
] as const;

export const HAIR_TEXTURES = [
  'straight',
  'smooth',
  'soft_wave',
  'wavy',
  'curly',
  'coily',
  'close_cut',
] as const;

export const HAIR_COLORS = [
  'black',
  'dark_brown',
  'brown',
  'light_brown',
  'dark_blonde',
  'dark_blonde_brown',
  'medium_brown',
  'blonde',
  'platinum_blonde',
  'auburn',
  'red',
  'grey',
  'salt_and_pepper',
  'dark_brown_with_grey_temples',
] as const;

export const HAIR_STYLES = [
  'short_clean_side_part',
  'short_open_natural',
  'short_tidy',
  'short_simple',
  'short_neat',
  'short_practical',
  'short_bob',
  'shaved_or_very_short',
  'medium_length_natural_volume',
  'shoulder_length_soft_part',
  'long_natural',
  'long_soft_side_part',
] as const;

export const BUILD_TYPES = [
  'slim_layered',
  'slender',
  'lean_structured',
  'lean_open_professional',
  'approachable_athletic',
  'stable_grounded',
  'hands_on_compact',
  'compact_energetic',
  'gentle_balanced',
  'balanced_approachable',
  'poised_balanced',
  'practical_balanced',
] as const;

export const FACE_SHAPES = [
  'friendly_defined_jawline',
  'elegant_soft_oval',
  'focused_compact',
  'warm_expressive_round_oval',
  'open_rectangular_friendly',
  'thoughtful_narrow',
  'solid_no_nonsense',
  'direct_practical',
  'sharp_intelligent_softened',
  'soft_warm_oval',
  'calm_helpful',
  'precise_reflective',
] as const;

export const WARDROBE_ARCHETYPES = [
  'smart_casual_founderwear',
  'smart_casual_cofounder_tailoring',
  'casual_performance_workwear',
  'stylish_approachable_brand_workwear',
  'polished_smart_casual_saleswear',
  'layered_casual_prospecting_workwear',
  'minimal_dark_pm_workwear',
  'casual_execution_workwear',
  'minimal_technical_professional',
  'soft_customer_success_knitwear',
  'casual_technical_supportwear',
  'clean_analyst_buttondown',
] as const;

export const ROLE_OBJECT_CATEGORIES = [
  'tablet',
  'laptop',
  'notebook',
  'folder',
  'board',
  'phone',
  'coffee_mug',
  'contract_pen',
] as const;

export const SILHOUETTE_TYPES = [
  'clean_upright_founder',
  'soft_structured_cofounder',
  'compact_energetic_operator',
  'soft_creative_brand_lead',
  'open_sales_professional',
  'researcher_explorer',
  'grounded_project_lead',
  'hands_on_executor',
  'minimal_automation_architect',
  'warm_customer_partner',
  'technical_support_professional',
  'quiet_data_specialist',
] as const;

export const LOCK_LEVELS = ['strict', 'medium', 'soft'] as const;

export const CULTURAL_SIGNALS = [
  'Dutch / European professional, subtle',
  'Mediterranean / Southern European professional',
  'Nordic / Scandinavian professional',
  'Central European professional',
  'South Asian Dutch professional',
  'East Asian Dutch professional',
  'West African Dutch professional',
  'Middle Eastern Dutch professional',
  'Latin American Dutch professional',
  'Mixed heritage Dutch professional',
  'International / global professional, cosmopolitan',
] as const;

export const EXPRESSION_BASELINES = [
  'warm_confident_smile',
  'attentive_warm_smile',
  'friendly_confident_smile',
  'warm_creative_smile',
  'experimental_smile',
  'calm_interested_smile',
  'calm_no_nonsense_half_smile',
  'ready_to_help_smile',
  'smart_playful_smile',
  'warm_supportive_smile',
  'friendly_patient_smile',
  'subtle_knowing_smile',
] as const;

export const MOODS = [
  'approachable_competent',
  'warm_supportive',
  'calm_strategic',
  'friendly_confident',
  'focused_analytical',
  'energetic_optimistic',
  'creative_expressive',
  'trustworthy_reassuring',
  'curious_attentive',
  'clear_no_nonsense',
  'helpful_patient',
  'executive_calm',
  'thoughtful_reflective',
  'ambitious_positive',
  'quiet_precision',
  // Legacy seed values
  'curious_supportive_competent',
  'fast_clear_experimental',
  'warm_human_creative',
  'friendly_direct_trustworthy',
  'patient_precise_accessible',
  'reliable_clear_grounded',
  'practical_fast_friendly',
  'smart_clear_friendly',
  'warm_safe_reassuring',
  'patient_fast_accessible',
  'precise_thoughtful_clear',
] as const;

export const LIGHTINGS = [
  'soft_key_light_camera_left',
  'soft_key_light_camera_right',
  'balanced_front_studio_light',
  'natural_window_light',
  'morning_daylight_soft',
  'warm_late_afternoon_light',
  'cool_executive_studio_light',
  'bright_clean_saas_lighting',
  'subtle_rim_light',
  'high_key_minimal_light',
  'soft_overcast_light',
  'gentle_side_shadow_light',
  'interview_light_setup',
  'presentation_spotlight_soft',
  'calm_neutral_product_light',
  // Legacy
  'soft_window_like_key_light',
  'soft_studio_key_light',
  'soft_low_contrast_key_light',
  'soft_warm_key_light',
  'soft_key_light',
] as const;

export const POSES = [
  // Curated set Chris specified — Dutch MKB professional, non-heroic
  'open_upright_stance',
  'relaxed_professional_stance',
  'slight_forward_lean',
  'one_hand_in_pocket',
  'mid_conversation_gesture',
  'seated_desk_pose',
  'seated_side_profile',
  'walking_light_step',
  'leaning_on_desk_edge',
  'arms_relaxed_by_side',
  'cross_body_hold',
  'open_hand_presentation',
  'casual_team_intro_pose',
  'reflective_looking_down_pose',
  'confident_two_hand_hold',
  // Legacy seed values kept for backward compat with existing identity rows
  'open_conversational_stance',
  'thoughtful_open_stance',
  'slight_forward_energy',
  'open_relaxed_creative_stance',
  'quiet_open_stance',
  'stable_front_facing_stance',
  'active_open_stance',
  'composed_open_stance',
  'open_supportive_stance',
  'open_helpful_stance',
  'composed_reflective_stance',
] as const;

export const ACTIONS = [
  'holding_object_naturally',
  'presenting_object_to_camera',
  'reviewing_object',
  'pointing_at_object',
  'writing_in_notebook',
  'typing_on_laptop',
  'scrolling_on_tablet',
  'showing_screen_proudly',
  'offering_document_forward',
  'holding_object_under_arm',
  'mid_explanation_with_object',
  'looking_at_object_thoughtfully',
  'using_object_with_both_hands',
  'carrying_object_while_walking',
  'resting_object_on_hip',
  // Legacy seed values
  'holding_tablet_naturally',
  'holding_notebook_mid_thought',
  'holding_growth_laptop_open',
  'holding_brand_notebook_gently',
  'holding_contract_folder_naturally',
  'holding_small_tablet_with_prospect_data',
  'holding_timeline_tablet_securely',
  'holding_execution_board_clearly',
  'holding_workflow_laptop_naturally',
  'holding_customer_notebook_calmly',
  'holding_support_laptop',
  'holding_kpi_tablet_calmly',
] as const;

export const CROPS = [
  'headshot_close',
  'head_and_shoulders',
  'portrait_upper_body',
  'waist_up',
  'three_quarter_body',
  'full_body',
  'seated_half_body',
  'tight_object_focused_crop',
  'square_social_portrait',
  'wide_banner_crop',
  'team_card_crop',
  'profile_thumbnail_crop',
  // Legacy
  'portrait_shoulders_up',
  'portrait_head_and_upper_chest',
] as const;

export const CAMERA_ANGLES = [
  'eye_level',
  'slight_low_angle',
  'slight_high_angle',
  'three_quarter_left',
  'three_quarter_right',
  'straight_on',
  'side_profile',
  'over_shoulder',
  'front_hero_angle',
  'candid_documentary_angle',
] as const;

export const EXPRESSION_INTENSITIES = [
  'neutral_friendly',
  'soft_smile',
  'warm_smile',
  'focused_calm',
  'mid_speech_friendly',
  'thoughtful',
  'light_enthusiasm',
  'quiet_confidence',
  'reassuring_attention',
  'curious_attention',
] as const;

export const OBJECT_PRESENTATIONS = [
  'subtle_hold',
  'front_presentation',
  'side_carry',
  'active_use',
  'pointing_at_it',
  'resting_against_body',
  'two_hand_support',
  'casual_one_hand_hold',
  'desk_rest_interaction',
  'mid_demo_position',
] as const;

export const GRADIENT_STYLES = [
  'vertical_soft_gradient',
  'horizontal_soft_gradient',
  'radial_glow_gradient',
  'corner_glow_gradient',
  'dual_tone_flat_gradient',
  'subtle_spotlight_gradient',
  'brand_wash_gradient',
  'neutral_studio_gradient',
  'dark_to_light_contrast_gradient',
  'soft_pastel_gradient',
] as const;

export const OUTFIT_VARIATIONS = [
  'default_outfit',
  'slightly_more_formal',
  'slightly_more_casual',
  'layer_added',
  'sleeves_rolled',
  'jacket_on',
  'jacket_off',
  'knitwear_variant',
  'polo_variant',
  'shirt_variant',
  'seasonal_variant_light',
  'seasonal_variant_dark',
] as const;

export const REF_SLOT_TYPES = [
  'primary_identity_anchor',
  'outfit_anchor',
  'pose_or_object_anchor',
  'optional_expression_anchor',
  'secondary_identity_anchor',
  'background_reference',
] as const;

/** Humanize a snake_case token for UI display. */
export function humanize(token: string | null | undefined): string {
  if (!token) return '—';
  return token
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bOr\b/g, 'or')
    .replace(/\bAnd\b/g, 'and');
}
